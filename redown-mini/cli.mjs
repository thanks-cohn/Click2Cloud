// File-only interface. This process has no installed extension transport.
import { open } from 'node:fs/promises';
import { apiVersion, commandRequest, runOffline } from './src/api.mjs';
import { manifestLimit } from './src/contract.mjs';

const [first, kind, path, extra] = process.argv.slice(2);
try {
  let request;
  if (first === 'manifest.validate' && ['screenshot', 'menu'].includes(kind) && path && !extra) {
    const file = await open(path);
    try {
      const meta = await file.stat();
      if (!meta.isFile() || meta.size > manifestLimit) throw Error('MANIFEST_SIZE');
      const bytes = Buffer.alloc(meta.size + 1);
      const { bytesRead } = await file.read(bytes, 0, bytes.length, 0);
      if (bytesRead !== meta.size) throw Error('FILE_CHANGED');
      const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes.subarray(0, bytesRead));
      request = { version: apiVersion, operation: first, params: { kind, text } };
    } finally {
      await file.close();
    }
  } else {
    if (kind !== undefined) throw Error('COMMAND_INVALID');
    request = commandRequest(first ?? 'help');
  }
  console.log(JSON.stringify({ version: apiVersion, ok: true, value: runOffline(request) }, null, 2));
} catch (error) {
  const code = error.code ?? error.message;
  console.error(JSON.stringify({ version: apiVersion, ok: false,
    code: typeof code === 'string' && /^[A-Z][A-Z_]+$/u.test(code) ? code : 'FILE_UNAVAILABLE',
    field: error.field ?? null }));
  process.exitCode = 1;
}
