"""Check local package member bytes and the one checkout-revision metadata delta."""

from hashlib import sha256
import json
from pathlib import Path


def package_files(root):
    return {path.relative_to(root).as_posix(): sha256(path.read_bytes()).hexdigest()
            for path in root.rglob("*") if path.is_file()}


def metadata(root):
    prefix = "export const BUILD_INFO=Object.freeze("
    text = (root / "src/build-info.mjs").read_text(encoding="utf-8")
    if not text.startswith(prefix) or not text.endswith(");\n"):
        raise ValueError("Unexpected package build metadata syntax")
    return json.loads(text[len(prefix):-3])


def compare_build(runtime):
    import graft4_knowledge as knowledge
    import source_index as source

    runtime = Path(runtime).resolve()
    revision = source.identity(runtime, "HEAD")
    changed = source.changed_paths(runtime, knowledge.PIN, knowledge.SOURCE_SCOPE)
    if changed:
        raise ValueError("Build checkout diverges from protected inputs: " + ", ".join(changed))
    expected = knowledge.read(knowledge.STORE / "package.json")
    root = runtime / "dist/click2cloud"
    build = metadata(root)
    if build != expected["buildInfo"] | {"revision": revision}:
        raise ValueError("Build metadata differs beyond checkout revision")
    members = package_files(root)
    reference = knowledge.member_inputs()
    changes = sorted(key for key in members.keys() | reference.keys() if members.get(key) != reference.get(key))
    if changes != ([] if revision == knowledge.PIN else ["src/build-info.mjs"]):
        raise ValueError("Package members differ: " + ", ".join(changes))
    return {"checkoutRevision": revision, "members": len(members), "differingMembers": changes, "buildInfo": build}
