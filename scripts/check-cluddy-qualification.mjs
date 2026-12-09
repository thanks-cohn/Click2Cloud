import {readFile} from 'node:fs/promises';
const report=JSON.parse(await readFile(new URL('../dist/click2cloud/cluddy-qualification.json',import.meta.url),'utf8'));
if(report.state!=='PASS'||report.valid!==29||report.eligible!==16||report.failures.length)throw Error('CLUDDY_AESTHETIC_QUALIFICATION_FAILED: '+JSON.stringify(report));
console.log('Cluddy aesthetic asset qualification passed (29 masks, 16 eligible).');
