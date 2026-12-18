#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
export C2C_CHROME_EXECUTABLE=/usr/bin/chromium
for name in redown-p1 customer-history; do
  for mode in original mime; do
    d=$(mktemp -d)
    f=$(mktemp scripts/ci3-XXXXXX.mjs)
    trap 'rm -f "$f"' EXIT
    cp "scripts/test-$name-browser.mjs" "$f"
    if [[ $mode == mime ]]; then
      sed -i "s|'.mjs':'text/javascript'|'.mjs':'text/javascript','.js':'text/javascript','.json':'application/json'|" "$f"
    fi
    result=0
    C2C_HISTORY_EVIDENCE="$d" C2C_P1_EVIDENCE="$d" timeout 55 node "$f" >"$d/log" 2>&1 || result=$?
    echo "$name $mode exit $result"
    grep -E 'Timeout|AssertionError|Error:|waiting for' "$d/log" |cut -d'/' -f1 |cut -c1-125|head -4 || :
    rm -f "$f"
  done
done
