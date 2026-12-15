"""Apply isolated transport faults to the existing journey without changing a single assertion."""
import pathlib,subprocess,sys
root=pathlib.Path(__file__).resolve().parents[2]
src=root/'campaign12/journey.test.mjs'
s=src.read_text()
needle="throw Error('Shelf closed');"
assert s.count(needle)==1
for fault in ['return new Promise(()=>{});',"throw Error('Rejected renderer');"]:
    print('Injected', fault,flush=True)
    subprocess.run(['node','--input-type=module'],input=s.replace(needle,fault).replace("async setTitle() {}", "async setTitle() {"+fault+"}"),text=True,cwd=src.parent,check=True,timeout=12)
