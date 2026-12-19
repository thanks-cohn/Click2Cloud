#!/usr/bin/env bash
# Only disposable fixture material. The production verifier must reject this root.
set -euo pipefail
umask 077
cd "$(dirname "$0")/../.."
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
mkdir -p "$tmp"/{campaign-2,campaign-3/trust,redown-mini/src}
cp campaign-2/provision.mjs "$tmp/campaign-2/"
cp redown-mini/src/premium-{registry,contract,crypto}.mjs "$tmp/redown-mini/src/"
cp campaign-3/trust/leaf.mjs "$tmp/campaign-3/trust/"
cd "$tmp"
node campaign-2/provision.mjs root
node campaign-2/provision.mjs leaf 1
node campaign-2/provision.mjs certify dclyjjweytusnipwmpwe
args=(root.json leaf.json certificate.json)
if node campaign-3/trust/leaf.mjs "${args[@]}" 2>/dev/null; then exit 1; fi
echo 'PASS untrusted fixture root rejected'
node --input-type=module <<'JS'
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { publicJwk } from './redown-mini/src/premium-crypto.mjs';
const root = publicJwk(JSON.parse(readFileSync('root.json')));
const digest = createHash('sha256').update(JSON.stringify(root)).digest('hex');
const src = readFileSync('campaign-3/trust/leaf.mjs','utf8');
writeFileSync('campaign-3/trust/fixture.mjs',src.replace(/hash === '[a-f0-9]{64}'/, "hash === '" + digest + "'"));
JS
node campaign-3/trust/fixture.mjs "${args[@]}" >/dev/null
echo 'PASS matching fixture root, leaf request and signature'
node -e "const c=require('./certificate.json'); c.body.seq++; require('fs').writeFileSync('certificate.json',JSON.stringify(c))"
if node campaign-3/trust/fixture.mjs "${args[@]}" 2>/dev/null; then exit 1; fi
echo 'PASS altered certificate rejected'
