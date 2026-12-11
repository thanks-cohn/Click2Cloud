#!/usr/bin/env bash
# Run the DOM and controlled extension-API fixture with no external egress.
set -euo pipefail
root=$(cd "$(dirname "$0")/../../.." && pwd -P)
test "$(id -u)" -ne 0
test -f "$root/redown-mini/dist/unpacked/manifest.json"
lane=${1:-shelf}
case "$lane" in shelf|installed) ;; *) exit 2 ;; esac
capture=()
if [[ "$lane" == shelf && -f "$root/work/design/google/index.html" && -d "$root/work/shelf-evidence" ]]; then
  capture=(--ro-bind "$root/work/design/google" /design --bind "$root/work/shelf-evidence" /evidence)
fi
runtime=$(readlink -f "$(command -v node)")
timeout -k 5 60 unshare -Urn bash -eu -c '
  ip link set lo up
  test "$(ip -o link show | wc -l)" -eq 1
  test -z "$(ip route show)"
  exec "$@"
' bash bwrap --unshare-user --uid "$(id -u)" --gid "$(id -g)" --unshare-pid --die-with-parent \
  --clearenv --setenv HOME /tmp --setenv PATH /usr/bin:/bin \
  --ro-bind /usr /usr --symlink usr/lib /lib --symlink usr/lib64 /lib64 --symlink usr/bin /bin \
  --ro-bind /etc /etc --dev /dev --proc /proc --tmpfs /tmp --tmpfs /dev/shm \
  --ro-bind "$runtime" /node --ro-bind "$root" /fixture \
  "${capture[@]}" -- /node "/fixture/laboratory/agent-native/campaign12/$lane.mjs"
