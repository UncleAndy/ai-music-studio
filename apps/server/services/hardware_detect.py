"""
Hardware detection — GPU and CPU capability check.
Supports NVIDIA (CUDA), AMD (ROCm on Linux, DirectML on Windows) and a CPU-only fallback.
Optimized for older hardware: AMD Radeon R9 290 series and dual-core CPUs.
"""
import os
import platform
import re
import subprocess
import logging
from dataclasses import dataclass

logger = logging.getLogger(__name__)


@dataclass
class HardwareProfile:
    gpu_vendor: str        # "nvidia" | "amd" | "none" | "unknown"
    gpu_name: str
    gpu_backend: str       # "cuda" | "rocm" | "directml" | "cpu"
    gpu_source: str        # which tool named the card: "registry" | "powershell" | "wmic" |
                           # "nvidia-smi" | "rocm-smi" | "lspci" | "torch" | "" (nobody answered)
    cpu_cores: int
    low_cpu_mode: bool     # True if < 4 cores or old generation
    torch_device: str      # "cuda" | "privateuseone" (DirectML) | "cpu"
    half_precision: bool   # Use fp16 to save VRAM


def _detect_amd_directml() -> bool:
    """Check if torch-directml is installed (Windows AMD GPU path)."""
    try:
        import torch_directml  # type: ignore
        return True
    except ImportError:
        return False


def _detect_rocm() -> bool:
    """Check if ROCm PyTorch is available (Linux AMD GPU path)."""
    try:
        import torch
        return torch.cuda.is_available() and "rocm" in torch.__version__.lower()
    except Exception:
        return False


def _detect_cuda() -> bool:
    try:
        import torch
        return torch.cuda.is_available()
    except Exception:
        return False


def _accelerator() -> str:
    """What PyTorch can really use here: "cuda", "rocm" or "" (the processor).

    PyTorch outranks every name found elsewhere: a card whose accelerator works is worth more than
    a card we can name, and a card we can name but cannot use is worth nothing. It is also the only
    source that exists on Linux at all (see _probe_sources).
    """
    try:
        import torch
    except Exception:
        return ""
    try:
        if not torch.cuda.is_available():
            return ""
    except Exception:
        return ""
    return "rocm" if "rocm" in str(getattr(torch, "__version__", "")).lower() else "cuda"


def _vram_mb() -> int | None:
    """Memory of the first card in MB, or None when it cannot be asked."""
    try:
        import torch
        return torch.cuda.get_device_properties(0).total_memory // (1024 * 1024)
    except Exception:
        return None


DISPLAY_CLASS = r"SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}"


def _gpu_names_registry() -> list[str]:
    """The graphics drivers as Windows lists them in the registry: instant, no WMI. On the owner's PC WMI
    (Get-CimInstance / wmic) gave nothing while the registry named the "AMD Radeon R9 200 Series"."""
    try:
        import winreg  # type: ignore
    except ImportError:
        return []
    names: list[str] = []
    try:
        with winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, DISPLAY_CLASS) as cls:
            i = 0
            while True:
                try:
                    sub = winreg.EnumKey(cls, i)
                except OSError:
                    break
                i += 1
                if not sub[:1].isdigit():
                    continue
                try:
                    with winreg.OpenKey(cls, sub) as k:
                        desc = str(winreg.QueryValueEx(k, "DriverDesc")[0]).strip()
                except OSError:
                    continue
                if desc and desc not in names:
                    names.append(desc)
    except OSError:
        return []
    return names


# ── where a card's name comes from ───────────────────────────────────────────────────────────────
# Windows: the registry first (fast, works where WMI does not answer), then PowerShell, then wmic
# (gone from recent Windows 11). Linux: nvidia-smi, then rocm-smi, then lspci.
# A tool that runs and lists nothing answered with "there is none" — the names stay empty but the
# source is set. Only a machine where no tool exists at all reports no source, and that difference
# decides between "no card" and "could not look" (see detect).

