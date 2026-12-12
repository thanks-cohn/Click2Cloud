import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGoogle, origin, scope } from '../../../redown-mini/src/google.mjs';
for (const status of [401, 403, 404, 409, 429, 500])
  test('J34 J35 upload ' + status + ' preserves single submission and typed state', async () => {
    let puts = 0;
    const disk = {},
      events = [];
    const google = createGoogle({
      registration: { client_id: '12345-controlled.apps.googleusercontent.com', scopes: [scope] },
      identity: { getAuthToken: async () => ({ token: 'fixture', grantedScopes: [scope] }) },
      storage: { get: async () => disk, set: async (o) => Object.assign(disk, o) },
      emit: (p, phase, data) => events.push({ phase, ...data }),
      request: async (url, opt) => {
        if (url.includes('/about')) return Response.json({ user: { permissionId: 'actor' } });
        if (opt.method === 'POST')
          return new Response(null, {
            headers: { location: origin + '/upload/drive/v3/files?upload_id=fixture' },
          });
        puts++;
        return Response.json({}, { status });
      },
    });
    await google.connect();
    await assert.rejects(
      google.publish(
        {
          authority: google.readiness()['general-cloud'],
          id: 'sample-1',
          bytes: 1,
          filename: 'test.png',
          mime: 'image/png',
        },
        new Uint8Array([1]),
        async () => {},
      ),
    );
    assert.equal(puts, 1);
    assert.ok(events.some((e) => e.http === status && e.method === 'PUT'));
    assert.equal(google.status().state, status === 401 ? 'disconnected' : 'connected');
  });
