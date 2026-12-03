import {assertWorkerImports} from './mv3-import-policy.mjs';
import {mkdir,rm,cp,copyFile,readFile,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {WORKER_MODULES} from '../src/cloudflare/deployment.mjs';
import {BUILD_INFO as release} from '../src/build-info.mjs';
import {toolRegistry} from '../src/api/service.mjs';
import {writeFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url),output=new URL('../dist/click2cloud/',import.meta.url);
const [option,...extra]=process.argv.slice(2);
const composition=option?.replace(/^--onboarding=/,'')??'normal';
if(extra.length||!['normal','no-confirmation','none'].includes(composition))throw Error('INVALID_ONBOARDING_COMPOSITION');
const readJSON=async path=>JSON.parse(await readFile(new URL(path,root),'utf8'));
const [sourceManifest,packageInfo,lockInfo]=await Promise.all([
 readJSON('extension/manifest.json'),readJSON('package.json'),readJSON('package-lock.json')
]);
if(!/^\d+\.\d+\.\d+$/.test(release.productVersion)||
   [packageInfo.version,lockInfo.version,lockInfo.packages?.['']?.version,sourceManifest.version_name].some(value=>value!==release.productVersion))
 throw Error('PRODUCT_VERSION_MISMATCH');
const chromeVersion=/^(?:0|[1-9]\d{0,4})(?:\.(?:0|[1-9]\d{0,4})){0,3}$/;
if(!chromeVersion.test(sourceManifest.version)||sourceManifest.version!==release.extensionVersion||
   sourceManifest.version.split('.').some(part=>Number(part)>65535)||!sourceManifest.version.split('.').some(part=>Number(part)>0))
 throw Error('EXTENSION_VERSION_MISMATCH');

await assertWorkerImports({root:fileURLToPath(root)});
await rm(output,{recursive:true,force:true});await mkdir(output,{recursive:true});
for(const dir of ['src','extension'])await cp(new URL(dir,root),new URL(dir,output),{recursive:true});
if(composition==='none'){
 await writeFile(new URL('extension/screenshot-intro-background.mjs',output),
  'export function registerScreenshotIntroduction(){}\n');
 await writeFile(new URL('extension/screenshot-intro-shelf.mjs',output),
  'export function mountScreenshotIntroduction(){}\n');
 await rm(new URL('extension/cluddy/',output),{recursive:true});
}else if(composition==='no-confirmation'){
 await writeFile(new URL('extension/cluddy/confirmation.mjs',output),'export function showConfirmation(){}\n');
 await rm(new URL('extension/cluddy/cloudy-really.png',output));
}
const approvedArtwork={
 'cloudy-chibi.png':'8d4ee2d8a0bee29f09a105309c29bf8ecf18fc2eceedf06b23c0a2eb63186384',
 'cloudy-really.png':'3f13fef97e165c6069255b575147e64c44c6f1e21baf938717aaa248bafeeb9e'
};
for(const [name,digest] of Object.entries(approvedArtwork)){
 if(composition==='none'||name==='cloudy-really.png'&&composition==='no-confirmation')continue;
 const png=await readFile(new URL('extension/cluddy/'+name,output));
 if(createHash('sha256').update(png).digest('hex')!==digest)throw Error('CLUDDY_ARTWORK_MISMATCH: '+name);
}

// Fail packaging rather than ship a Depth manager with missing scoped styles.
const depthCss=await readFile(new URL('extension/depth-destinations.css',output),'utf8');
if(!depthCss.includes('.depth-destinations')||!(await readFile(new URL('extension/app.html',output),'utf8')).includes('href="depth-destinations.css"'))throw Error('DEPTH_STYLES_MISSING');
await mkdir(new URL('right2cloud-module/',output),{recursive:true});await cp(new URL('right2cloud-module/src/',root),new URL('right2cloud-module/src/',output),{recursive:true});
await copyFile(new URL('extension/manifest.json',root),new URL('manifest.json',output));
const revision=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
async function walk(path){const entries=await readdir(new URL(path+'/',output),{withFileTypes:true});return (await Promise.all(entries.map(x=>x.isDirectory()?walk(path+'/'+x.name):path+'/'+x.name))).flat();}
const files=(await Promise.all(['src','extension','right2cloud-module/src'].map(walk))).flat().filter(p=>p!=='src/build-info.mjs').sort();
const hash=createHash('sha256');for(const path of files){hash.update(path);hash.update(await readFile(new URL(path,output)));}
const workerCodeDigest=createHash('sha256').update(JSON.stringify(await Promise.all(WORKER_MODULES.map(async p=>[p,await readFile(new URL(p,root),'utf8')])))).digest('base64url');
const buildInfo={...release,workerCodeDigest,revision,sourceDigest:hash.digest('hex')};
const manifest=JSON.parse(await readFile(new URL('manifest.json',output),'utf8'));
if(buildInfo.extensionVersion!==manifest.version)throw Error('EXTENSION_VERSION_MISMATCH');
if(buildInfo.productVersion!==manifest.version_name)throw Error('PRODUCT_VERSION_MISMATCH');
await writeFile(new URL('src/build-info.mjs',output),'export const BUILD_INFO=Object.freeze('+JSON.stringify(buildInfo)+');\n');

for(const size of [16,32,48,128]){
 const path=manifest.icons?.[size];
 if(!path||manifest.action?.default_icon?.[size]!==path)throw Error('REDOWN_ICON_REFERENCE_INVALID');
 for(const asset of [path,`extension/icons/redown-success-${size}.png`]){
  const png=await readFile(new URL(asset,output));
  if(png.length<24||png.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||
     png.toString('ascii',12,16)!=='IHDR'||png.readUInt32BE(16)!==size||png.readUInt32BE(20)!==size)
   throw Error('REDOWN_ICON_DIMENSIONS_INVALID: '+asset);
 }
}
const id=createHash('sha256').update(Buffer.from(manifest.key,'base64')).digest('hex').slice(0,32).replace(/[0-9a-f]/g,x=>String.fromCharCode(97+parseInt(x,16)));
if(id!=='ajppphdiamdobknpamcheohmdbdbeoal')throw Error('OAUTH_EXTENSION_ID_MISMATCH');
await writeFile(new URL('api-tools.json',output),JSON.stringify({version:'3+1.1',tools:toolRegistry},null,2)+'\n');
console.log(JSON.stringify({extension:fileURLToPath(output),extensionId:id,oauthRedirect:'https://'+id+'.chromiumapp.org/cloudflare'}));
