from api.routes import music_gen as mg


def _req(**kw):
    base = dict(prompt="acid house, rave, 132 bpm", engine="ace-step-1.5")
    base.update(kw)
    return mg.GenerateMusicRequest(**base)


def test_instrumental_says_no_vocals_in_the_prompt():
    text = mg._compose_prompt(_req(instrumental=True))
    assert text.startswith("instrumental, no vocals, no singing")
    assert "acid house" in text


def test_instrumental_does_not_repeat_the_word_when_the_user_wrote_it():
    text = mg._compose_prompt(_req(prompt="instrumental acid techno", instrumental=True))
    assert text.count("instrumental") == 1 and "no vocals" in text


def test_a_song_with_vocals_is_not_changed():
    text = mg._compose_prompt(_req(lyrics="[Verse]\nhello", voice="female"))
    assert "no vocals" not in text and "female vocals" in text


def test_acapella_keeps_its_own_tags():
    text = mg._compose_prompt(_req(lyrics="[Verse]\nla la", acapella=True))
    assert "a cappella" in text and "no vocals" not in text


def test_the_fast_engines_keep_the_style_first_and_do_not_pile_up_no_vocals_tags():
    for engine in ("ace-step-cpp", "ace-step-cpp-xl"):
        text = mg._compose_prompt(_req(instrumental=True, engine=engine))
        assert text.startswith("acid house, rave, 132 bpm") and text.endswith("instrumental") and "no vocals" not in text
    # the word is not repeated when the user wrote it
    text = mg._compose_prompt(_req(prompt="instrumental acid techno", instrumental=True, engine="ace-step-cpp-xl"))
    assert text.count("instrumental") == 1
