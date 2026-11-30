import math

from services.resource_profile import demucs_segment


class Transformer:                 # htdemucs: at most about 7.8 s per chunk
    max_allowed_segment = 7.8


class Bag:                         # a bag of models: the smallest limit counts
    max_allowed_segment = 7.8


class Unlimited:                   # the older Demucs models have no limit
    max_allowed_segment = math.inf


class NoAttribute:
    pass


def test_transformer_models_are_capped_at_their_limit():
    assert demucs_segment(Transformer(), 15) == 7        # was 15 on graphics cards above 8.5 GB: "shape ... is invalid" (#194)
    assert demucs_segment(Bag(), 15) == 7


def test_a_smaller_wish_stays_smaller():
    assert demucs_segment(Transformer(), 5) == 5


def test_models_without_a_limit_keep_the_wish():
    assert demucs_segment(Unlimited(), 15) == 15
    assert demucs_segment(NoAttribute(), 15) == 15


def test_nonsense_limits_are_ignored():
    class Odd:
        max_allowed_segment = "x"
    assert demucs_segment(Odd(), 15) == 15
    class Zero:
        max_allowed_segment = 0
    assert demucs_segment(Zero(), 15) == 15
