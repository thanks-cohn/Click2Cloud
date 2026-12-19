import assert from 'node:assert/strict';
import { readFileSync,readdirSync } from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {posix} from 'node:path';
const dir=process.argv[2]
const read=f=>readFileSync(dir+'/'+f)
const files=readdirSync(dir,{recursive:true})
const m=JSON.parse(read('manifest.json'))
const baseline=JSON.parse(execFileSync('git',['show','516d9db3:redown-mini/src/manifest.json']))
assert.deepEqual({...m,version:baseline.version},baseline)
const id=createHash('sha256').update(Buffer.from(m.key,'base64')).digest('hex').slice(0,32).replace(/./g,x=>String.fromCharCode(97+parseInt(x,16)))
assert.equal(id,'ajppphdiamdobknpamcheohmdbdbeoal')
for(const name of files.filter(f=>/\.(mjs|css|html)$/.test(f))){
 const source=read(name).toString()
 assert.doesNotMatch(source,/BEGIN (?:EC |RSA )?PRIVATE KEY|(?:sk|rk)_(?:test|live)_[\w]{8,}|whsec_[\w]{8,}/)
 if(name.endsWith('.html'))assert.doesNotMatch(source,/<script(?![^>]*\bsrc=)|\son\w+=|javascript:/i)
 const pattern=name.endsWith('.mjs')?/(?:\bfrom\s*|\bimport\s*\(?)['"]([^'"]+)['"]/g:name.endsWith('.html')?/\bsrc="([^"]+)"/g:/url\(["']?([\w./-]+)/g
 for(const [,path] of source.matchAll(pattern)){
  if(path==='data')continue
  assert.ok(files.includes(posix.join(posix.dirname(name),path)),name+' missing '+path)
 }
}
for(const name of ['license.html','license.mjs','license.css','licensing-recovery.html','licensing-recovery.mjs'])assert.ok(files.includes(name))
for(const name of ['cluddy-icon.png','cluddy-premium.png','top-a-mask.svg',...['a','b'].flatMap(side=>['top','second','third','fourth'].map(n=>n+'-'+side+'.png'))]){
 const file='artwork/license/'+name
 assert.ok(read(file).equals(execFileSync('git',['show','9f42ca2:redown-mini/src/'+file],{maxBuffer:15000000})))
}
console.log('PASS',m.version,id,'unchanged permissions/OAuth/CSP, static script and import checks, 11 donor asset byte matches')
