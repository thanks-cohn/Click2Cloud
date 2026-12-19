// Parse source data only. No module from the input is imported or evaluated.
import { parse } from 'acorn';
import { readFileSync } from 'node:fs';

const input = JSON.parse(readFileSync(0, 'utf8'));
const output = {};
const key = node => node?.name ?? (typeof node?.value === 'string' ? node.value : null);

for (const [path, text] of Object.entries(input)) {
  const facts = [];
  const add = (kind, name, node, owner) => {
    if (!name || !node?.loc || name.length > 180) return;
    const { start, end } = node.loc;
    facts.push([kind, name, [start.line, start.column + 1, end.line, end.column + 1], owner]);
  };
  try {
    const ast = parse(text, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
    const todo = [[ast, null, null]];
    while (todo.length) {
      const [node, parent, inherited] = todo.pop();
      let owner = inherited;
      if (/Function/.test(node.type)) {
        owner = key(node.id) ?? key(parent?.id) ?? key(parent?.key) ?? inherited;
        if (owner && /fixture|mock|stub|harness/i.test(owner)) add('fixture-factory', owner, node, owner);
        for (const param of node.params) {
          const pattern = param.type === 'AssignmentPattern' ? param.left : param;
          for (const prop of pattern.properties ?? []) {
            const name = key(prop.key);
            if (!prop.computed && name && /^(chrome|indexedDB|fault|clock|now|sink|storage|fetch|transport|oauth|current|registrar|authorize.*|on[A-Z].*|read[A-Z].*|write[A-Z].*|.*Factory|.*Adapter)$/.test(name)) {
              add('injected-parameter', name, prop.key, owner);
            }
          }
        }
      }
      if (node.type === 'CallExpression') {
        const name = key(node.callee.property ?? node.callee);
        const first = node.arguments[0];
        if (['get', 'put', 'add', 'delete', 'set', 'getAll', 'openCursor', 'transaction'].includes(name)) {
          const argument = first?.type === 'ObjectExpression' ? first.properties.find(prop => key(prop.key) === 'id')?.value : first;
          if (argument?.type === 'BinaryExpression' && argument.operator === '+' && typeof argument.left.value === 'string') {
            add('computed-key-prefix', argument.left.value, argument, owner);
          }
          if (argument?.type === 'TemplateLiteral') add('computed-key-prefix', argument.quasis[0]?.value.cooked, argument, owner);
          if (name === 'transaction' && first?.type === 'ArrayExpression') {
            for (const element of first.elements) add('transaction-store', key(element), element, owner);
          }
        }
        if (['querySelector', 'querySelectorAll', 'getElementById', 'closest'].includes(name)) add('selector-use', key(first), first, owner);
        if (['test', 'it'].includes(name) && typeof first?.value === 'string') add('test-scenario', first.value, first, owner);
        if (['rejects', 'throws', 'deepEqual', 'equal', 'doesNotThrow'].includes(name) && key(node.callee.object) === 'assert') {
          add('assertion', name, node.callee, owner);
        }
        if (['beforeCommit', 'afterCommit'].includes(key(first))) add('fault-stage', key(first), first, owner);
      }
      for (const value of Object.values(node)) {
        for (const child of Array.isArray(value) ? value : [value]) {
          if (typeof child?.type === 'string') todo.push([child, node, owner]);
        }
      }
    }
    output[path] = { facts: facts.sort((a, b) => a[2][0] - b[2][0] || a[2][1] - b[2][1]) };
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    output[path] = { error: error.message };
  }
}
process.stdout.write(JSON.stringify(output));
