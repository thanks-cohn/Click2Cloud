// File-only interface. This process has no installed extension transport.
import { open } from 'node:fs/promises';
import { apiVersion, commandRequest, runOffline } from './src/api.mjs';
import { manifestLimit } from './src/contract.mjs';

async function read(path) {
  const file = await open(path);
  try {
    const meta = await file.stat();
    if (!meta.isFile() || meta.size > manifestLimit) throw Error('MANIFEST_SIZE');
    const bytes = Buffer.alloc(meta.size + 1);
    const { bytesRead } = await file.read(bytes, 0, bytes.length, 0);
    if (bytesRead !== meta.size) throw Error('FILE_CHANGED');
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes.subarray(0, bytesRead));
  } finally {
    await file.close();
  }
}

const [operation, kind, path, second, ...extra] = process.argv.slice(2);
try {
  const fileArgument = { 'manifest.validate': null, 'manifest.convert': null,
    'manifest.recombine': 'extraction', 'manifest.compare': 'other' };
  let request;
  if (Object.hasOwn(fileArgument, operation) && ['screenshot', 'menu'].includes(kind) && path &&
      Boolean(second) === Boolean(fileArgument[operation]) && !extra.length) {
    const params = { kind, text: await read(path) };
    if (second) params[fileArgument[operation]] = await read(second);
    request = { version: apiVersion, operation, params };
  } else {
    if (kind !== undefined) throw Error('COMMAND_INVALID');
    request = commandRequest(operation ?? 'help');
  }
  console.log(JSON.stringify({ version: apiVersion, ok: true, value: await runOffline(request) }, null, 2));
} catch (error) {
  const code = error.code ?? error.message;
  console.error(JSON.stringify({ version: apiVersion, ok: false,
    code: typeof code === 'string' && /^[A-Z][A-Z_]+$/u.test(code) ? code : 'FILE_UNAVAILABLE',
    field: error.field ?? null }));
  process.exitCode = 1;
}
