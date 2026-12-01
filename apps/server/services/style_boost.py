"""Style boost for the fast ACE-Step engines.

The music model understands a long list of descriptive tags far better than one short line: "techno" alone often comes out
as plain synth-pop, while "techno, driving four-on-the-floor kick, punchy drums, offbeat hi-hats, rolling analog bassline,
hypnotic synth sequences, dark club atmosphere" is clearly techno. ACE-Step Studio gets there with its language model, which
writes such a description; the language model of an older graphics card often writes nonsense, so the typical features of a
genre are added here, from a fixed list, whatever the language model does. Only genres that are named in the prompt get
anything, and a tag that is already in the prompt is not added twice.
"""
from __future__ import annotations

import re

# (words that name the genre, tags that belong to it)
GENRES: list[tuple[str, str]] = [
    (r"\bacid\b|\b303\b|tb-?303", "prominent squelchy TB-303 acid bassline, deep sub bass, resonant filter sweeps"),
    (r"\btechno\b|\brave\b|\bhard ?style\b|\bindustrial techno\b",
     "electronic dance music, heavy rolling bassline with deep sub bass, driving four-on-the-floor kick drum, punchy 909 drums, "
     "offbeat open hi-hats, hypnotic synth sequences, dark club atmosphere, relentless repetitive groove"),
    (r"\btech house\b|\bhouse\b|\bdeep house\b|\bgarage\b",
     "electronic dance music, four-on-the-floor kick, groovy bassline, shuffled hi-hats, warm chord stabs, club groove"),
    (r"\btrance\b|\bpsy ?trance\b|\bgoa\b",
     "electronic dance music, uplifting, driving four-on-the-floor kick, rolling bassline, supersaw leads, arpeggiated synths, big breakdown and build-up"),
    (r"\bdrum ?(and|&|n) ?bass\b|\bdnb\b|\bjungle\b",
     "fast breakbeat drums, heavy sub bass, rolling bassline, 174 bpm energy, dark and tense atmosphere"),
    (r"\bdubstep\b|\bbrostep\b", "heavy wobble bass, half-time drums, sub bass, aggressive sound design, dark"),
    (r"\bsynth ?wave\b|\bretro ?wave\b|\boutrun\b", "retro analog synthesizers, gated reverb drums, warm arpeggios, 80s nostalgic mood"),
    (r"\bhip ?hop\b|\bboom ?bap\b|\btrap\b", "hard-hitting drums, deep 808 bass, crisp snares, rhythmic groove"),
    (r"\blo-?fi\b", "dusty vinyl crackle, mellow jazzy chords, laid-back drums, warm tape saturation, relaxed mood"),
    (r"\bambient\b|\bdrone\b", "evolving atmospheric pads, no drums, slow and spacious, soft reverb, calm and deep"),
    (r"\bmetal\b|\bhard rock\b", "heavily distorted guitars, powerful double-kick drums, aggressive energy, driving riffs"),
]


def boost_style(prompt: str, max_extra_tags: int = 14) -> str:
    """The prompt plus the typical features of the genres it names (empty prompt or no known genre: unchanged)."""
    text = (prompt or "").strip()
    if not text:
        return text
    low = text.lower()
    extra: list[str] = []
    have = {t.strip().lower() for t in re.split(r"[,;]", low) if t.strip()}
    for pattern, tags in GENRES:
        if not re.search(pattern, low):
            continue
        for tag in (t.strip() for t in tags.split(",")):
            if tag and tag.lower() not in have and tag.lower() not in low and tag not in extra:
                extra.append(tag)
    if not extra:
        return text
    return text.rstrip(", ") + ", " + ", ".join(extra[:max_extra_tags])
