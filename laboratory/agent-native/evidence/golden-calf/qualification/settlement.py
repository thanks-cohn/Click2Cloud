"""Exercise the unpacked recorder via real Chromium IndexedDB, with controlled events only."""
from functools import partial
import http.server, json, os, threading, time
from playwright.sync_api import sync_playwright

server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), partial(
    http.server.SimpleHTTPRequestHandler, directory=os.environ["MODULE_DIR"]))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f"http://127.0.0.1:{server.server_port}"
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ["CHROME"])
    p = browser.new_page()
    p.goto(url)
    def boot():
        p.evaluate("""async()=>{
          window.r=(await import('/recorder.mjs')).recorder('0.1.18')
          await r.ready
          window.statusOf=async action=>{
             const {current:s,failure}=await r.control(action,{compact:true})
             return {state:s.state,pending:s.pending.length,gaps:s.gaps,failure,
                     storageError:s.storageError,count:s.count}
          }
        }""")
    boot()
    for limit, restart in [(120,False),("unlimited",True),(.4,False)]:
        start = p.evaluate("""async timeout=>{
          await r.control('start',{mode:'heavy',limits:{finalization_timeout:timeout}})
          for(let i=0;i<300;i++)r.emit('operations','attempt',{operationId:'test'+i})
          return statusOf('stop')
        }""", limit)
        assert start['pending']==300 and start['state']=='Finalizing'
        t=time.monotonic()
        if restart:
            p.reload()
            boot()
        time.sleep(1 if limit==.4 else 16)
        mid=p.evaluate("statusOf('status')")
        end=p.evaluate("""async()=>{
          for(let i=0;i<300;i++)r.emit('operations','terminal',{operationId:'test'+i,state:'complete'})
          return statusOf('status')
        }""")
        print(json.dumps(dict(timeout=limit,restarted=restart,initial=start,elapsed=time.monotonic()-t,beforeTerminal=mid,end=end)),flush=True)
    p.evaluate("r.control('start',{mode:'heavy'})")
    cdp = p.context.new_cdp_session(p)
    cdp.send('Storage.overrideQuotaForOrigin',dict(origin=url,quotaSize=1024))
    print(json.dumps(cdp.send("Storage.getUsageAndQuota",dict(origin=url))),flush=True)
    for batch in range(40):
        try:
            result=p.evaluate("""async()=>{
              for(let i=0;i<500;i++)r.emit('worker','queue',{revision:i})
              await r.drain()
              return statusOf('status')
            }""")
        except Exception as ex:
            result={"error":str(ex).splitlines()[0]}
            break
        if result["failure"]:break
    print(json.dumps(dict(batch=batch,afterQuota=result)),flush=True)
    cdp.send('Storage.overrideQuotaForOrigin',dict(origin=url))
    print(json.dumps({"restored":p.evaluate("statusOf('stop')")}),flush=True)
    browser.close()
server.shutdown()
