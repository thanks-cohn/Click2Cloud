import {readFile} from 'node:fs/promises';
const report=JSON.parse(await readFile(new URL('../dist/click2cloud/cluddy-qualification.json',import.meta.url),'utf8'));
if(report.state!=='PASS'||report.valid!==29||report.eligible!==16||report.failures.length)throw Error('CLUDDY_AESTHETIC_QUALIFICATION_FAILED: '+JSON.stringify(report));
const pool=JSON.parse(await readFile(new URL('../dist/click2cloud/extension/cluddy-outlines/pool.json',import.meta.url),'utf8'));
const profiles=JSON.parse(await readFile(new URL('../dist/click2cloud/extension/cluddy-outlines/opacity-profiles.json',import.meta.url),'utf8'));
if(Object.keys(profiles).length!==29||!pool.assets.every(a=>Object.hasOwn(profiles,a.id))||!pool.eligible.every(id=>Object.hasOwn(profiles,id)))throw Error('CLUDDY_PACKAGED_INVENTORY_MISMATCH');
console.log('Cluddy aesthetic asset qualification passed (29 masks, 16 eligible).');
