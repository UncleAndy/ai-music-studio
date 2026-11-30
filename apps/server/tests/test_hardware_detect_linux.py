"""Linux GPU detection: the expectation is written down before the first run.

What this pins (plain-language, so the failure message needs no code reading):

    On Linux the backend must report the accelerator that PyTorch can really use. Today the
    name of the card comes from the Windows registry only (`_gpu_names` returns `[]` unless
    `platform.system() == "Windows"`), so `gpu_vendor` stays `"none"` and BOTH the CUDA branch
    and the ROCm branch are unreachable: a Linux machine with a working CUDA build of PyTorch
    is reported as CPU-only, and with it the whole install path (CPU wheels) and the whole
    device choice for Demucs / karaoke / the resource profile.

The verdict threshold was fixed before the first run:

    * a Linux machine whose PyTorch can use the card -> "cuda" (NVIDIA) or "rocm" (AMD);
    * a Linux machine without one                   -> "cpu"   (the control arm);
    * no source of truth at all                     -> vendor "unknown", never "none"
                                                       (not knowing is not the same as not having).

These tests fail on the code as it is; they must pass without touching their numbers.
"""
import sys
import types

import pytest

from services import hardware_detect


def _fake_torch(*, cuda: bool, rocm: bool = False, vram_gb: int = 12) -> types.ModuleType:
    """A stand-in for PyTorch: only what hardware_detect asks for."""
    module = types.ModuleType("torch")
    module.__version__ = "2.6.0+rocm6.2" if rocm else ("2.6.0+cu124" if cuda else "2.6.0+cpu")
    module.cuda = types.SimpleNamespace(
        is_available=lambda: cuda,
        get_device_properties=lambda index: types.SimpleNamespace(total_memory=vram_gb * 1024 ** 3),
    )
    return module


@pytest.fixture
def linux_without_tools(monkeypatch):
    """Linux, and no tool that could name a card (no nvidia-smi, no rocm-smi, no lspci).

    Both names are patched: `_gpu_names` is what the code calls today, `_probe_sources` is the
    platform-aware probe it must call afterwards. `raising=False` keeps this working on both.
    """
    monkeypatch.setattr(hardware_detect.platform, "system", lambda: "Linux")
    monkeypatch.setattr(hardware_detect, "_gpu_names", lambda: [])
    monkeypatch.setattr(hardware_detect, "_probe_sources", lambda: ([], ""), raising=False)
    return monkeypatch


def test_linux_with_cuda_torch_is_not_reported_as_cpu(linux_without_tools):
    linux_without_tools.setitem(sys.modules, "torch", _fake_torch(cuda=True))
    profile = hardware_detect.detect()
    assert profile.gpu_backend == "cuda", (
        "a Linux machine whose PyTorch can use the card must not be reported as CPU-only"
    )
    assert profile.torch_device == "cuda"


def test_linux_with_rocm_torch_reports_rocm(linux_without_tools):
    linux_without_tools.setitem(sys.modules, "torch", _fake_torch(cuda=True, rocm=True))
    profile = hardware_detect.detect()
    assert profile.gpu_backend == "rocm"
    assert profile.torch_device == "cuda"          # ROCm exposes itself as "cuda" in PyTorch


def test_linux_without_accelerator_stays_cpu(linux_without_tools):
    """The control arm: without this, a detector that always answers "cuda" would look right."""
    linux_without_tools.setitem(sys.modules, "torch", _fake_torch(cuda=False))
    profile = hardware_detect.detect()
    assert profile.gpu_backend == "cpu"
    assert profile.torch_device == "cpu"


def test_silent_tools_are_unknown_not_absent(linux_without_tools):
    """Nothing could be asked and PyTorch sees no card: say "I do not know" (vendor "unknown"),
    not "there is none" — otherwise the installer picks the CPU wheels on a machine that has a
    card, and the user is told his card does not exist."""
    linux_without_tools.setitem(sys.modules, "torch", _fake_torch(cuda=False))
    assert hardware_detect.detect().gpu_vendor == "unknown"
