#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
tmp=$(mktemp -d)
git archive 8ddb22b4:redown-mini/src |tar -xC "$tmp"
node campaign-2/smoke.mjs "$tmp"
node --test campaign-1/verify.test.mjs laboratory/agent-native/campaign13/{auth,dropbox,onedrive}.test.mjs
cd campaign-2.5
bash stage.sh
bash legacy-stage.sh
deno check --node-modules-dir=none --no-lock supabase/functions/{redown-v2,redown-certify}/index.ts
deno cache --node-modules-dir=none --no-lock supabase/functions/stripe-licensing-webhook-v1/index.ts
unzip -q resume/*.zip -d "$tmp/zip"
(cd resume && sha256sum -c SHA256SUMS)
diff -qr ../redown-mini/dist/unpacked "$tmp/zip"
for f in "$tmp"/zip/*.mjs;do node --check "$f";done
node inspect.mjs "$tmp/zip"
node ../campaign-2/smoke.mjs "$tmp/zip"
SCREEN_DIR="$tmp/screens" PACKAGE="$tmp/zip" node --test test.mjs
