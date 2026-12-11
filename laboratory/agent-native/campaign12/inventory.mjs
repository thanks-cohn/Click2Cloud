// Measure exact source boundaries. Syntax witnesses are separate from human semantic review.
import { execFileSync } from 'node:child_process';
import { parse } from '../parser/node_modules/acorn/dist/acorn.mjs';

const requested = process.argv[2] ?? 'HEAD';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trimEnd();
const revision = git('rev-parse', requested + '^{commit}');
const fileList = git('ls-tree', '-r', '--name-only', revision, '--', 'redown-mini').split('\n')
  .filter(path => !path.endsWith('/README.md'));

function witnesses(source) {
  const queue = [parse(source, { ecmaVersion: 'latest', sourceType: 'module', locations: true })];
  const found = [];
  while (queue.length) {
    const node = queue.pop();
    const line = node.loc.start.line;
    if (/Function|Statement|Expression|Clause|Declarator|Property/u.test(node.type) &&
        !['BlockStatement', 'ExpressionStatement', 'MemberExpression', 'NewExpression', 'BinaryExpression',
          'UnaryExpression', 'TemplateLiteral', 'ArrayExpression', 'ObjectExpression'].includes(node.type)) found.push([line, node.type]);
    if (node.type === 'IfStatement') found.push([line, node.alternate ? 'else-explicit' : 'else-fallthrough']);
    if (node.optional) found.push([line, 'optional-short-circuit']);
    for (const value of Object.values(node)) for (const part of Array.isArray(value) ? value : [value]) {
      if (typeof part?.type === 'string' && part.loc) queue.push(part);
    }
  }
  return found;
}
const files = fileList.map(path => {
  const blob = git('rev-parse', revision + ':' + path);
  if (path.endsWith('.png')) return { path, blob, type: 'binary', lines: 0, syntaxWitnesses: 0 };
  const source = execFileSync('git', ['show', revision + ':' + path], { encoding: 'utf8' });
  const syntaxWitnesses = path.endsWith('.mjs') ? witnesses(source).length
    : path.endsWith('.py') ? source.split('\n').filter(line => /^\s*(def|if|for|with|try|finally|raise)\b/u.test(line)).length : 0;
  return { path, blob, lines: source.replace(/\n$/u, '').split('\n').length, syntaxWitnesses };
});
console.log(JSON.stringify({
  schemaVersion: 1, revision, paths: files.length, textLines: files.reduce((sum, row) => sum + row.lines, 0),
  syntaxWitnesses: files.reduce((sum, row) => sum + row.syntaxWitnesses, 0), files,
  tier: 'structure only; use the campaign rule, source and test links for reviewed behavior'
}, null, 2));
