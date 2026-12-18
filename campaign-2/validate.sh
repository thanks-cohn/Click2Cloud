#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
git archive 34c88ec8ae3c84f815c42fa870e916c46dfe84d4:redown-mini/src | tar -xC "$tmp"
echo 'Accepted baseline'
node campaign-2/smoke.mjs "$tmp"
node --test laboratory/agent-native/campaign13/{auth,dropbox,onedrive}.test.mjs
python3 -B laboratory/agent-native/campaign13/research.py plan --provider local --action screenshot --count 1 --campaigns 1 > "$tmp/plan.json"
node -p "'Python planning only, pinned build '+require('$tmp/plan.json').build"
cd campaign-2
bash stage.sh
deno check --node-modules-dir=none --no-lock supabase/functions/*/index.ts
unzip -q releases/*.zip -d "$tmp/extracted"
diff -qr releases/unpacked "$tmp/extracted"
diff -qr ../redown-mini/dist/unpacked "$tmp/extracted"
echo 'Extracted ZIP'
for file in "$tmp"/extracted/*.mjs; do node --check "$file"; done
node smoke.mjs "$tmp/extracted"
PACKAGE="$tmp/extracted" node --test test.mjs
node browser.mjs "$tmp/extracted"
