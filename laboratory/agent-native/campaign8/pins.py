"""Exact, isolated Campaign VIII identity profile."""

from campaign6 import parity
from campaign7.pins import RUNTIME as BASELINE
import source_index as source

INCOMING = "631e59c690c81049f51f063ca7253979012eb29a"
AUTHORITY = "c2aa3911a873e839e91249f566a7e8c289992d08"
RUNTIME = "92e7c980afa7925f8c452aa9ef1b15cee567154e"
TREE = "07b5904f8503594512fce8f777e4c5f6c6df58d1"
QUALIFICATION = "d64dc9492920bc10ccbd60e0af224feb3a559496"
WORKER_DIGEST = "ZLDPfOh3NG2cKdejwA6W9gSEti4UsXg5Utaklvkw0aI"
OPTIONS = {"handoff": INCOMING, "baseline": BASELINE, "from_version": 20, "to_version": 21}


def protected_identity(revision):
    if revision != RUNTIME or source.git("rev-parse", revision + "^{tree}").decode().strip() != TREE:
        raise ValueError("Use the exact Campaign VIII runtime")
    return parity.protected_identity(revision, **OPTIONS)
