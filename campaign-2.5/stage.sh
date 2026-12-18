#!/bin/bash
set -eu
cd "$(dirname "$0")"
dest=supabase/functions/redown-v2
mkdir -p "$dest"
cp ../redown-mini/src/premium-{contract,crypto,registry}.mjs "$dest/"
sed "s|../redown-mini/src/|./|g" edge.ts > "$dest/index.ts"
sed "s|../redown-mini/src/|./|g" service.mjs > "$dest/service.mjs"
mkdir -p supabase/functions/redown-certify
cp "$dest"/premium-*.mjs supabase/functions/redown-certify/
cp ../campaign-2/certify.ts supabase/functions/redown-certify/index.ts
