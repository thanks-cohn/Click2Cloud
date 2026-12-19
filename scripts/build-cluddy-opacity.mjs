// Build-only opacity profiles for Pillow-generated, noninterlaced RGBA PNGs.
import {inflateSync} from 'node:zlib';
import {readFile,writeFile} from 'node:fs/promises';
const paeth=(a,b,c)=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;};
export function pngOpacityProfile(png){
 if(png.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw Error('CLUDDY_PNG_SIGNATURE');
 let width,height,parts=[];
 for(let offset=8;offset+12<=png.length;){const length=png.readUInt32BE(offset),type=png.toString('ascii',offset+4,offset+8),data=png.subarray(offset+8,offset+8+length);if(type==='IHDR'){width=data.readUInt32BE(0);height=data.readUInt32BE(4);if(data[8]!==8||data[9]!==6||data[10]||data[11]||data[12])throw Error('CLUDDY_PNG_FORMAT');}if(type==='IDAT')parts.push(data);if(type==='IEND')break;offset+=12+length;}
 if(!width||!height||width>512||height>512)throw Error('CLUDDY_PNG_DIMENSIONS');
 const raw=inflateSync(Buffer.concat(parts),{maxOutputLength:(width*4+1)*height}),stride=width*4;if(raw.length!==(stride+1)*height)throw Error('CLUDDY_PNG_SCANLINES');
 const bins=16,alpha=new Uint32Array(bins*bins);let prev=Buffer.alloc(stride),total=0;
 for(let y=0;y<height;y++){const filter=raw[y*(stride+1)],row=Buffer.alloc(stride);if(filter>4)throw Error('CLUDDY_PNG_FILTER');
  for(let x=0;x<stride;x++){const a=x>=4?row[x-4]:0,b=prev[x],c=x>=4?prev[x-4]:0;const prediction=filter===0?0:filter===1?a:filter===2?b:filter===3?Math.floor((a+b)/2):paeth(a,b,c);row[x]=(raw[y*(stride+1)+1+x]+prediction)&255;}
  for(let x=0;x<width;x++){const v=row[x*4+3];alpha[Math.floor(y*bins/height)*bins+Math.floor(x*bins/width)]+=v;total+=v;}prev=row;
 }
 if(!total)throw Error('CLUDDY_PNG_EMPTY');
 const cells=[];for(let y=0;y<bins;y++)for(let x=0;x<bins;x++){const a=alpha[y*bins+x];if(!a)continue;const x0=Math.ceil(x*width/bins),x1=Math.ceil((x+1)*width/bins),y0=Math.ceil(y*height/bins),y1=Math.ceil((y+1)*height/bins);cells.push([x0/width,y0/height,(x1-x0)/width,(y1-y0)/height,a]);}
 return {width,height,total,cells};
}
export async function buildCluddyOpacityProfiles(directory){
 const pool=JSON.parse(await readFile(new URL('pool.json',directory),'utf8')),profiles=Object.create(null),failures=[];
 if(new Set(pool.assets.map(a=>a.id)).size!==pool.assets.length||new Set(pool.assets.map(a=>a.name)).size!==pool.assets.length||pool.eligible.some(id=>!pool.assets.some(a=>a.id===id)))throw Error('CLUDDY_POOL_INVALID');
 for(const asset of pool.assets){try{if(!/^[\w .()-]+\.png$/i.test(asset.name))throw Error('CLUDDY_ASSET_NAME');profiles[asset.id]=pngOpacityProfile(await readFile(new URL(encodeURIComponent(asset.name),directory)));}catch{failures.push(asset.id);}}
 await writeFile(new URL('opacity-profiles.json',directory),JSON.stringify(profiles)+'\n');
 const valid=Object.keys(profiles).length,eligible=pool.eligible.filter(id=>Object.hasOwn(profiles,id)).length;
 return {state:failures.length||valid!==29||eligible!==16?'DEGRADED':'PASS',valid,eligible,failures};
}
