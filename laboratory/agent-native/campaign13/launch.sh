#!/bin/sh
set -eu
cd "$(dirname "$0")"
lab=laboratory/agent-native/campaign13
if [ ! -f "$lab/research.py" ]; then lab=.; fi
export PYTHONDONTWRITEBYTECODE=1
export REDOWN_LAB="${REDOWN_LAB:-$PWD/private}"
python=${REDOWN_PYTHON:-${VIRTUAL_ENV:+$VIRTUAL_ENV/bin/python}}
if [ -z "$python" ]; then
    if [ ! -x .venv/bin/python ]; then python3 -m venv .venv; fi
    python=.venv/bin/python
fi
"$python" -B "$lab/check-kit.py"
if [ "$#" -eq 0 ]; then set -- gui; fi
exec "$python" -B "$lab/research.py" "$@"
