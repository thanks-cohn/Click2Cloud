"""Reproduce the pinned read-only inventory. Always run at repository root."""
import json, re, subprocess, collections
from pathlib import Path
here=Path(__file__).parent
base='bda696562e678a5099308e6f0a7c40011d8c5b06'
donor='fd22de6fd0573eeca6cdcff5d2dfd4112d146cc4'
def git(*args): return subprocess.check_output(['git',*args],text=True)
def lines(path,rev=base): return git('show',rev+':'+path).splitlines()
mini='redown-mini/src/'
m=lambda name: lines(mini+name)
entries=[]
graph={}
observations={}
for path in git('ls-tree','-r','--name-only',base,mini,'laboratory/agent-native/campaign13').splitlines():
    if not path.endswith(('.py','.mjs','.html','.css')): continue
    src=lines(path)
    graph[path]=[f'{i} {s.strip()}' for i,s in enumerate(src,1) if re.match(r'^\s*(import |from |.*\bimport\()',s)]
    observations[path]=[f'{i} {s.strip()}' for i,s in enumerate(src,1) if re.search(r'notification|feedback|notice|badge|textContent|onMessage|sendMessage|\.history\(|\.poll\(|\.provider\(|\.anchor\(|\.checkpoint\(|\bemit\(|DOCUMENT_MISSING|\.restore\(|\.status.config|\bupdate\("|\.log\("',s,re.I)]
(here/'dependencies.json').write_text(json.dumps(dict(base=base,imports=graph,references=observations),indent=1)+'\n')
rules=json.loads(subprocess.check_output(['node','--input-type=module'],input='\n'.join(m('notifications.mjs'))+'\nconsole.log(JSON.stringify(rules))',text=True))
print('ordered incl suppression',len(rules))
automation={'choice':'campaign12/shelf.mjs:129,137','login':'campaign12/shelf.mjs:94','applied':'campaign11/installed.mjs:64 + campaign12/shelf.mjs:151','uncertain':'campaign12/shelf.mjs:77-82'}
for name in ['saved','captured','save-failed','capture-failed','rate','uncertain']:
    automation[name]=automation.get(name,'')+' windows14.py:939-953 feedback sample + acquire.py:745,952'
unknown={'error':'Generic failure can be the only error signal from perform, refresh or console','omitted':'Only immediate omission warning on export','invalid':'File parse failure may have no independent UI','declined':'Storage failure can leave no History row','stale':'Revision/expiry distinction can disappear','folder-failed':'Shared result may refer to multiple providers','menu-pending':'Only retry instruction for missing acknowledgment','draft':'Sole explanation for staging conflict','unchanged':'Sole explicit unchanged result'}
for i,r in enumerate(rules):
    name=r['id']
    worker=r['source']=='worker.mjs'
    typ=r['when'].get('type','')
    origin=('worker.mjs:71-78' if typ=='admission' else 'operations.mjs:113-143 → worker.mjs:53-57') if worker else (
      'shelf.mjs:334,468,509' if typ=='error' else 'shelf.mjs:357-389' if typ.startswith('manifest') else
      'shelf.mjs:426-446' if typ in ['debug.set','screenshot.rules','destinations.set'] else
      'shelf.mjs:367-467' if not typ else 'shelf.mjs:451-474')
    state='automation' if name in automation else 'uncertain' if name in unknown else 'admitted' if name else 'suppression'
    reason=automation.get(name) or unknown.get(name) or ('No match' if not name else
       'Readback remains in '+('History / capacity and protected toolbar' if worker else 'Settings / Screenshots / Chrome downloads' if origin!='shelf.mjs:451-474' else 'Providers status, errors and retry controls'))
    entries.append(dict(**r,order=i+1,anchor=f'notifications.mjs:{10+i}',producer=origin if name else 'decide:58-62',
       audience='consumer',channel='Shelf notice' if name else 'none',status=state,reason=reason,
       open='on' if name else 'never',closed='off' if worker and state=='admitted' else 'unavailable',
       toolbar='protected on both · windows14.py:544,939' if worker else 'none',mode='Static',
       reach='conditional · predicate witness only' if name else 'unmatched → null'))
def extra(id,anchor,message,channel,when,status='protected',audience='consumer',reason='Inline state or required readback, see untouchable.md'):
    entries.append(dict(id=id,anchor=anchor,message=message,channel=channel,when=when,status=status,reason=reason,audience=audience))
src=m('shelf.mjs')
for n in range(26,98):
    key,text=src[n-1].strip().split(': ',1)
    extra('code.'+key,f'shelf.mjs:{n}',text.strip("',"),'Inline errors','explain / History if code = '+key+' else raw code · 138,209,255,266',reason='Recovery detail, availability depends on caller and output')
