// Replay the existing HTTP fixtures with current Shelf locators, leaving all assertions in place.
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const pin = '6107d8e55616c37c2c842c9dc07ffff0812cddba';
const [runtimeArg, outputArg, scenario] = process.argv.slice(2);
const cases = {
  shelf: 'test-graft-2-browser.mjs',
  artwork: 'test-graft-2-browser.mjs',
  'history-url': 'test-screenshot-history-url-browser.mjs',
};
if (!runtimeArg || !outputArg || !Object.hasOwn(cases, scenario)) {
  throw Error('Usage: node replay-browser.mjs <graft-3-checkout> <new-output-directory> <shelf|artwork|history-url>');
}
const runtime = resolve(runtimeArg);
const output = resolve(outputArg);
const git = (...args) => execFileSync('git', args, { cwd: runtime, encoding: 'utf8' }).trim();
if (git('rev-parse', 'HEAD') !== pin || git('status', '--porcelain', '--untracked-files=all')) {
  throw Error('A clean detached graft-3 checkout is required');
}
const build = await readFile(join(runtime, 'dist/click2cloud/src/build-info.mjs'), 'utf8');
if (!build.includes('"revision":"' + pin + '"')) throw Error('Build artifact revision differs from graft-3.');

const digest = value => createHash('sha256').update(value).digest('hex');
const original = await readFile(join(runtime, 'scripts', cases[scenario]), 'utf8');
await mkdir(output);
const scratch = await mkdtemp(join(runtime, 'node_modules', 'campaign-005-browser-'));
const launch = join(scratch, 'replay.mjs');
const notes = [];
let source = original;

function replaceOnce(before, after, note) {
  if (source.split(before).length !== 2) throw Error('Existing fixture changed at ' + note);
  source = source.replace(before, () => after);
  notes.push(note);
}

const visit = `async name => {
  const button = page.locator('header [data-view="' + name + '"]');
  if (!await button.isVisible()) await page.locator('#header-more').click();
  await button.click();
}`;
try {
  const pageErrors = "page.on('pageerror', error => evidence.errors.push(error.message));";
  const existingObserver = scenario === 'history-url' ? pageErrors :
    "page.on('pageerror',error=>evidence.errors.push(error.message));";
  replaceOnce(existingObserver, existingObserver + `
    evidence.fixtureTransport ??= [];
    const record = message => { if (evidence.fixtureTransport.length < 16) evidence.fixtureTransport.push(message); };
    page.on('response', response => {
      const url = new URL(response.url());
      if (url.hostname === '127.0.0.1' && !response.ok()) record({path:url.pathname,status:response.status()});
    });
    page.on('requestfailed', request => {
      const url = new URL(request.url());
      if (url.hostname === '127.0.0.1') record({path:url.pathname,error:request.failure()?.errorText});
    });
    page.on('console', message => {
      if (message.type() === 'error' && message.text().includes('module')) record({error:message.text()});
    });`, 'record bounded fixture HTTP/module failures');
  const mimeEntry = scenario === 'history-url' ? "{'.html': 'text/html'," : "{'.js':'text/javascript',";
  replaceOnce(mimeEntry, "{'.json':'application/json'," + mimeEntry.slice(1),
    'serve JSON module assets with application/json in the fixture HTTP server');
  if (scenario === 'history-url') {
    replaceOnce("await page.locator('#theme:enabled').waitFor();",
      "await page.waitForFunction(() => !!window.productFixture);",
      'wait for the fixture host after load instead of the retired #theme selector');
    replaceOnce('const history = async () => {', 'const visit = ' + visit + ';\nconst history = async () => {',
      'reuse the current header overflow action');
    replaceOnce("await page.getByRole('button', {name: 'History', exact: true}).click();",
      "await visit('history');", 'enter History through its visible/current header placement');
    replaceOnce("await page.getByRole('button', {name: 'More', exact: true}).click();\n  await page.getByRole('menuitem', {name: 'Settings', exact: true}).click();",
      "await visit('settings');", 'honor Settings placement in either header location');
  } else {
    replaceOnce(
      `assert.equal(await action.locator('.capture-quote').textContent(),"This one's going in the cringe collection.");`,
      `const {quotes}=JSON.parse(await readFile(join(extension,'extension/screenshot-quotes.json'),'utf8'));
      assert(quotes.includes(await action.locator('.capture-quote').textContent()), 'preview quote must be in the packaged pool');`,
      'qualify the preview against the pinned quote library instead of a retired literal');
    replaceOnce('const visit=name=>page.locator(`header [data-view=${name}]`).click();',
      'const visit=' + visit + ';', 'open the real More menu before visiting a hidden header entry');
  }
  await writeFile(launch, source);
  const result = spawnSync(process.execPath, [launch], {
    cwd: runtime, stdio: 'inherit', timeout: 120_000,
    env: { ...process.env,
      C2C_GRAFT_INSTALLED: '0', C2C_GRAFT_BASELINE: '0',
      C2C_GRAFT_PACKAGE: join(runtime, 'dist/click2cloud'),
      C2C_GRAFT_ARTWORK: scenario === 'artwork' ? '1' : '0',
      C2C_GRAFT_EVIDENCE: output,
      C2C_HISTORY_URL_PACKAGE: join(runtime, 'dist/click2cloud'),
      C2C_HISTORY_URL_EVIDENCE: output,
    },
  });
  await writeFile(join(output, 'adaptation.json'), JSON.stringify({
    scenario, runtimeRevision: pin, evidenceClass: 'HTTP fixture with synthetic Chrome/provider boundaries',
    originalScript: 'scripts/' + cases[scenario], originalSha256: digest(original), replaySha256: digest(source),
    adjustments: notes, exitCode: result.status, error: result.error?.code ?? null,
  }, null, 2) + '\n');
  process.exitCode = result.status ?? 1;
} finally {
  await rm(scratch, { recursive: true, force: true });
}
