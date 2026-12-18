import test from 'node:test';
import assert from 'node:assert/strict';
import { licenseMail } from './license-mail.mjs';

const senderAddress = 'developer@tinker.services';
const code = 'EXAMPLE-NOT-A-REAL-LICENSE';
test('live email uses the branded display name without changing the address or key', () => {
  const mail = licenseMail({ mode:'live', senderAddress, code });
  assert.equal(mail.from, 'ReDown by Tinker & Co. <developer@tinker.services>');
  assert.equal(mail.subject, 'Your ReDown Premium license');
  assert.ok(mail.text.includes(code));
  assert.ok(mail.html.includes(code));
  for (const format of [mail.text, mail.html]) {
    assert.ok(format.includes('Enter License Key'));
    assert.ok(format.includes('Manage License'));
    assert.ok(format.includes('https://redown.online/how-to-activate.html'));
    assert.ok(format.includes('three installations'));
    assert.ok(!format.includes('sandbox'));
  }
});
test('sandbox is labeled and the key is escaped in HTML but unchanged in plain text', () => {
  const code = '<example>&"';
  const mail = licenseMail({ mode:'sandbox', senderAddress:'redown@tinker.services', code });
  assert.match(mail.subject,/^\[Sandbox\]/);
  assert.match(mail.text,/not a live purchase/);
  assert.match(mail.html,/not a live purchase/);
  assert.ok(mail.text.includes(code));
  assert.ok(mail.html.includes('&lt;example&gt;&amp;&quot;'));
  assert.ok(!mail.html.includes(code));
});