for a,b,key,trigger in [(109,125,'loading','busy or pending, reduced motion'),(130,139,'request','error, raw fallback + field'),(144,155,'manifest','menu or screenshot witness'),(158,168,'draft','preview exists'),(180,197,'history','page and operation'),(199,236,'receipt','per output and proof'),(244,258,'cloud','Dropbox / OneDrive'),(260,274,'drive','Google'),(275,291,'selection','manifest and destination state'),(309,324,'assignment','shortcut, capacity and version'),(356,359,'file','file selection'),(402,418,'command','debug enabled and command response')]:
    extra('inline.'+key,f'shelf.mjs:{a}-{b}','\n'.join(src[a-1:b]),'Inline state',trigger,audience='developer' if key=='command' else 'consumer')
for file in ['reports.mjs','rate-ui.mjs','observation-ui.mjs','disclosures.mjs','worker.mjs','recorder.mjs','operations.mjs']:
    ss=m(file)
    for n,line in enumerate(ss,1):
        if re.search(r'textContent\s*=|console.warn|\bemit\(|\.title\s*=',line):
            extra(f'{file}.{n}',f'{file}:{n}', '\n'.join(ss[n-1:next((i for i in range(n,min(n+18,len(ss)+1)) if ';' in ss[i-1]),n)]),'Settings' if file in ['rate-ui.mjs','disclosures.mjs'] else 'Diagnostics', 'on enclosing handler / state update', audience='consumer' if file in ['rate-ui.mjs','disclosures.mjs'] else 'developer')
for n,s in enumerate(m('shelf.html'),1):
    if re.search('<(?:p|small|aside|output|strong|span)\\b',s) and re.search(r'>[^< ]',s):
        extra('markup.'+str(n),f'shelf.html:{n}',re.sub('<[^>]+>',' ',s).strip(),'Inline labels','when parent visible')
for n,s in enumerate(m('menu-preferences.mjs')[27:35],28):
    for key in re.findall(r"'(\w+)'",s) if n<=30 else re.findall(r'(\w+):',s):
        extra('portable.'+key,f'menu-preferences.mjs:{n}',s.strip(),'Portable','validation / default comparison only','schema',reason='No Mini delivery consumer found')
for n,s in enumerate(lines('laboratory/P0-NOTIFICATION-BOUNDARY-REFERENCE.md',donor),1):
    if s.startswith('| `'):
        for key in re.findall(r'`([\w-]+)`',s.split('|')[1]):
            extra('v4.'+key,'laboratory/P0-NOTIFICATION-BOUNDARY-REFERENCE.md:'+str(n),s,'Base V4','donor only','historical',reason='No Mini transport authority')
extra('v4.provider-hello','extension/provider-hello-notification.mjs:1-9','Good to Go!','Base V4','ready + connected + authorized + READY','historical')
extra('consent','manifest.json:18-37','Chrome / provider owned','External','authorization or permission prompt','external')
extra('kit.restore','campaign13/acquire.py:2032-2071','RESTORE_PENDING','Research Kit','unresolved marker or cleanup failure','protected','operator')
catalog=dict(version=1,base=base,donor=donor,entries=entries)
(here/'catalog.json').write_text(json.dumps(catalog,indent=1,ensure_ascii=False)+'\n')
with (here/'catalog.md').open('w') as f:
    print('# AS-IS decisions and dependency crosswalk\n\nMini src at '+base+'. IF fields all match (array means any listed value), THEN first row wins, ELSE advance. Last row suppresses. All explicit matches default on in a loaded Shelf, no closed box. Worker rows additionally drive protected toolbar in both contexts. Closed off denotes proposed opt-in pop-out only. See JSON for exact multiline inline templates, class and reasons.\n\n|Order / ID|Condition|Output|Severity / ms|Origin|Class|\n|---|---|---|---|---|---|',file=f)
    for r in entries:
        fields=[str(r.get('order',''))+' '+str(r['id']),json.dumps(r['when'],ensure_ascii=False),str(r['message']) if 'order' in r else r['channel']+' · '+str(r['message'])[:140],str(r.get('severity',''))+' '+str(r.get('lifetime','')),r['anchor']+' '+r.get('producer',''),r['status']]
        print('|'+ '|'.join(s.replace('|','&#124;').replace('\n',' ') for s in fields)+'|',file=f)
for key in ('status','channel','audience','producer'):print(key,collections.Counter(r.get(key) for r in entries))
if '--package' in __import__('sys').argv:
    Path(mini+'presentation-catalog.mjs').write_text('// Generated by evidence/presentation/map.py --package from pinned sources.\nexport default '+json.dumps(catalog,ensure_ascii=False,separators=(',',':'))+';\n')
