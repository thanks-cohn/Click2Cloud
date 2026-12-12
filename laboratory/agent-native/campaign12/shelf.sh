#!/usr/bin/env bash
# Disposable Playwright profiles. The controlled Shelf serves only package assets.
set -euo pipefail
cd "$(dirname "$0")/../../.."
case "${1:-shelf}" in
  shelf|installed) exec node "laboratory/agent-native/campaign12/${1:-shelf}.mjs" ;;
  *) echo 'Usage: shelf.sh [shelf|installed]' >&2; exit 2 ;;
esac