_ROCM_NAME = re.compile(r"(?:Card (?:series|model)|Marketing Name)\s*:\s*(.+)$")
_LSPCI_IDS = re.compile(r"\s*\[[0-9a-f]{4}:[0-9a-f]{4}\]")
_LSPCI_REV = re.compile(r"\s*\(rev [0-9a-f]+\)\s*$")

_WINDOWS_COMMANDS: tuple[tuple[str, list[str]], ...] = (
    ("powershell", ["powershell", "-NoProfile", "-NonInteractive", "-Command",
                    "(Get-CimInstance Win32_VideoController).Name"]),
    ("wmic", ["wmic", "path", "win32_VideoController", "get", "name"]),
)

_LINUX_COMMANDS: tuple[tuple[str, list[str]], ...] = (
    ("nvidia-smi", ["nvidia-smi", "--query-gpu=name", "--format=csv,noheader"]),
    ("rocm-smi", ["rocm-smi", "--showproductname"]),
    ("lspci", ["lspci", "-nn"]),
)


def _run_tool(cmd: list[str], timeout: int = 20) -> tuple[str, int]:
    """Output of a probe command and its exit code; ("", -1) when it is not installed or fails."""
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, errors="replace",
                           creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
        return str(r.stdout or ""), int(r.returncode)
    except Exception:
        return "", -1


def _names_from_rocm_smi(out: str) -> list[str]:
    """rocm-smi prints a table: keep the card's name out of it ("Card series: Radeon RX 7900 XTX")."""
    names: list[str] = []
    for line in out.splitlines():
        if not line.strip():
            continue
        m = _ROCM_NAME.search(line)
        name = (m.group(1) if m else line.split(":", 1)[-1]).strip()
        if name and name not in names and not name.lower().startswith("gpu["):
            names.append(name)
    return names


def _names_from_lspci(out: str) -> list[str]:
    """lspci -nn lists every device: keep the display controllers, without ids and revision."""
    names: list[str] = []
    for line in out.splitlines():
        if not any(k in line for k in ("VGA compatible controller", "3D controller", "Display controller")):
            continue
        _, _, device = line.partition(": ")
        name = _LSPCI_REV.sub("", _LSPCI_IDS.sub("", device)).strip()
        if name and name not in names:
            names.append(name)
    return names


def _probe_sources() -> tuple[list[str], str]:
    """(the cards' names, which tool answered them); ([], "") when no tool could be asked at all."""
    system = platform.system()
    names = _gpu_names_registry() if system == "Windows" else []
    if names:
        return names, "registry"
    commands = _WINDOWS_COMMANDS if system == "Windows" else _LINUX_COMMANDS if system == "Linux" else ()
    for source, cmd in commands:
        out, code = _run_tool(cmd)
        if code != 0 or not out.strip():
            continue
        if source == "lspci":
            return _names_from_lspci(out), source
        if source == "rocm-smi":
            return _names_from_rocm_smi(out), source
        if source == "wmic":
            return [l.strip() for l in out.splitlines() if l.strip() and l.strip().lower() != "name"], source
        return [l.strip() for l in out.splitlines() if l.strip()], source
    return [], ""


def _gpu_names() -> list[str]:
    """All graphics cards this machine reports (see _probe_sources)."""
    return _probe_sources()[0]


def _gpu_rank(name: str) -> int:
    n = name.lower()
    if any(k in n for k in ("nvidia", "geforce", "rtx", "gtx", "quadro")):
        return 3          # laptops: prefer the discrete NVIDIA chip over the integrated one
    if "radeon" in n or "amd" in n:
        return 2
    return 1


def _vendor_of(name: str) -> str:
    """The vendor of a card, from its name: "nvidia" | "amd" | "none"."""
    n = name.lower()
    if any(k in n for k in ("nvidia", "geforce", "rtx", "gtx", "quadro")):
        return "nvidia"
    if any(k in n for k in ("radeon", "amd", "advanced micro devices", "ati ")):
        return "amd"
    return "none"


