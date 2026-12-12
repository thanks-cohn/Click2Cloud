import { generate } from './scenarios.mjs';
const report=generate(Number(process.argv[2]));
console.log(JSON.stringify(report));
if(report.rows.some(row=>row.status!=='PASS')) process.exitCode=1;
