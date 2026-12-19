export function pdfFixture(pageCount,{pageWidth=432,pageHeight=594,padding=64_000}={}){
 const font=3+2*pageCount, action=font+1, link=font+2;
 const objects=['<< /Type /Catalog /Pages 2 0 R /OpenAction '+action+' 0 R >>',
  `<< /Type /Pages /Count ${pageCount} /Kids [${Array.from({length:pageCount},(_,i)=>`${3+2*i} 0 R`).join(' ')}] >>`];
 for(let i=0;i<pageCount;i++){
  const page=3+i*2;
  objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 ${font} 0 R >> >> /Contents ${page+1} 0 R ${i===0?`/Annots [${link} 0 R]`:''} >>`);
  const stream=`BT /F1 24 Tf 30 540 Td (Controlled page ${i+1}) Tj ET\n`+'%'+'.'.repeat(padding)+'\n';
  objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}endstream`);
 }
 objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  '<< /S /JavaScript /JS (app.alert\("This document action must never run"\);) >>',
  '<< /Type /Annot /Subtype /Link /Rect [10 10 200 100] /A << /S /URI /URI (https://unused.invalid/preview) >> >>');
 let text='%PDF-1.7\n';
 const xref=[];
 for(const [i,object] of objects.entries()){
  xref.push(text.length);
  text+=`${i+1} 0 obj\n${object}\nendobj\n`;
 }
 const at=text.length;
 text+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n${xref.map(offset=>String(offset).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${at}\n%%EOF\n`;
 return Buffer.from(text,'ascii');
}
