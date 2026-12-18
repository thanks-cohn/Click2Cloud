#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
node redown-mini/build.mjs >/dev/null
python3 -B redown-mini/package.py >/dev/null
cmp redown-mini/dist/redown-mini-0.1.18.30-unpacked.zip campaign-3/release/redown-mini-0.1.18.30-unpacked.zip
tmp=$(mktemp -d)
unzip -q campaign-3/release/*.zip -d "$tmp"
diff -qr "$tmp" campaign-3/release/unpacked
node campaign-2.5/inspect.mjs "$tmp"
node campaign-2/smoke.mjs "$tmp"
node --test campaign-1/verify.test.mjs laboratory/agent-native/campaign13/{auth,dropbox,onedrive}.test.mjs
cd campaign-3
bash stage.sh
deno check --no-lock --node-modules-dir=none supabase/functions/redown-v2/index.ts
PACKAGE="$tmp" bash tests.sh
