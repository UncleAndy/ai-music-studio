"""Detailed backend logging.

Everything goes to stdout, which the desktop app appends to backend.log. Level comes from AMS_LOG_LEVEL
(default DEBUG = detailed). Every line has a timestamp. Requests are logged with method, path, status and
duration; the endless polling calls (job status, usage, health ...) are only logged when slow or failing.
"""
from __future__ import annotations

import logging
import os
import platform
import sys
import time

POLLING = ("/health", "/music/jobs/", "/train/jobs/", "/system/usage", "/library", "/music/status", "/system/capabilities")
SECRET = ("apikey", "api_key", "token", "authorization", "password")

log = logging.getLogger("ams")


def setup() -> None:
    level = getattr(logging, os.environ.get("AMS_LOG_LEVEL", "DEBUG").upper(), logging.DEBUG)
    logging.basicConfig(
        level=level, stream=sys.stdout, force=True,
        format="%(asctime)s.%(msecs)03d %(levelname)-7s %(name)s: %(message)s", datefmt="%Y-%m-%d %H:%M:%S",
    )
    for noisy in ("httpx", "httpcore", "urllib3", "numba", "matplotlib", "PIL", "asyncio", "multipart"):
        logging.getLogger(noisy).setLevel(logging.WARNING)

    def hook(kind, value, tb):
        log.critical("uncaught exception", exc_info=(kind, value, tb))
    sys.excepthook = hook


def banner() -> None:
    log.info("=== backend starting: python %s on %s, pid %s ===", platform.python_version(), platform.platform(), os.getpid())
    log.info("cpu cores: %s, log level: %s", os.cpu_count(), logging.getLevelName(logging.getLogger().level))
    for k in sorted(os.environ):
        if k.startswith("AMS_"):
            log.info("env %s=%s", k, "<hidden>" if any(s in k.lower() for s in SECRET) else os.environ[k])
    for mod in ("torch", "torch_directml", "transformers", "librosa", "numpy", "soundfile"):
        try:
            m = __import__(mod)
            log.info("package %s %s", mod, getattr(m, "__version__", "?"))
        except Exception as e:  # noqa: BLE001
            log.info("package %s: not available (%s)", mod, type(e).__name__)


def install_request_log(app) -> None:
    @app.middleware("http")
    async def _log_requests(request, call_next):
        start = time.perf_counter()
        path = request.url.path
        try:
            response = await call_next(request)
        except Exception:
            log.exception("%s %s -> unhandled error after %.0f ms", request.method, path, (time.perf_counter() - start) * 1000)
            raise
        ms = (time.perf_counter() - start) * 1000
        quiet = request.method == "GET" and path.startswith(POLLING)
        if response.status_code >= 400:
            log.warning("%s %s -> %s (%.0f ms)", request.method, path, response.status_code, ms)
        elif not quiet or ms > 1500:
            log.info("%s %s -> %s (%.0f ms)", request.method, path, response.status_code, ms)
        return response
