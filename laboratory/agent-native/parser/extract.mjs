import { parse } from 'acorn';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { posix } from 'node:path';

const identifier = node => node?.type === 'Identifier' ? node.name : null;
const unwrap = node => node?.type === 'ChainExpression' ? node.expression : node;
const fn = node => /Function/.test(node?.type ?? '');
const span = ({ loc: { start, end } }) => [start.line, start.column + 1, end.line, end.column + 1];

function names(pattern) {
  switch (pattern?.type) {
    case 'Identifier': return [pattern.name];
    case 'RestElement': return names(pattern.argument);
    case 'AssignmentPattern': return names(pattern.left);
    case 'ArrayPattern': return pattern.elements.flatMap(names);
    case 'ObjectPattern': return pattern.properties.flatMap(prop => names(prop.value ?? prop));
    default: return [];
  }
}

function children(node) {
  return Object.values(node).flatMap(value => Array.isArray(value) ? value : [value])
    .filter(value => value && typeof value.type === 'string');
}

function scope(parent, level) {
  return { parent, level, bindings: new Map() };
}

function lookup(env, name) {
  for (let item = env; item; item = item.parent) {
    if (item.bindings.has(name)) return item.bindings.get(name);
  }
  return null;
}

function propName(node) {
  return (node?.computed ? null : identifier(node?.property ?? node?.key)) ??
    stringLiteral(node?.property ?? node?.key);
}

function stringLiteral(node) {
  if (node?.type === 'Literal' && typeof node.value === 'string') return node.value;
  if (node?.type === 'TemplateLiteral' && node.expressions.length === 0) return node.quasis[0].value.cooked;
  return null;
}

function memberPath(node) {
  node = unwrap(node);
  if (node?.type !== 'MemberExpression') return identifier(node);
  const base = memberPath(node.object), prop = propName(node);
  return base && prop ? base + '.' + prop : null;
}

function stores(env, key, value) {
  const prior = env.bindings.get(key);
  env.bindings.set(key, prior ? { reassigned: true } : value);
}

function register(pattern, env, value) {
  for (const name of names(pattern)) stores(env, name, value);
}

