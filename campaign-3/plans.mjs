// Preview only. One row per planned physical save.
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const lab = 'laboratory/agent-native/campaign13/research.py';
const env = { ...process.env, REDOWN_LAB: mkdtempSync(join(tmpdir(), 'plans-')) };
const run = (args) => JSON.parse(execFileSync('python3', ['-B', lab, ...args], { env }));
const state = run(['preflight']);
console.log(
  'Kit',
  state.kit,
  'pin',
  state.version,
  'desktop',
  state.desktop,
  'setup',
  state.setup,
  'calibration',
  state.calibration,
);
for (const provider of ['google', 'dropbox', 'onedrive'])
  for (const action of ['right-click', 'viewport-screenshots']) {
    const args = [
      'run',
      '--' + provider,
      '--' + action,
      '--url',
      'https://commons.wikimedia.org/wiki/Commons:Featured_pictures',
      '--count',
      '2',
      '--max-attempts',
      '2',
      '--scroll-distance',
      '500',
      '--scroll-delay',
      '1s',
      '--timeout',
      '40s',
      '--max-retries',
      '0',
      '--preview',
    ];
    const start = performance.now();
    const plan = run(args);
    const lane = plan.lanes[0];
    assert.ok(
      !plan.execute &&
        lane.provider === provider &&
        (action === 'right-click' ? lane.planned === 2 : lane.viewport_count === 2 && !lane.actions.length),
    );
    console.log('python3 -B', lab, args.join(' '), 'preview_ms', Math.round(performance.now() - start));
    for (let i = 1; i <= 2; i++) console.log(provider, action, i, 'SKIPPED preview only, no physical timing');
  }
