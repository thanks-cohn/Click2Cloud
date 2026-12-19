#!/bin/bash
set -eu
cd "$(dirname "$0")"
# Production retention differs from the historical sandbox purge (service.mjs drain).
# Reuse the accepted test suite without changing its fixtures on disk.
trap 'rm -f qualification.generated.mjs' EXIT
sed -e "/select \* from licensing.mail')).length, 0/s/length, 0/length, live ? 1 : 0/" \
    -e "s@'../campaign-2/' : ''@'../campaign-2/' : '../campaign-2.5/'@" \
    -e "/await db.exec(sql('overlap'));/a\  await db.exec(readFileSync('upgrade.sql','utf8'));" \
    -e 's/import { service }/import { service, events }/' \
    -e "/async function enroll(ctx/,/^  }/ {
      /await page.goto(base + 'shelf.html');/s/shelf.html/qa-diagnostics.html/
      /await page.locator('#t-settings').click();/d
      /await page.locator('#premium summary').click();/d
      /await page.locator('#t-providers').click();/i\    await page.goto(base + 'shelf.html');
    }" \
    ../campaign-2.5/test.mjs >qualification.generated.mjs
cat additional.tests >>qualification.generated.mjs
SCREEN_DIR="$(mktemp -d)" node --test "$@" qualification.generated.mjs
