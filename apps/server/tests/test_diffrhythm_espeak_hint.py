"""DiffRhythm without eSpeak NG (services/music_engines.py): the hint has to arrive through log(...).

What this pins: on a Linux machine that has no eSpeak NG - and on Windows where PHONEMIZER_ESPEAK_LIBRARY is
set but the installer was not used - the function has to say so before it starts, because that sentence is the
only thing telling the user what to install. Written after the hint was sent with a logger that does not exist
in that module: the first machine in that state ended in a NameError instead of the hint.
"""

import os
import sys

import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from services import music_engines as me  # noqa: E402


class StopAfterHint(Exception):
    """The function goes on to start the model; the hint is the last thing before that."""


def test_the_espeak_hint_arrives_and_is_not_a_nameerror(tmp_path, monkeypatch):
    said: list[str] = []

    def log(text: str) -> None:
        said.append(text)
        raise StopAfterHint

    monkeypatch.setattr(me, "_espeak_ng_found", lambda: False)
    monkeypatch.setattr(me, "dr_python", lambda: "/usr/bin/python3")
    monkeypatch.setattr(me, "dr_repo", lambda: str(tmp_path))
    monkeypatch.setattr(me, "lyrics_to_lrc", lambda lyrics, seconds: "[00:00.00]la\n")
    monkeypatch.setattr("tempfile.mkdtemp", lambda prefix="": str(tmp_path))

    with pytest.raises(StopAfterHint):
        me.generate_diffrhythm("pop", "la la", 30, str(tmp_path / "out.wav"), log=log)

    assert said, "the hint never arrived"
    hint = said[0]
    assert "eSpeak NG" in hint
    assert "apt install espeak-ng" in hint          # the Linux sentence, not the Windows .msi one
    assert ".msi" not in hint
