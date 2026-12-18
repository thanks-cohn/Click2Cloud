#!/usr/bin/env bash
# Unreleased local copy only. No private keys, provider calls or release writes.
set -euo pipefail
cd "$(dirname "$0")/../.."
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
mkdir -p "$tmp"/{campaign-2,redown-mini,campaign-3}
cp campaign-2/provision.mjs "$tmp/campaign-2/"
cp -R redown-mini/{src,build.mjs,package.py} "$tmp/redown-mini/"
cp campaign-3/{edge.ts,service.mjs,stage.sh} "$tmp/campaign-3/"
cp campaign-3/trust/root.json "$tmp/"
(
  cd "$tmp"
  node campaign-2/provision.mjs registry dclyjjweytusnipwmpwe
  node redown-mini/build.mjs >/dev/null
  python3 -B redown-mini/package.py >/dev/null
  unzip -q redown-mini/dist/*.zip -d extracted
  bash campaign-3/stage.sh
  cmp extracted/premium-registry.mjs campaign-3/supabase/functions/redown-v2/premium-registry.mjs
  node --input-type=module <<'JS'
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { live, sandbox } from './extracted/premium-registry.mjs';
import { selectProfile } from './extracted/premium.mjs';
assert.equal(live.issuer, 'https://dclyjjweytusnipwmpwe.supabase.co/functions/v1/redown-v2');
assert.equal(createHash('sha256').update(JSON.stringify(live.root)).digest('hex'),
  '41382da20476abdfb6966ce83b55bab93c67f92759c9ffad57dd76f79893f489');
assert.notEqual(live.root.x, sandbox.root.x);
for (const qa of [false, true, false]) assert.equal(selectProfile(qa, { live, sandbox }), qa ? sandbox : live);
JS
)
diff -qr -x premium-registry.mjs campaign-3/release/unpacked "$tmp/extracted"
node campaign-2.5/inspect.mjs "$tmp/extracted"
node campaign-2/smoke.mjs "$tmp/extracted"
echo 'PASS temporary public registry package and staging only'
