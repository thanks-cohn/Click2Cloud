#!/bin/bash
# Non-network rehearsal. Use ephemeral keys and a disposable copy only.
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp"/{campaign-2,campaign-3,redown-mini/src,private}
cp campaign-2/provision.mjs "$tmp/campaign-2"
cp campaign-3/{verify,service}.mjs "$tmp/campaign-3"
cp redown-mini/src/premium-{registry,contract,crypto}.mjs "$tmp/redown-mini/src"
cd "$tmp/private"
tool=../campaign-2/provision.mjs
ref=llllllllllllllllllll
node "$tool" keys
node "$tool" root
node "$tool" leaf 1
node "$tool" certify "$ref"
node "$tool" registry "$ref"
node --input-type=module <<'JS'
import {events} from '../campaign-3/service.mjs'
import {live} from '../redown-mini/src/premium-registry.mjs'
import {createHash} from 'node:crypto'
import {writeFileSync} from 'node:fs'
const issuer=live.issuer
writeFileSync('metadata.json', JSON.stringify({project:'l'.repeat(20),rootSha256:createHash('sha256').update(JSON.stringify(live.root)).digest('hex'),
account:'acct_fixture',observedAccount:'acct_fixture',product:'prod_fixture',price:'price_fixture',cents:100,
currency:'usd',livemode:true,active:true,type:'one_time',issuer,endpoint:issuer+'/stripe',apiVersion:'2025-04-30.basil',events,privatePurchases:false,sender:'fixture@tinker.services'}))
JS
node ../campaign-3/verify.mjs metadata.json root.json certificate.json
