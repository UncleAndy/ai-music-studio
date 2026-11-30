import json

from services import library


def test_clean_settings_keeps_plain_settings_and_drops_audio_codes():
    s = library.clean_settings({"engine": "ace-step-1.5", "steps": 8, "audioCodes": "x" * 5000, "selectedLoras": {"a": 0.8}})
    assert s == {"engine": "ace-step-1.5", "steps": 8, "selectedLoras": {"a": 0.8}}


def test_clean_settings_rejects_nonsense_and_huge_values():
    assert library.clean_settings(None) is None
    assert library.clean_settings("text") is None
    assert library.clean_settings({}) is None
    assert library.clean_settings({"prompt": "x" * 30000}) is None


def test_settings_are_saved_with_the_track(tmp_path, monkeypatch):
    monkeypatch.setattr(library, "library_dir", lambda: tmp_path)
    src = tmp_path / "in.wav"; src.write_bytes(b"RIFF")
    entry = library.add_track(str(src), {"title": "Song", "prompt": "p", "settings": {"engine": "ace-step", "steps": 40, "language": "German"}})
    assert entry["settings"]["steps"] == 40
    again = [e for e in library.list_tracks() if e["id"] == entry["id"]][0]
    assert again["settings"]["language"] == "German"
    plain = library.add_track(str(src), {"title": "Imported"})
    assert "settings" not in plain
