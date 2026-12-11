// Independently count syntax witnesses in the pinned sources. The TSV explains their meaning.
import { parse } from '../parser/node_modules/acorn/dist/acorn.mjs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const v1 = '7cdf31489e32d68596cc0c07a9f5d97077f5a97c';
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
const read = filename => readFileSync(new URL(filename, import.meta.url), 'utf8');
const sha = value => createHash('sha256').update(value).digest('hex');
const fail = message => { throw Error(message); };
const evidence = Object.keys(JSON.parse(git('show', v1 + ':laboratory/agent-native/campaign10/catalog.json')));

function witness(text, path) {
  if (path.endsWith('.py')) {
    return text.split('\n').flatMap((line, i) => {
      const match = /^\s*(def|if|for|with|try|finally|raise)\b/u.exec(line);
      return match ? [[i + 1, match[1]]] : [];
    });
  }
  if (!path.endsWith('.mjs')) return [];
  const facts = [];
  const ast = parse(text, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
  const stack = [ast];
  while (stack.length) {
    const node = stack.pop();
    const line = node.loc.start.line;
    const match = /Function|Statement|Expression|Clause|Declarator|Property/u.test(node.type);
    if (match && !['BlockStatement', 'ExpressionStatement', 'MemberExpression', 'NewExpression',
      'BinaryExpression', 'UnaryExpression', 'TemplateLiteral', 'ArrayExpression', 'ObjectExpression'].includes(node.type)) {
      facts.push([line, node.type, node.loc.start.column]);
    }
    if (node.type === 'IfStatement') facts.push([line, node.alternate ? 'else-explicit' : 'else-fallthrough', node.loc.start.column]);
    if (node.optional) facts.push([line, 'optional-short-circuit', node.loc.start.column]);
    for (const value of Object.values(node)) {
      for (const child of Array.isArray(value) ? value : [value]) {
        if (typeof child?.type === 'string' && child.loc) stack.push(child);
      }
    }
  }
  return facts.sort((a, b) => a[0] - b[0] || (a[2] ?? 0) - (b[2] ?? 0) || a[1].localeCompare(b[1], 'en'));
}

function catalog(tsv, revision, baseline = false) {
  const rows = tsv.trimEnd().split('\n').slice(1).map(line => line.split('\t'));
  const ids = new Set(rows.map(row => row[0]));
  if (ids.size !== rows.length || evidence.length === 0) fail('Duplicate semantic ID or missing X catalog');
  const paths = git('ls-tree', '-r', '--name-only', revision, '--', 'redown-mini').trimEnd().split('\n')
    .map(path => path.slice('redown-mini/'.length)).filter(path => path !== 'README.md');
  if (new Set(rows.map(row => row[1])).size !== paths.length || rows.some(row => !paths.includes(row[1]))) {
    fail('Runtime, asset or build path missing from census');
  }
  const domains = new Set(git('show', v1 + ':laboratory/agent-native/campaign9/scope.tsv')
    .split('\n').slice(1).map(line => line.split('\t')[0]));
  const prior = JSON.parse(git('show', v1 + ':laboratory/agent-native/campaign10/catalog.json'));
  const priorIds = new Set(Object.values(prior).flatMap(section => Array.isArray(section)
    ? section.filter(row => row && typeof row === 'object').map(row => row.id) : []));
  const stats = [];
  for (const path of paths) {
    const locator = revision + ':redown-mini/' + path;
    const binary = path.endsWith('.png');
    const source = binary ? '' : git('show', locator);
    const lines = binary ? 0 : source.replace(/\n$/u, '').split('\n').length;
    const facts = witness(source, path);
    let next = binary ? 0 : 1;
    for (const row of rows.filter(row => row[1] === path)) {
      const [id, , first, last, scope, depends, semantics, verification] = row;
      const lo = Number(first);
      const hi = Number(last);
      if (row.length !== 8 || !scope || !semantics || !verification || lo !== next || hi < lo || hi > lines) {
        fail('Missing or wrong semantic anchor: ' + id);
      }
      if (depends.split(';').some(target => !ids.has(target) && !priorIds.has(target) && !domains.has(target))) {
        fail('Unknown dependency: ' + id);
      }
      next = hi + 1;
      const points = facts.filter(([line]) => line >= lo && line <= hi);
      stats.push({ id, path, blob: git('rev-parse', locator).trim(), lines: [lo, hi],
        witnesses: points.length, witnessSha256: sha(JSON.stringify(points)) });
    }
    if (next !== lines + 1) fail('Uncovered trailing lines: ' + path);
  }
  return { schemaVersion: 1, revision, kind: baseline ? 'Local V1' : 'XI milestone', totalPaths: paths.length,
    totalSpans: stats.length, totalTextLines: stats.reduce((sum, { lines: [lo, hi] }) => sum + (lo ? hi - lo + 1 : 0), 0),
    totalSyntaxWitnesses: stats.reduce((sum, row) => sum + row.witnesses, 0), spans: stats };
}

const tsv = read('v1-semantics.tsv');
const baseline = catalog(tsv, v1, true);
for (const [name, changed] of [
  ['missing record', tsv.replace(/^XI-V1-VALUES\t[^\n]+\n/mu, '')],
  ['wrong anchor', tsv.replace('src/contract.mjs\t1\t19', 'src/contract.mjs\t2\t19')],
  ['unknown dependency', tsv.replace('IX-SCOPE-CURRENT', 'XI-DOES-NOT-EXIST')]
]) {
  let rejected = false;
  try { catalog(changed, v1, true); } catch { rejected = true; }
  if (!rejected) fail('Negative control accepted: ' + name);
}
if (process.argv[2] === '--baseline-json') {
  console.log(JSON.stringify(baseline, null, 2));
} else {
  if (JSON.stringify(JSON.parse(read('v1-anchors.json'))) !== JSON.stringify(baseline)) fail('Frozen V1 anchors or witnesses changed');
  console.log(JSON.stringify(Object.fromEntries(Object.entries(baseline).filter(([key]) => key !== 'spans'))));
  console.log('Rejected missing record, wrong anchor and unknown dependency');
}
