import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { capturePlan, parseScreenshotManifest, screenshotManifestJson } from '../src/screenshot/rules.mjs';
import { parseManifest } from '../src/manifest/schema.mjs';
import { manifestTargets } from '../src/manifest/import-plan.mjs';

const vectors = JSON.parse(await readFile(new URL('./campaign-viii-profiles.json', import.meta.url)));
const observation = [];
for (const profile of vectors.profiles) {
  const result = { id: profile.id };
  if (profile.screenshot) {
    const config = parseScreenshotManifest(JSON.stringify(profile.screenshot));
    const exported = screenshotManifestJson(config);
    assert.equal(screenshotManifestJson(parseScreenshotManifest(exported)), exported);
    const ids = { captureId: '00000000-0000-4000-8000-000000000031', commandId: vectors.source.command,
      operationId: '00000000-0000-4000-8000-000000000032' };
    const route = capturePlan({ ids, config, context: { url: vectors.source.page },
      startedAt: '2026-12-10T00:00:00.000Z' });
    const selected = route.outputs.map(({ target }) => [target.provider,
      ...[target.accountId, target.bucketName, target.prefix, target.location].filter(value => value !== undefined)]);
    assert.deepEqual(selected, profile.expectedDestinations);
    assert.equal(new Set(route.outputs.map(row => row.outputId)).size, selected.length);
    result.destinations = selected;
  }
  if (profile.menu) {
    const manifest = parseManifest(JSON.stringify(profile.menu));
    assert.deepEqual(manifest, profile.menu);
    const targets = manifestTargets(manifest);
    result.menuRoutes = targets.simple.length + targets.nested.length + targets.depth.length;
    assert.equal(result.menuRoutes, profile.expectedMenuRouteCount);
  }
  if (profile.extends) result.dependsOn = profile.extends;
  observation.push(result);
}
console.log(JSON.stringify(observation));
