import assert from 'node:assert/strict';
import {
  defaultGoogleDrive,
  defaultLocalDownloads,
  menuProjection,
  screenshotOutputs,
} from '../../../redown-mini/src/destinations.mjs';
import { commands } from '../../../redown-mini/src/contract.mjs';
import { limiter, validate } from '../../../redown-mini/src/policy.mjs';

export function generate(seed = 13) {
  const rows = [];
  let state = seed;
  const rng = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  function check(id, journey, fn) {
    try {
      const measured = fn();
      rows.push({ id, journey, status: 'PASS', measured });
    } catch (e) {
      rows.push({ id, journey, status: 'FAIL', reason: e.code ?? 'assertion' });
    }
  }
  for (let mask = 0; mask < 16; mask++)
    for (let ready = 0; ready < 3; ready++) {
      const choices = { localDownloads: defaultLocalDownloads(), googleDrive: defaultGoogleDrive() };
      const all = [...choices.localDownloads.positions, ...choices.googleDrive.positions];
      all.forEach((p, i) => {
        p.enabled = Boolean(mask & (1 << i));
      });
      const auth = ready ? { 'general-cloud': { accountId: 'fixture', parentId: 'root' } } : {};
      if (ready === 2) auth['redown-folder'] = { accountId: 'fixture', parentId: 'managed' };
      const wanted = all.filter((p) => p.enabled).map((p) => p.id);
      for (const command of commands)
        check(
          'shot-' + mask + '-' + ready + '-' + command,
          mask === 0 ? 'J06' : mask === 15 ? 'J05' : mask < 4 ? 'J03' : 'J04',
          () => {
            const run = () => screenshotOutputs({ revision: 0, choices }, 'https://fixture.test/', command, auth);
            if (!mask) {
              assert.throws(run, { code: 'SCREENSHOT_DESTINATION_DISABLED' });
              return 0;
            }
            const targets = run();
            assert.deepEqual(
              targets.map((t) => t.id),
              wanted,
            );
            for (const t of targets) assert.equal(Boolean(t.code), !ready && t.provider === 'google');
            return targets.length;
          },
        );
      check('menu-' + mask + '-' + ready, 'J07', () => {
        const flatten = (items) => items.flatMap((i) => (i.children ? flatten(i.children) : [i.id]));
        const leaves = flatten(menuProjection(choices, auth));
        assert.deepEqual(
          leaves,
          wanted.filter((id) => ready || ['general', 'redown'].includes(id)),
        );
        return leaves.length;
      });
    }
  for (const actions of [1, 2, 3, 5, 10, 20, 50, 100])
    for (const windowMs of [250, 500, 1000, 5000, 10000])
      for (const count of [5, 10, 20, 50, 100])
        for (const gap of [1000, 750, 550, 500, 250, 100, 0, -1]) {
          check(['rate', actions, windowMs, count, gap].join('-'), 'J17', () => {
            const policy = validate({ actions, period: windowMs, unit: 'ms' }),
              allow = limiter();
            let t = 0,
              next = 0,
              remaining = 0,
              accepted = 0;
            for (let i = 0; i < count; i++) {
              if (t >= next) {
                next = t + windowMs;
                remaining = actions;
              }
              const actual = allow(policy, t);
              assert.equal(actual, remaining-- > 0);
              if (actual) accepted++;
              t += gap < 0 ? Math.floor(rng() * 700) : gap;
            }
            assert.ok(allow(policy, t + windowMs));
            return accepted;
          });
        }
  return { schemaVersion: 1, seed, tier: 'controlled pure routing and policy functions', rows };
}
