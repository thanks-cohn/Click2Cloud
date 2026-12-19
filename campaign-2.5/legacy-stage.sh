#!/bin/bash
set -eu
cd "$(dirname "$0")"
dest=supabase/functions/stripe-licensing-webhook-v1
mkdir -p "$dest"
ref=9f42ca2df68d845cbb432bae2cc2431c5b8d6e97:laboratory/agent-native/freemium-attempt-1/licensing-foundation/backend/functions/stripe-licensing-webhook-v1
git show "$ref/crypto-reference.mjs" > "$dest/crypto-reference.mjs"
git show "$ref/index.ts" > "$dest/index.ts"
test "$(git hash-object "$dest/index.ts")" = a67749f001e640c1d27990e8508246ca9c34b101
# After HMAC and authoritative event/session lookups, before any SQL fulfillment.
sed -i '/const s=await getStripe(key,"\/v1\/checkout\/sessions\//a\  if(s.id===eo.id\&\&s.livemode===false\&\&eo.metadata?.purpose==="redown-sandbox"\&\&s.metadata?.purpose==="redown-sandbox")return reply("V2_DESTINATION",200);' "$dest/index.ts"
grep -q V2_DESTINATION "$dest/index.ts"
