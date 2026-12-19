#!/bin/bash
set -eu
cd "$(dirname "$0")"
dest=supabase/functions/redown-v2
mkdir -p "$dest"
cp ../redown-mini/src/premium-{contract,crypto,registry}.mjs "$dest/"
sed 's|../redown-mini/src/|./|g' edge.ts > "$dest/index.ts"
sed 's|../redown-mini/src/|./|g' service.mjs > "$dest/service.mjs"
python3 stage-mail.py "$dest"
