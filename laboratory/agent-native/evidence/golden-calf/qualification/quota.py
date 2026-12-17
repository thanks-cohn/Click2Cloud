"""Force a small temporary quota before first IndexedDB open on a fresh loopback origin."""
from functools import partial
import http.server, json, os, threading
from playwright.sync_api import sync_playwright

server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), partial(
    http.server.SimpleHTTPRequestHandler, directory=os.environ["MODULE_DIR"]))
threading.Thread(target=server.serve_forever, daemon=True).start()
url=f"http://127.0.0.1:{server.server_port}"
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ["CHROME"])
    p=browser.new_page()
    p.goto(url)
    cdp=p.context.new_cdp_session(p)
    def size():
        m=cdp.send('Storage.getUsageAndQuota',dict(origin=url))
        return {k:m[k] for k in ['quota','usage','overrideActive']}
    cdp.send('Storage.overrideQuotaForOrigin',dict(origin=url,quotaSize=200000))
    print(json.dumps(size()),flush=True)
    p.evaluate("""async()=>{
        window.r=(await import('/recorder.mjs')).recorder('0.1.18')
        await r.ready
        window.statusOf=async action=>{
          const {current:s,failure}=await r.control(action,{compact:true,mode:'heavy'})
          return {state:s.state,pending:s.pending.length,gaps:s.gaps,failure,storageError:s.storageError,count:s.count}
        }
    }""")
    print(json.dumps(p.evaluate("statusOf('start')")),flush=True)
    for batch in range(100):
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
    print(json.dumps(dict(batch=batch,afterQuota=result,storage=size())),flush=True)
    cdp.send('Storage.overrideQuotaForOrigin',dict(origin=url))
    print(json.dumps({"restored":p.evaluate("statusOf('stop')")}),flush=True)
    browser.close()
server.shutdown()
