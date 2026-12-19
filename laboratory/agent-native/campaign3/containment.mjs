import assert from 'node:assert/strict';
import net from 'node:net';
import { readFileSync, writeFileSync } from 'node:fs';

assert.throws(() => readFileSync('/etc/passwd'), { code: 'ERR_ACCESS_DENIED' });
assert.throws(() => writeFileSync('/fixture/package.json', '{}'), { code: 'ERR_ACCESS_DENIED' });
const server = net.createServer();
const code = await new Promise(resolve => {
  server.on('error', error => resolve(error.code));
  server.listen(0, '127.0.0.1', () => { server.close(); resolve('unexpected-listener'); });
});
assert.equal(code, 'EPERM');
console.log(JSON.stringify({ hostReads: 'denied', checkoutWrites: 'denied', socket: code }));
