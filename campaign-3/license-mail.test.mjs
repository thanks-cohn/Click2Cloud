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

import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

test('stage replacement PNG and escaped message, retain key and safe fallback',async()=>{
  const dir = mkdtempSync(tmpdir()+'/mail-test-');
  const here = fileURLToPath(new URL('.',import.meta.url));
  try {
    const message = JSON.parse(readFileSync(here+'email-assets/message.json'));
    message.greeting = '<Welcome & enjoy>';
    message.subject = 'Test order';
    const png = readFileSync(here+'../redown-mini/src/icons/extension-48.png');
    writeFileSync(dir+'/message.json',JSON.stringify(message));
    writeFileSync(dir+'/mascot.png',png);
    const stage = ()=>JSON.parse(execFileSync('python3',['-B','-c',
      'import json,sys;from pathlib import Path;sys.path.insert(0,sys.argv[1]);from runpy import run_path;print(json.dumps(run_path("stage-mail.py")["assets"](Path(sys.argv[2]))))',here,dir],{cwd:here}));
    const mail = licenseMail({mode:'sandbox',senderAddress,code},stage());
    assert.equal(mail.subject,'[Sandbox] Test order');
    assert.ok(mail.html.includes('&lt;Welcome &amp; enjoy&gt;'));
    assert.ok(mail.text.includes(code) && mail.html.includes(code));
    assert.ok(mail.html.includes('cid:'+mail.attachments[0].content_id));
    assert.equal(mail.attachments[0].content,png.toString('base64'));
    writeFileSync(dir+'/message.json','{');
    writeFileSync(dir+'/mascot.png',png.subarray(0,20));
    assert.deepEqual(licenseMail({mode:'live',senderAddress,code},stage()),licenseMail({mode:'live',senderAddress,code}));
  } finally { rmSync(dir,{recursive:true}); }
});