function extract(path, source, inventory, classic, enrich) {
  const ast = parse(source, { ecmaVersion: 'latest', sourceType: classic.has(path) ? 'script' : 'module',
    locations: true });
  const facts = [], contexts = [], root = scope(null, 'module');
  const resolve = request => request.startsWith('.') ?
    posix.normalize(posix.join(posix.dirname(path), request)) : null;

  const add = (kind, name, node, owner, { state = 'definite', targets = [], reason = '', signature } = {}) => {
    const identity = signature ?? source.slice(node.start, node.end);
    const digest = createHash('sha256').update(identity).digest('hex').slice(0, 20);
    facts.push([kind, name || '(dynamic)', span(node), owner, state, targets, reason, digest]);
  };

  function collect(node, parent, env, owner) {
    const type = node.type;
    const ownName = node.id?.name ?? (parent?.type === 'VariableDeclarator' ? identifier(parent.id) : null) ??
      (parent?.type === 'Property' || parent?.type === 'MethodDefinition' ? propName(parent) : null);
    if (type === 'FunctionDeclaration' || type === 'ClassDeclaration') {
      if (ownName) stores(env, ownName, { function: type === 'FunctionDeclaration', owner });
    }
    if (fn(node)) {
      env = scope(env, 'function');
      if (type === 'FunctionExpression' && node.id) stores(env, node.id.name, { function: true });
      for (const param of node.params) register(param, env, {});
    } else if (type === 'ClassExpression' || type === 'ClassDeclaration') {
      env = scope(env, 'class');
      if (node.id) stores(env, node.id.name, {});
    } else if (['BlockStatement', 'StaticBlock', 'ForStatement', 'ForInStatement', 'ForOfStatement',
                'SwitchStatement', 'CatchClause'].includes(type)) {
      env = scope(env, 'block');
      if (type === 'CatchClause') register(node.param, env, {});
    }
    if (type === 'VariableDeclarator') {
      let bindingEnv = env;
      if (parent.kind === 'var') while (bindingEnv.level === 'block') bindingEnv = bindingEnv.parent;
      const simple = node.id.type === 'Identifier';
      register(node.id, bindingEnv, {
        function: simple && fn(node.init),
        literal: simple && parent.kind === 'const' ? stringLiteral(node.init) : null,
        alias: simple && parent.kind === 'const' ? identifier(node.init) : null,
        env: bindingEnv,
      });
      for (const name of names(node.id)) add('declaration', name, node.id, owner, { signature: parent.kind });
    }
    if (type === 'ImportDeclaration') {
      for (const spec of node.specifiers) stores(env, spec.local.name, {
        imported: resolve(node.source.value), namespace: spec.type === 'ImportNamespaceSpecifier',
      });
    }
    if ((fn(node) || /Class(?:Declaration|Expression)/.test(type)) && ownName) {
      add('symbol', ownName, node, owner, { signature: type });
      owner = owner ? owner + '.' + ownName : ownName;
    } else if (fn(node)) {
      owner = owner ? owner + '.(anonymous)' : '(anonymous)';
      add('function', '(anonymous)', node, owner, { signature: node.body.type });
    }
    contexts.push([node, parent, env, owner]);
    for (const child of children(node)) collect(child, node, env, owner);
  }

  function constant(node, env) {
    const literal = stringLiteral(node);
    if (literal !== null) return literal;
    const seen = new Set();
    let binding = lookup(env, identifier(node));
    while (binding && !binding.reassigned && !seen.has(binding)) {
      if (binding.literal !== null && binding.literal !== undefined) return binding.literal;
      seen.add(binding);
      binding = binding.alias ? lookup(binding.env, binding.alias) : null;
    }
    return null;
  }

  function reference(kind, name, node, owner, target = resolve(name)) {
    const present = target && inventory.has(target);
    add(kind, name, node, owner, {
      state: present ? 'definite' : 'unresolved',
      targets: present ? [target] : [],
      reason: present ? '' : target ? 'relative target absent from package' : 'external or bare specifier',
    });
  }

  function field(kind, name, node, owner, reason) {
    const target = { 'channel-send': 'channel', 'channel-test': 'channel', 'method-send': 'method',
      'method-test': 'method', 'event-listen': 'event', 'event-remove': 'event', 'event-emit': 'event',
      'state-read': 'state', 'state-write': 'state', 'state-delete': 'state',
      'browser-api': 'browser-api', 'timer': 'timer' }[kind];
    add(kind, name, node, owner, {
      state: name ? 'possible' : 'unresolved',
      targets: name && target ? [target + ':' + name] : [],
      reason: name ? reason : 'computed, aliased or otherwise unknown ' + kind,
    });
  }

  function objectProperties(node, env) {
    if (node?.type !== 'ObjectExpression') return [];
    return node.properties.map(prop => [propName(prop) ?? constant(prop.key, env), prop.value]);
  }

  function calls(node, env, owner) {
    const callee = unwrap(node.callee);
    const name = memberPath(callee);
    const prop = propName(callee);
    const binding = lookup(env, identifier(callee) ?? (callee?.type === 'MemberExpression' && identifier(callee.object)));
    let call = { state: 'unresolved', reason: 'receiver, callback, global or binding needs source review' };
    if (binding?.imported && inventory.has(binding.imported) && !binding.reassigned &&
        (callee.type === 'Identifier' || binding.namespace && prop)) {
      call = { targets: [binding.imported], reason: 'lexical import binding' };
    } else if ((callee.type === 'Identifier' && binding?.function && !binding.reassigned) || fn(callee)) {
      call = { targets: [path], reason: 'direct function binding or inline body' };
    }
    add(node.type === 'NewExpression' ? 'constructs' : 'calls', name, node, owner, call);

    const args = node.arguments;
    if (['sendMessage', 'postMessage'].includes(prop)) {
      const payload = args.find(arg => arg.type === 'ObjectExpression');
      const fields = new Map(objectProperties(payload, env));
      field('channel-send', constant(fields.get('channel'), env), node, owner, 'literal payload only; verify receiver and routing');
      if (fields.has('method')) field('method-send', constant(fields.get('method'), env), node, owner, 'payload method; check its channel');
    }
    if (['addEventListener', 'removeEventListener', 'dispatchEvent'].includes(prop)) {
      const emit = prop === 'dispatchEvent';
      const event = constant(emit ? args[0]?.arguments?.[0] : args[0], env);
      field(emit ? 'event-emit' : prop === 'addEventListener' ? 'event-listen' : 'event-remove',
        event, node, owner, 'DOM-style event; receiver or emitter needs review');
    }
    if (prop === 'addListener' || prop === 'removeListener') {
      field(prop === 'addListener' ? 'event-listen' : 'event-remove', memberPath(callee.object), node, owner,
        'event port; identify callback and browser lifecycle separately');
    }
    if (name?.startsWith('chrome.') || name?.startsWith('globalThis.chrome.')) {
      field('browser-api', name.replace(/^globalThis\./, ''), node, owner, 'syntactic browser call; browser owns outcome');
    }
    if (name && /(?:^|\.)(?:setTimeout|setInterval|clearTimeout|clearInterval|requestAnimationFrame|cancelAnimationFrame|queueMicrotask|requestIdleCallback|cancelIdleCallback)$/.test(name)) {
      field('timer', name.split('.').at(-1), node, owner, 'callback and scheduling behavior need review');
    }
    const receiver = memberPath(callee.object);
    if (receiver && /(?:^|\.)(?:storage|stores|localStorage|sessionStorage)(?:\.|$)/i.test(receiver) &&
        ['get', 'getItem', 'set', 'setItem', 'put', 'add', 'delete', 'remove', 'removeItem', 'clear'].includes(prop)) {
      const first = args[0];
      const properties = objectProperties(first, env);
      const recordKey = properties.find(([key]) => key === 'id');
      const keys = first?.type === 'ArrayExpression' ? first.elements.map(item => constant(item, env)) :
        recordKey ? [constant(recordKey[1], env)] : properties.length ? properties.map(([key]) => key) : [constant(first, env)];
      const kind = ['get', 'getItem'].includes(prop) ? 'state-read' :
        ['delete', 'remove', 'removeItem', 'clear'].includes(prop) ? 'state-delete' : 'state-write';
      for (const key of new Set(keys)) field(kind, key, node, owner, 'syntactic storage receiver; confirm store and ownership');
    }
    if ((prop === 'getURL' && name?.includes('runtime.')) || prop === 'importScripts' || name === 'importScripts') {
      const requests = prop === 'getURL' ? args.slice(0, 1) : args;
      for (const arg of requests) {
        const asset = constant(arg, env);
        if (asset) reference('resource', asset, node, owner, inventory.has(asset) ? asset : posix.join(posix.dirname(path), asset));
        else add('resource', null, node, owner, { state: 'unresolved', reason: 'computed resource' });
      }
    }
  }

  collect(ast, null, root, '');
  const apiObjects = new Set();
  if (path === 'src/api/service.mjs') {
    const objects = new Map(ast.body.filter(node => node.type === 'VariableDeclaration' && node.kind === 'const')
      .flatMap(node => node.declarations)
      .filter(decl => decl.init?.type === 'ObjectExpression')
      .map(decl => [identifier(decl.id), decl.init]));
    function include(key) {
      const object = objects.get(key);
      if (!object || apiObjects.has(object)) return;
      apiObjects.add(object);
      for (const part of object.properties) {
        if (part.type === 'SpreadElement') include(identifier(part.argument));
      }
    }
    include('definitions');
  }
  for (const [node, , env] of contexts) {
    const changed = node.type === 'AssignmentExpression' ? node.left :
      node.type === 'UpdateExpression' ? node.argument :
      ['ForInStatement', 'ForOfStatement'].includes(node.type) ? node.left : null;
    for (const key of names(changed)) {
      const binding = lookup(env, key);
      if (binding) binding.reassigned = true;
    }
  }
  for (const [node, parent, env, owner] of contexts) {
    if (['ImportDeclaration', 'ExportAllDeclaration', 'ExportNamedDeclaration'].includes(node.type) && node.source) {
      reference(node.type === 'ImportDeclaration' ? 'imports' : 're-exports', node.source.value, node, owner);
    }
    if (node.type === 'ImportExpression') {
      const request = constant(node.source, env);
      if (request) reference('dynamic-import', request, node, owner);
      else add('dynamic-import', null, node, owner, { state: 'unresolved', reason: 'computed module specifier' });
    }
    if (node.type === 'ExportNamedDeclaration' || node.type === 'ExportAllDeclaration' || node.type === 'ExportDefaultDeclaration') {
      const exports = node.type === 'ExportDefaultDeclaration' ? ['default'] :
        node.type === 'ExportAllDeclaration' ? [node.exported?.name ?? '*'] :
        node.specifiers?.length ? node.specifiers.map(spec => spec.exported.name ?? spec.exported.value) :
        node.declaration?.declarations?.flatMap(decl => names(decl.id)) ?? [node.declaration?.id?.name];
      for (const entry of exports.filter(Boolean)) add('export', entry, node, owner, { signature: entry });
    }
    if (node.type === 'CallExpression' || node.type === 'NewExpression') calls(node, env, owner);
    if (node.type === 'NewExpression' && identifier(node.callee) === 'URL' &&
        memberPath(node.arguments[1]) === null && node.arguments[1]?.type === 'MemberExpression' &&
        node.arguments[1].object.type === 'MetaProperty' && propName(node.arguments[1]) === 'url') {
      const asset = constant(node.arguments[0], env);
      if (asset) reference('resource', asset, node, owner);
      else add('resource', null, node, owner, { state: 'unresolved', reason: 'computed module-relative URL' });
    }
    if (enrich && node.type === 'MemberExpression' && node.computed && !propName(node)) {
      const key = constant(node.property, env);
      if (key !== null && /^[A-Za-z0-9_$.:/-]{1,96}$/.test(key)) {
        add('computed-key-value', key, node, owner,
          { reason: 'immutable lexical string; receiver and executed path remain unset' });
      }
    }
    if (enrich && (node.type === 'CallExpression' || node.type === 'NewExpression')) {
      const callee = unwrap(node.callee), method = propName(callee) ?? identifier(callee);
      const args = node.arguments, receiver = memberPath(callee?.object);
      if (['addEventListener', 'removeEventListener', 'addListener', 'removeListener', 'then', 'catch',
           'finally', 'setTimeout', 'clearTimeout', 'setInterval', 'queueMicrotask', 'requestAnimationFrame'].includes(method)) {
        const dom = method.endsWith('EventListener');
        const callback = unwrap(args[dom ? 1 : 0]), binding = lookup(env, identifier(callback));
        const event = dom ? constant(args[0], env) : receiver;
        if (fn(callback) || (binding?.function && !binding.reassigned)) {
          add('callback-binding', method, node, owner, { targets: [path],
            reason: 'lexical inline or local function; actual scheduling remains unobserved' });
        }
        if (event && /^[A-Za-z0-9_.:-]{1,96}$/.test(event)) {
          add('callback-port', event, node, owner, { state: 'possible',
            targets: ['event:' + event], reason: 'literal event or port; runtime identity remains unobserved' });
        }
      }
      if (['getElementById', 'querySelector', 'querySelectorAll', 'closest', 'matches'].includes(method)) {
        const selector = constant(args[0], env);
        if (selector && /^#?[A-Za-z_][A-Za-z0-9_-]{0,96}$/.test(selector)) {
          add('dom-selector', method === 'getElementById' ? '#' + selector : selector, node, owner,
            { state: 'possible', reason: 'literal selector; bound document and lifetime require review' });
        }
      }
      if (['deleteDatabase', 'open', 'createObjectStore', 'objectStore', 'deleteObjectStore',
           'transaction', 'createIndex', 'index', 'deleteIndex'].includes(method)) {
        const first = args[0];
        const keyNodes = first?.type === 'ArrayExpression' ? first.elements : [first];
        for (const keyNode of keyNodes) {
          const name = constant(keyNode, env);
          if (name && /^[A-Za-z0-9_.:-]{1,96}$/.test(name)) {
            add('storage-address', name, node, owner, { state: 'possible',
              targets: ['state:' + name], reason: method + ': storage-like API; receiver proof required' });
          }
        }
      }
      if (['test', 'it', 'describe'].includes(method) && !receiver) {
        const name = constant(args[0], env);
        if (name && name.length <= 220) add('test-name', name, args[0], owner,
          { state: 'possible', reason: 'literal fixture registration; selected execution has its own receipt' });
      }
    }
    if (node.type === 'MemberExpression' && node.computed && !propName(node)) {
      add('computed-member', memberPath(node.object), node, owner,
        { state: 'unresolved', reason: 'computed property identity needs data flow' });
    }
    if (node.type === 'BinaryExpression' && ['===', '==', '!==', '!='].includes(node.operator)) {
      for (const [candidate, other] of [[node.left, node.right], [node.right, node.left]]) {
        const key = propName(unwrap(candidate));
        const role = key ?? identifier(candidate);
        if (role === 'channel' || role === 'method') field(role + '-test', constant(other, env), node, owner,
          'comparison only; verify dispatch scope and polarity');
      }
    }
    if (node.type === 'SwitchStatement' && ['channel', 'method'].includes(propName(unwrap(node.discriminant)) ?? identifier(node.discriminant))) {
      const role = propName(unwrap(node.discriminant)) ?? identifier(node.discriminant);
      for (const arm of node.cases) if (arm.test) field(role + '-test', constant(arm.test, env), arm.test, owner, 'dispatch candidate; verify scope');
    }
    if (node.type === 'Property' && propName(node) === 'channel') {
      const channel = constant(node.value, env);
      add('channel-field', channel, node, owner, { state: channel ? 'possible' : 'unresolved',
        targets: channel ? ['channel:' + channel] : [], reason: 'object field; verify sender and execution path' });
    }
    if (node.type === 'AssignmentExpression' && /^on[a-z]+$/.test(propName(unwrap(node.left)) ?? '')) {
      field('event-listen', propName(unwrap(node.left)).slice(2), node, owner, 'DOM-style on-event assignment');
    }
    if (node.type === 'Property' && apiObjects.has(parent)) {
      add('api-definition', propName(node), node, owner, { signature: 'trusted API method' });
    }
    if (node.type === 'Property' && ['code', 'errorCode'].includes(propName(node))) {
      const code = constant(node.value, env);
      if (/^[A-Z][A-Z0-9_]{3,}$/.test(code ?? '')) add('error', code, node, owner);
    }
    if (node.type === 'ThrowStatement') {
      const code = constant(unwrap(node.argument)?.arguments?.[0] ?? node.argument, env);
      add('throws', /^[A-Z][A-Z0-9_]{3,}$/.test(code ?? '') ? code : null, node, owner,
        { state: code ? 'possible' : 'unresolved', reason: 'throw expression; inspect caller and error boundary' });
    }
  }
  return facts;
}

const input = JSON.parse(readFileSync(0, 'utf8'));
const inventory = new Set(input.paths), classic = new Set(input.classic ?? []);
const result = {};
for (const [path, source] of Object.entries(input.sources)) {
  try {
    result[path] = { facts: extract(path, source, inventory, classic, input.enrich) };
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    result[path] = { error: error.message };
  }
}
process.stdout.write(JSON.stringify(result));
