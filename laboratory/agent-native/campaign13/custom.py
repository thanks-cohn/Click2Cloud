"""API 1 trusted local journeys. Isolation is lifecycle management, never a sandbox."""

import ast
import hashlib
import json
import os
import re
import signal
import subprocess
import sys
import tempfile
import time
from pathlib import Path

if __name__ == "__main__":
    sys.path.insert(0, str(Path(__file__).resolve().parent))
from evidence import write

ACTIONS = {"assert_site", "screenshot", "native", "settings"}


def inspect_script(path):
    file = Path(path).expanduser().resolve(strict=True)
    meta = file.with_suffix(".journey.json")
    if (
        file.suffix != ".py"
        or not file.is_file()
        or file.stat().st_size > 131072
        or meta.stat().st_size > 16384
    ):
        raise ValueError("CUSTOM_PATH")
    source = file.read_bytes()
    contract = meta.read_bytes()
    m = json.loads(contract)
    if not (
        m["api"] == 1
        and re.fullmatch(r"custom\.[a-z][a-z0-9.-]{1,50}", m["id"])
        and m["title"]
        and m["entrypoint"] == "run"
        and type(m["timeout"]) is int
        and 1 <= m["timeout"] <= 600
        and m["evidence"] == "actions-v1"
        and m["expected"]
        and m["actions"]
        and set(m["actions"]) <= ACTIONS
        and set(m["providers"]) <= {"local", "google"}
        and isinstance(m["fixtures"], list)
    ):
        raise ValueError("CUSTOM_CONTRACT")
    if m["requirements"] != []:
        raise ValueError("ONLY_STDLIB_SUPPORTED")
    tree = ast.parse(source)
    if (
        len(
            [
                n
                for n in tree.body
                if isinstance(n, ast.FunctionDef)
                and n.name == "run"
                and len(n.args.args) == 1
            ]
        )
        != 1
    ):
        raise ValueError("ENTRYPOINT")
    sha = hashlib.sha256(source + b"\0" + contract).hexdigest()
    return dict(
        path=str(file),
        cwd=str(file.parent),
        manifest=m,
        sha256=sha,
        warning="Full OS access including files, network and credentials. Trust only reviewed scripts. No sandbox.",
    )


class SDK:
    def __init__(self, root, actions):
        self.root, self.actions, self.count = root, actions, 0

    def action(self, name):
        if name not in self.actions or self.count >= 32:
            raise ValueError("UNDECLARED_ACTION")
        self.count += 1
        write(self.root / str(self.count), name)
        while not (self.root / ("ok" + str(self.count))).exists():
            time.sleep(0.02)
        return True


def execute(info, dispatch, guard):
    fresh = inspect_script(info["path"])
    if fresh != info:
        raise ValueError("TRUST_INVALIDATED")
    m = info["manifest"]
    env = {
        k: os.environ[k]
        for k in ["SystemRoot", "WINDIR", "TEMP", "TMP", "LANG"]
        if k in os.environ
    }
    with tempfile.TemporaryDirectory() as directory:
        root = Path(directory)
        cmd = [
            sys.executable,
            "-I",
            "-B",
            str(Path(__file__).resolve()),
            directory,
            info["path"],
            info["sha256"],
        ]
        p = subprocess.Popen(
            cmd,
            env=env,
            cwd=info["cwd"],
            stdin=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            start_new_session=os.name != "nt",
        )
        deadline = time.monotonic() + m["timeout"]
        n = 1
        try:
            while p.poll() is None:
                guard()
                if time.monotonic() > deadline:
                    raise TimeoutError("CUSTOM_TIMEOUT")
                request = root / str(n)
                if request.exists():
                    if request.stat().st_size > 128 or n > 32:
                        raise ValueError("CUSTOM_LIMIT")
                    action = json.loads(request.read_bytes())
                    if action not in m["actions"]:
                        raise ValueError("UNDECLARED_ACTION")
                    dispatch(action)
                    write(root / ("ok" + str(n)), True)
                    n += 1
                time.sleep(0.02)
            if p.returncode or n == 1:
                raise RuntimeError("CUSTOM_FAILED")
            return n - 1
        finally:
            if p.poll() is None:
                if os.name == "nt":
                    p.kill()
                else:
                    os.killpg(p.pid, signal.SIGKILL)
                p.wait(timeout=3)


if __name__ == "__main__":
    directory, path, expected = sys.argv[1:]
    info = inspect_script(path)
    code = Path(path).read_bytes()
    if (
        hashlib.sha256(
            code + b"\0" + Path(path).with_suffix(".journey.json").read_bytes()
        ).hexdigest()
        != expected
    ):
        sys.exit(2)
    scope = {"__name__": "trusted_journey", "__file__": path}
    exec(compile(code, path, "exec"), scope)
    scope["run"](SDK(Path(directory), info["manifest"]["actions"]))
