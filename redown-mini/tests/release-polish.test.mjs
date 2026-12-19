import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
const src = name => readFile(new URL('../src/'+name, import.meta.url), 'utf8');
test('release header and footer remain dynamic, without Google Cloud concept', async () => {
  const html = await src('shelf.html');
  assert.match(html, /<span>DRIVE \+ DROPBOX \+ ONEDRIVE<\/span><span>\+ LOCAL<\/span>/);
  assert.match(html, /<footer class="foot"><span>Tinker &amp; Co\.<\/span><span>Release <span id="version"><\/span>/);
  assert.doesNotMatch(html, /Google Cloud coming soon|Future concept/);
  assert.match(html, /theme-icons\/cluddy-day\.png/);
  assert.match(html, /theme-icons\/cluddy-night\.png/);
  const css = await src('shelf.css');
  assert.match(css, /#t-history\[aria-selected=true\] \{ background:\s*#065f46/);
  assert.match(css, /#t-screenshots\[aria-selected=true\] \{ background:\s*#047857/);
});
test('manifest points to exact donor icon blobs, with original extension identity', async () => {
  const mf = JSON.parse(await src('manifest.json'));
  const expected = {
    'extension-16.png':'d2a0ca05c4f80964c45a10f4afda0fb04af3096c',
    'extension-32.png':'4b3e87a525b440e0a00a4ee99bd2e8201de53b34',
    'extension-48.png':'56f65ab1e8f38bba9c217febd5952cc4f10b8447',
    'extension-128.png':'7df70b8f0542e0ea7bb1b2110b1b2655e5d4cf32',
    'toolbar-16.png':'6eee6553a2d9cbc3bffe9840d3b8bfe06da64c2b',
    'toolbar-32.png':'9b77fc245d3d9c0890234867f2c868d194763544',
    'toolbar-48.png':'e3e3f6975eab55009cfc3ae5cb0b2ae8cb84e434',
    'toolbar-128.png':'2c691bff67c64c4b335c3886db3a0e032a06512a'
  };
  for (const size of [16,32,48,128]) {
    for (const [map,kind] of [[mf.icons,'extension'],[mf.action.default_icon,'toolbar']]) {
      const name = kind+'-'+size+'.png';
      assert.equal(map[size],'icons/'+name);
      const bytes = await readFile(new URL('../src/'+map[size],import.meta.url));
      const digest = createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
      assert.equal(digest,expected[name]);
    }
  }
  const id = createHash('sha256').update(Buffer.from(mf.key,'base64')).digest('hex').slice(0,32)
    .replace(/[0-9a-f]/g,c=>String.fromCharCode(97+parseInt(c,16)));
  assert.equal(id,'ajppphdiamdobknpamcheohmdbdbeoal');
});
test('shelf hides diagnostic status, while actionable errors remain visible', async () => {
  const nodes = new Map();
  const el = id => { assert.match(id,/^lab-/); if(!nodes.has(id)) nodes.set(id,{}); return nodes.get(id); };
  let render;
  const script = (await src('premium-ui.mjs')).replace(/^import .*;\s*$/gm,'');
  vm.runInNewContext(script,{
    el, live:true, premium:async()=> 'fixture', enter:async()=>{}, message:()=> 'error',
    observe: callback => { render=callback; return async()=>{}; },
    chrome:{tabs:{create(){}}}
  });
  render({verified:true,offline:true});
  assert.equal(el('lab-license-active').hidden,false);
  assert.equal(el('lab-license-check').textContent,'');
  render({verified:true,mode:'sandbox'});
  assert.equal(el('lab-license-check').textContent,'');
  render({verified:false,pending:true,mode:'live'});
  assert.match(el('lab-license-check').textContent,/Payment pending/);
  render({verified:false,unavailable:true});
  assert.equal(el('lab-license-check').textContent,'Verification unavailable.');
  render({verified:true,error:'Contact Support'});
  assert.equal(el('lab-license-check').textContent,'Contact Support');
});

test('Settings has no QA panel or heading dot; diagnostics are a separate extension page', async () => {
  const html = await src('shelf.html');
  assert.match(html, /<h2>Settings<\/h2>\s*<div class="settings-stack">\s*<article class="setting-card destinations" id="menu-choices">/);
  assert.doesNotMatch(html, /Private test enrollment|qa-diagnostics|premium-enroll|premium-leave|installation-id|premium-status|premium-diagnostic/);
  const diagnostics = await src('qa-diagnostics.html');
  assert.match(diagnostics, /src="qa-diagnostics.mjs"/);
  for (const id of ['installation-id','premium-enroll','premium-leave','premium-status','premium-diagnostic'])
    assert.match(diagnostics, new RegExp('id="'+id+'"'));
  const manifest = JSON.parse(await src('manifest.json'));
  assert.equal(manifest.web_accessible_resources, undefined);
});

test('diagnostics preserve QA identity, enrollment and production return with existing authority', async () => {
  const nodes = new Map(), actions = [];
  const el = id => { if(!nodes.has(id)) nodes.set(id,{}); return nodes.get(id); };
  let render, refreshes=0;
  const script = (await src('qa-diagnostics.mjs')).replace(/^import .*;\s*$/gm,'');
  vm.runInNewContext(script, {
    el, live:true, premium:async action => { actions.push(action); return 'QA fingerprint · Production fingerprint'; },
    message:()=> 'error', observe:callback => { render=callback; return async()=>{ refreshes++; }; }
  });
  await Promise.resolve();
  assert.equal(el('installation-id').textContent,'QA fingerprint · Production fingerprint');
  assert.equal(el('premium-leave').hidden,false);
  await el('premium-enroll').onclick();
  assert.equal(el('premium-status').textContent,'Private assignment verified.');
  render({verified:true,mode:'sandbox'});
  assert.equal(el('premium-diagnostic').textContent,'Private test mode');
  await el('premium-leave').onclick();
  assert.equal(el('premium-status').textContent,'Production selected on this installation.');
  render({verified:true,offline:true});
  assert.equal(el('premium-diagnostic').textContent,'Verified offline.');
  assert.deepEqual(actions,['ids','enroll','leaveQA']);
  assert.equal(refreshes,2);
});

test('Remaining Saves shows monthly limits without storage implementation details', async () => {
  const remaining = await src('remaining.mjs');
  assert.match(remaining, /About these limits<\/summary><p>Each cloud and action renews monthly\.<\/p>/);
  assert.doesNotMatch(remaining, /Free usage is stored here|redown\/rdata\.json|Dropbox-only usage cannot be recovered/);
});

test('provider heading uses the approved capitalization', async () => {
  assert.match(await src('shelf.html'), /<p class="provider-tagline">All Your Providers<\/p>/);
});