def _gpu_name_from_wmi() -> str:
    names = _gpu_names()
    return max(names, key=_gpu_rank) if names else ""


def detect() -> HardwareProfile:
    import os
    cpu_cores = os.cpu_count() or 2
    low_cpu = cpu_cores < 4

    names, source = _probe_sources()
    gpu_name = max(names, key=_gpu_rank) if names else ""
    gpu_vendor = _vendor_of(gpu_name)
    accelerator = _accelerator()

    # A working accelerator decides, whatever the name is — and on Linux it is often the only thing
    # we have. AMD's ROCm build reports itself as "cuda", so the version string tells them apart.
    if accelerator == "cuda":
        vram_mb = _vram_mb()
        return HardwareProfile(
            gpu_vendor=gpu_vendor if gpu_vendor == "amd" else "nvidia",
            gpu_name=gpu_name, gpu_backend="cuda", gpu_source=source or "torch",
            cpu_cores=cpu_cores, low_cpu_mode=low_cpu,
            torch_device="cuda", half_precision=vram_mb is None or vram_mb < 6000
        )

    if accelerator == "rocm":
        return HardwareProfile(
            gpu_vendor="amd", gpu_name=gpu_name, gpu_backend="rocm", gpu_source=source or "torch",
            cpu_cores=cpu_cores, low_cpu_mode=low_cpu,
            torch_device="cuda",  # ROCm exposes as "cuda"
            half_precision=True
        )

    # Windows: DirectML is the most compatible path for Radeon R290/R9 series
    if gpu_vendor == "amd" and platform.system() == "Windows" and _detect_amd_directml():
        return HardwareProfile(
            gpu_vendor="amd", gpu_name=gpu_name, gpu_backend="directml", gpu_source=source,
            cpu_cores=cpu_cores, low_cpu_mode=low_cpu,
            torch_device="privateuseone",  # torch-directml device
            half_precision=True  # R290 has 4 GB VRAM
        )

    # Nothing to accelerate with. "No tool could be asked" is not "there is no card": report that we
    # do not know, so the app can say so instead of telling the user his card does not exist.
    if gpu_vendor == "none" and not source:
        gpu_vendor = "unknown"
    # CPU-only fallback — optimized for older hardware
    return HardwareProfile(
        gpu_vendor=gpu_vendor, gpu_name=gpu_name, gpu_backend="cpu", gpu_source=source,
        cpu_cores=cpu_cores, low_cpu_mode=low_cpu,
        torch_device="cpu", half_precision=False
    )


# Singleton — detect once at startup
_profile: HardwareProfile | None = None


_no_gpu_at = 0.0


def get_profile() -> HardwareProfile:
    """The machine, measured once. Asked again once a minute when no card was found on Windows (on a
    busy PC PowerShell can be slower than the timeout and the card stayed "none" until the backend
    restarted — owner: Radeon R9 290 shown as "none · CPU") or when no tool could be asked at all."""
    global _profile, _no_gpu_at
    import time as _time
    stale = _profile is not None and not _profile.gpu_name and _time.time() - _no_gpu_at > 60
    if stale and (platform.system() == "Windows" or not _profile.gpu_source):
        _profile = None
    if _profile is None:
        _profile = detect()
        if not _profile.gpu_name:
            _no_gpu_at = _time.time()
        logger.info(
            "Hardware: GPU=%s (%s, via %s) backend=%s device=%s cores=%d low_cpu=%s fp16=%s",
            _profile.gpu_name or "none", _profile.gpu_vendor, _profile.gpu_source or "nothing answered",
            _profile.gpu_backend, _profile.torch_device,
            _profile.cpu_cores, _profile.low_cpu_mode, _profile.half_precision
        )
    return _profile
