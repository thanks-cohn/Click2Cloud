#!/usr/bin/env bash
# Standalone installed boundary. Uses the system Chromium and the already locked Playwright.
set -euo pipefail
root=$(cd "$(dirname "$0")/../../.." && pwd -P)
out=$(realpath "${1:?fresh external output directory required}")
profile=${2:-campaign10}
case "$profile" in campaign10|campaign11) ;; *) exit 3 ;; esac
if [[ $(id -u) == 0 || "$out" == "$root" || "$out" == "$root/"* || -n $(ls -A "$out") ]]; then
  echo 'Use a fresh external output directory and an ordinary Linux user' >&2
  exit 3
fi
for binary in ip bwrap unshare chromium node timeout; do command -v "$binary" >/dev/null; done
test -f "$root/node_modules/playwright-core/package.json"
test -f "$root/redown-mini/dist/unpacked/manifest.json"
runtime=$(dirname "$(readlink -f "$(command -v node)")")
state=$(mktemp -d "$out/isolated.XXXXXX")
trap 'rm -rf -- "$state"' EXIT
mkdir -p "$state/fixture/laboratory/agent-native/$profile" "$state/fixture/laboratory/agent-native/campaign8" \
    "$state/fixture/tests/fixtures/images" "$state/fixture/node_modules/playwright-core"
cp "$root/laboratory/agent-native/$profile/installed.mjs" "$state/fixture/laboratory/agent-native/$profile/"
cp "$root/laboratory/agent-native/campaign8/scenarios.json" "$state/fixture/laboratory/agent-native/campaign8/"
cp "$root/tests/fixtures/images/picture.png" "$state/fixture/tests/fixtures/images/"
uid=$(id -u)
gid=$(id -g)
ulimit -f 16384
timeout -k 5 55 unshare -Urn /bin/bash -eu -c '
  ip link set lo up
  test "$(ip -o link show | wc -l)" -eq 1
  test -z "$(ip route show)"
  exec "$@"
' bash bwrap --unshare-user --uid "$uid" --gid "$gid" --unshare-pid --die-with-parent \
  --clearenv --setenv HOME /test --setenv PATH /usr/bin:/bin --setenv LANG C.UTF-8 \
  --ro-bind /usr /usr --symlink usr/lib /lib --symlink usr/lib64 /lib64 --symlink usr/bin /bin \
  --ro-bind /etc /etc --dev /dev --proc /proc --tmpfs /tmp --tmpfs /dev/shm \
  --ro-bind "$runtime/node" /node --bind "$state" /test --ro-bind "$state/fixture" /fixture \
  --ro-bind "$root/node_modules/playwright-core" /fixture/node_modules/playwright-core \
  --ro-bind "$root/redown-mini/dist/unpacked" /extension \
  -- /node "/fixture/laboratory/agent-native/$profile/installed.mjs" \
  > "$out/browser.json" 2> "$out/chromium.log"
