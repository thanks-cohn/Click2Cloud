"""Run independent controlled cases without requiring a browser or account."""

import json
import shutil
import subprocess
from pathlib import Path
from evidence import write

HERE = Path(__file__).resolve().parent


def controlled(folder, seed=13, full=False):
    node = shutil.which("node")
    if not node:
        return dict(status="BLOCKED", reason="NODE_REQUIRED")

    def call(file, args, timeout=75):
        path = folder / file
        with path.open("xb") as out:
            result = subprocess.run(
                [node, *args],
                cwd=HERE,
                stdout=out,
                stderr=subprocess.DEVNULL,
                timeout=timeout,
            )
        return result.returncode

    try:
        if call("generated.json", ["generate.mjs", str(seed)], 10):
            return dict(status="FAIL", reason="GENERATOR")
        data = json.loads((folder / "generated.json").read_bytes())
        out = dict(status="PASS", tier=data["tier"], seed=seed, count=len(data["rows"]))
        if full:
            tests = [
                str(p)
                for base in [HERE, HERE.parent / "campaign12"]
                for p in sorted(base.glob("*.test.mjs"))
                if p.name != "package-identity.test.mjs"
            ]
            for file, args in [
                ("worker-matrix.json", ["quiet.mjs", "--matrix"]),
                ("controlled.log", ["--test", *tests]),
            ]:
                if call(file, args):
                    out.update(status="FAIL", reason=file)
            write(folder / "controlled.json", out)
        return out
    except (OSError, subprocess.TimeoutExpired, json.JSONDecodeError):
        return dict(status="BLOCKED", reason="NODE_EXECUTION")
