#!/bin/bash
set -eu
cd "$(dirname "$0")"
test "${1:-}" = --admit-test-device
trap 'rm -f paused.generated.mjs' EXIT
sed -e 's|../releases/unpacked/|./release/unpacked/|' -e "s|'releases/unpacked'|'release/unpacked'|" ../campaign-2.5/checkpoint/paused.mjs >paused.generated.mjs
node --use-env-proxy paused.generated.mjs --admit-test-device
