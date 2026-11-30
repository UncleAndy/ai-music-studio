"""Saving and loading audio when torchaudio cannot.

torchaudio 2.9 and newer write files through TorchCodec. Without it every `torchaudio.save` fails with "TorchCodec is
required for save_with_torchcodec. Please install torchcodec to use this function." ACE-Step v1 saves its songs with
`torchaudio.save` inside its own code, so a PC without a matching TorchCodec made every song fail at the very end
(GitHub issue #171). `patch_torchaudio_save()` puts a fallback around it: if torchaudio fails with that error, the file is
written with soundfile (WAV, FLAC, OGG, MP3), which needs no TorchCodec. Everything else behaves as before.

Loading is the same story: torchaudio 2.9 and newer read files through TorchCodec, which needs its own native DLLs and a
shared FFmpeg. Where those are missing, `torchaudio.load` fails with "Failed to create AudioDecoder" (a Source Track for
Create music did not load). `patch_torchaudio_load()` falls back to soundfile and, for formats it
cannot read (m4a, aac, ...), to the FFmpeg of the app.
"""
from __future__ import annotations

import os
import subprocess
import sys
import tempfile

_FORMATS = {".wav": "WAV", ".flac": "FLAC", ".ogg": "OGG", ".mp3": "MP3"}


def save_with_soundfile(uri, src, sample_rate: int, channels_first: bool = True, format: str | None = None) -> None:
    """Write a tensor / array (channels x samples when `channels_first`) with soundfile."""
    import soundfile as sf
    data = src.detach().cpu().numpy() if hasattr(src, "detach") else src
    if getattr(data, "ndim", 1) == 2 and channels_first:
        data = data.T                                             # soundfile wants samples x channels
    ext = os.path.splitext(str(uri))[1].lower()
    fmt = (format or "").upper() or _FORMATS.get(ext, "WAV")
    sf.write(str(uri), data, int(sample_rate), format=fmt)


def patch_torchaudio_save() -> bool:
    """Wrap `torchaudio.save` once; returns True when the fallback is in place."""
    try:
        import torchaudio
    except Exception:  # noqa: BLE001 - no torchaudio: nothing to patch
        return False
    original = torchaudio.save
    if getattr(original, "_ams_patched", False):
        return True

    def save(uri, src, sample_rate, channels_first=True, format=None, *args, **kwargs):
        try:
            return original(uri, src, sample_rate, channels_first=channels_first, format=format, *args, **kwargs)
        except Exception as e:  # noqa: BLE001
            if "torchcodec" not in str(e).lower():
                raise
            return save_with_soundfile(uri, src, sample_rate, channels_first, format)

    save._ams_patched = True  # type: ignore[attr-defined]
    torchaudio.save = save
    return True


_LOAD_ERRORS = ("torchcodec", "audiodecoder", "libtorchcodec", "shared libraries", "ffmpeg")


def _decode_with_ffmpeg(path: str) -> str | None:
    """Decode any audio file to a temporary WAV with ffmpeg; returns its path or None."""
    try:
        from services.master_export import ffmpeg_exe
        exe = ffmpeg_exe(install=False)
    except Exception:  # noqa: BLE001
        exe = None
    if not exe:
        return None
    fd, tmp = tempfile.mkstemp(suffix=".wav"); os.close(fd)
    r = subprocess.run([exe, "-v", "error", "-y", "-i", path, "-vn", "-c:a", "pcm_f32le", tmp],
                       capture_output=True, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    if r.returncode != 0:
        os.unlink(tmp)
        return None
    return tmp


def load_with_soundfile(uri, frame_offset: int = 0, num_frames: int = -1, normalize: bool = True,
                        channels_first: bool = True):
    """Read an audio file like `torchaudio.load`: (tensor, sample_rate), channels first, float32 in -1..1."""
    import numpy as np
    import soundfile as sf
    path = str(uri)
    tmp = None
    try:
        try:
            data, rate = sf.read(path, dtype="float32", always_2d=True)
        except Exception:  # noqa: BLE001 - a format soundfile cannot read: let ffmpeg turn it into a WAV first
            tmp = _decode_with_ffmpeg(path)
            if not tmp:
                raise
            data, rate = sf.read(tmp, dtype="float32", always_2d=True)
    finally:
        if tmp and os.path.exists(tmp):
            os.unlink(tmp)
    start = max(int(frame_offset), 0)
    data = data[start:] if num_frames is None or int(num_frames) < 0 else data[start:start + int(num_frames)]
    if channels_first:
        data = data.T
    data = np.ascontiguousarray(data)
    try:
        import torch
        return torch.from_numpy(data), int(rate)
    except Exception:  # noqa: BLE001 - no torch (tests): the array itself
        return data, int(rate)


def patch_torchaudio_load() -> bool:
    """Wrap `torchaudio.load` once; returns True when the fallback is in place."""
    try:
        import torchaudio
    except Exception:  # noqa: BLE001
        return False
    original = torchaudio.load
    if getattr(original, "_ams_patched", False):
        return True

    def load(uri, frame_offset=0, num_frames=-1, normalize=True, channels_first=True, *args, **kwargs):
        try:
            return original(uri, frame_offset, num_frames, normalize, channels_first, *args, **kwargs)
        except Exception as e:  # noqa: BLE001
            if not any(k in str(e).lower() for k in _LOAD_ERRORS) or not isinstance(uri, (str, os.PathLike)):
                raise
            return load_with_soundfile(uri, frame_offset, num_frames, normalize, channels_first)

    load._ams_patched = True  # type: ignore[attr-defined]
    torchaudio.load = load
    return True
