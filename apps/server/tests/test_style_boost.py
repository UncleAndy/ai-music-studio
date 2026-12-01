from services.style_boost import boost_style
from api.routes import music_gen as mg


def test_techno_gets_the_features_of_techno():
    t = boost_style("techno, acid, 132 bpm")
    assert t.startswith("techno, acid, 132 bpm, ")
    for word in ("four-on-the-floor", "offbeat", "TB-303", "sub bass"):
        assert word.lower() in t.lower(), word


def test_a_tag_that_is_already_there_is_not_repeated_and_unknown_styles_are_left_alone():
    t = boost_style("techno, electronic dance music, dark club atmosphere")
    assert t.lower().count("electronic dance music") == 1 and t.lower().count("dark club atmosphere") == 1
    assert boost_style("sad piano ballad with strings") == "sad piano ballad with strings"
    assert boost_style("") == ""


def test_several_genres_and_the_length_limit():
    t = boost_style("house music with a drum and bass break and an acid line")
    assert "groovy bassline" in t and "fast breakbeat" in t and "TB-303" in t
    assert len(t.split(",")) <= 6 + 14


def test_only_the_fast_engines_get_the_boost():
    base = dict(prompt="techno rave track with acid sounds", instrumental=True)
    fast = mg._compose_prompt(mg.GenerateMusicRequest(engine="ace-step-cpp-xl", **base))
    other = mg._compose_prompt(mg.GenerateMusicRequest(engine="ace-step-1.5", **base))
    assert "four-on-the-floor" in fast and fast.endswith("instrumental") and "no vocals" not in fast
    assert "four-on-the-floor" not in other


def test_a_style_without_singing_and_without_lyrics_is_made_instrumental():
    from services.style_boost import implies_instrumental as imp
    assert imp("erstelle einen techno rave track mit acid sounds und ohne vocal")
    assert imp("techno, acid, 132 bpm") and imp("ambient pads") and imp("chill beat, instrumental")
    assert not imp("techno with female vocals") and not imp("sad piano ballad") and not imp("pop song")
