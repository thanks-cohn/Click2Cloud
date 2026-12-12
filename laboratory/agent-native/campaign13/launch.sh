#!/bin/sh
set -eu
cd "$(dirname "$0")"
lab=laboratory/agent-native/campaign13
if [ ! -f "$lab/research.py" ]; then lab=.; fi
export PYTHONDONTWRITEBYTECODE=1
export REDOWN_LAB="${REDOWN_LAB:-$PWD/private}"
python3 -B "$lab/check-kit.py"
if [ ! -f .venv/.redown-0.1.11 ]; then
    python3 -m venv .venv
    .venv/bin/python -m pip --disable-pip-version-check install --no-cache-dir --timeout 15 --retries 2 -r "$lab/requirements.txt"
    .venv/bin/python -m pip check
    touch .venv/.redown-0.1.11
fi
if [ "$#" -eq 0 ]; then set -- gui; fi
exec .venv/bin/python -B "$lab/research.py" "$@"
