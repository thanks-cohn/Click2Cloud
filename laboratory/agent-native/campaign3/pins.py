"""Campaign III input identities and version-only source contract."""

from campaign2 import parity
from campaign2 import extract
import source_index as source

BASE = "fd22de6fd0573eeca6cdcff5d2dfd4112d146cc4"
BASE_TREE = "e7d0098c263f8e10e93a6cf444acfb5a1fa1f1c7"
BASE_TAG = "252441ac6583edc489160baa1cd4e6d11c070753"
INCOMING = "31217a69b6248d1ce11d0053720755f9783708c7"
RUNTIME = "6602927b5a40db3ca77ec33bb0a09e8f2689dc4d"
REQUEST = "994b52d02811efc60ea891248465bb84776d6aa3"
FIELDS = parity.FIELDS
SCOPE = parity.SCOPE


def advance(before, path):
    if (before.count(b"1.0.15"), before.count(b"3.35.15")) != FIELDS[path]:
        raise ValueError("Unexpected identity literals in " + path)
    return before.replace(b"1.0.15", b"1.0.16").replace(b"3.35.15", b"3.35.16")


def protected_delta(revision):
    before = extract.inventory(RUNTIME)
    after = extract.inventory(revision)
    prefixes = tuple(item.rstrip("/") + "/" for item in SCOPE)
    changed = {path for path in before.keys() | after.keys()
               if (path in SCOPE or path.startswith(prefixes)) and before.get(path) != after.get(path)}
    if not changed:
        return []
    if changed != set(FIELDS):
        raise ValueError("Unexpected protected path delta: " + ", ".join(sorted(changed)))
    for path in sorted(changed):
        if before[path][:2] != after[path][:2] or advance(source.git("show", RUNTIME + ":" + path), path) != source.git("show", revision + ":" + path):
            raise ValueError("Protected bytes or mode changed in " + path)
    return sorted(changed)
