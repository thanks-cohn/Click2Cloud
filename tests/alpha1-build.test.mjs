import assert from 'node:assert/strict';
import {spawnSync,execFileSync} from 'node:child_process';
import {cp,mkdtemp,readFile,rm,symlink,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import test from 'node:test';

test('ReDown packaging enforces product and Chrome versions independently',async()=>{
 const root=resolve(new URL('..',import.meta.url).pathname);
 const scratch=await mkdtemp(join(tmpdir(),'redown-alpha1-build-'));
 const paths=['extension','src','scripts','right2cloud-module','package.json','package-lock.json'];
 const gitDir=execFileSync('git',['rev-parse','--absolute-git-dir'],{cwd:root,encoding:'utf8'}).trim();
 const revision=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
 try{
  await Promise.all(paths.map(path=>cp(join(root,path),join(scratch,path),{recursive:true})));
  await symlink(join(root,'node_modules'),join(scratch,'node_modules'),'junction');
  const build=()=>spawnSync(process.execPath,['scripts/build-extension.mjs'],{
   cwd:scratch,env:{...process.env,GIT_DIR:gitDir},encoding:'utf8'
  });
  const valid=build();
  assert.equal(valid.status,0,valid.stderr);
  const {extensionId}=JSON.parse(valid.stdout);
  assert.equal(extensionId,'ajppphdiamdobknpamcheohmdbdbeoal');
  const dist=join(scratch,'dist/click2cloud');
  const {BUILD_INFO}=await import(pathToFileURL(join(dist,'src/build-info.mjs')));
  const manifest=JSON.parse(await readFile(join(dist,'manifest.json'),'utf8'));
  assert.equal(BUILD_INFO.revision,revision);
  assert.equal(BUILD_INFO.productVersion,manifest.version_name);
  assert.equal(BUILD_INFO.extensionVersion,manifest.version);
  assert.equal(BUILD_INFO.productVersion,'1.0.17');
  assert.equal(BUILD_INFO.extensionVersion,'3.35.17');
  assert.equal(BUILD_INFO.releaseStage,'Alpha 1');
  assert.match(BUILD_INFO.sourceDigest,/^[a-f0-9]{64}$/);
  assert.match(BUILD_INFO.workerCodeDigest,/^[A-Za-z0-9_-]{43}$/);
  for(const [path,change,failure] of [
   ['package.json',value=>{value.version='1.0.0';},'PRODUCT_VERSION_MISMATCH'],
   ['package-lock.json',value=>{value.version='1.0.0';},'PRODUCT_VERSION_MISMATCH'],
   ['package-lock.json',value=>{value.packages[''].version='1.0.0';},'PRODUCT_VERSION_MISMATCH'],
   ['extension/manifest.json',value=>{value.version_name='1.0.0';},'PRODUCT_VERSION_MISMATCH'],
   ['extension/manifest.json',value=>{value.version='3.34.9';},'EXTENSION_VERSION_MISMATCH'],
  ]){
   const file=join(scratch,path),original=await readFile(file,'utf8'),value=JSON.parse(original);
   change(value);
   await writeFile(file,JSON.stringify(value));
   const invalid=build();
   assert.notEqual(invalid.status,0,path);
   assert.match(invalid.stderr,new RegExp(failure),path);
   await writeFile(file,original);
  }
 }finally{await rm(scratch,{recursive:true,force:true});}
});
