// Measure only the existing pure placement algorithm with fixed fixture rectangles.
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [built, prior] = process.argv.slice(2).map(path => resolve(path));
const opacity = 'dist/click2cloud/extension/cluddy-outlines/opacity-profiles.json';
const profiles = JSON.parse(await readFile(resolve(built, opacity), 'utf8'));
const cohorts = [];
for (const [label, root] of [['pinned', built], ['prepatch', prior]]) {
  const { freeRects, placeCluddyOutlines, CLUDDY_ASSETS } =
    await import(pathToFileURL(resolve(root, 'extension/provider-cluddy.mjs')));
  for (const width of [280, 360, 520]) {
    const height = 700;
    const blocked = Array.from({length: 4}, (_, i) => ({x: 12, y: 130 + 110 * i, w: width - 24, h: 76}));
    const free = freeRects(width, height, blocked);
    const input = { width, height, free, profiles, assets: CLUDDY_ASSETS,
      soft: [{x: 12, y: 12, w: width - 24, h: 42}] };
    for (let i = 0; i < 4; i++) placeCluddyOutlines(input);
    const samples = [];
    let placed;
    for (let i = 0; i < 25; i++) {
      const measuredAt = performance.now();
      placed = placeCluddyOutlines(input);
      samples.push(performance.now() - measuredAt);
    }
    samples.sort((a,b) => a-b);
    cohorts.push({ label, width, height, placed: placed.length, n: samples.length,
      p50Ms: samples[12], p95Ms: samples[23], maxMs: samples[24] });
  }
}
console.log(JSON.stringify({ scope: 'pure placement in Node 24, fixed obstacles, same pinned opacity profiles; no DOM rendering', cohorts }, null, 2));
