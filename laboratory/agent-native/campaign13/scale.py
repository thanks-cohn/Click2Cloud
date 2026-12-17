"""Controlled browser benchmark. Serve only recorder.mjs and provenance.mjs on an empty loopback origin."""

import argparse, json, os, resource, statistics, sys, time
from pathlib import Path
from tempfile import TemporaryDirectory
import psutil
from playwright.sync_api import sync_playwright
from recording import Index, export_session
from evidence import validate_session


def meter():
    ru = resource.getrusage(resource.RUSAGE_SELF)
    return time.perf_counter(), time.process_time(), ru.ru_maxrss


def elapsed(t):
    w, c, r = meter()
    return dict(
        wallMs=round(1000 * (w - t[0]), 2), cpuMs=round(1000 * (c - t[1]), 2), peakKiB=r
    )


def bench(browser, root, url):
    process = psutil.Process(
        next(
            p["id"]
            for p in browser.new_browser_cdp_session().send(
                "SystemInfo.getProcessInfo"
            )["processInfo"]
            if p["type"] == "browser"
        )
    )

    def browser_cost():
        cpu = rss = 0
        for p in [process, *process.children(recursive=True)]:
            try:
                c = p.cpu_times()
                cpu += c.user + c.system
                rss += p.memory_info().rss
            except psutil.Error:
                pass
        return dict(browserCpuSeconds=round(cpu, 3), browserRssKiB=rss // 1024)

    page = browser.contexts[0].new_page()
    page.goto(url)
    page.evaluate("""async()=>{
      window.mod=await import('/recorder.mjs');
      window.boot=async()=>{window.r=mod.recorder('0.1.18');await r.ready};
      await boot();
      for(let i=0;i<9;i++){await r.control('start',{mode:'heavy'});await r.control('stop')}
      await r.control('start',{mode:'heavy'});
      window.state=async()=> (await r.control('status',{compact:true})).current;
    }""")
    index = Index(root / "events.db")

    def read(id, a, b):
        return page.evaluate(
            "([sessionId,a,b])=>mod.readRange({sessionId},a,b)", [id, a, b]
        )

    for size in (1000, 20000, 100000, 500000):
        before = browser_cost()
        start = meter()
        s = page.evaluate(
            """async n=>{
          let remain=n-(await state()).count;
          while(remain>0){
            const batch=Math.min(5200,remain);
            for(let i=0;i<batch;i++)r.emit('worker','queue',{revision:i});
            await r.drain();remain-=batch;
          }
          return state()
        }""",
            size,
        )
        assert s["count"] == size and not s["gaps"]
        write = elapsed(start)
        t = meter()
        index.sync(s, read)
        sync = elapsed(t)
        record = dict(
            size=size,
            write=write,
            sync=sync,
            before=before,
            after=browser_cost(),
            dbBytes=(root / "events.db").stat().st_size,
            quota=page.evaluate("async()=> (await navigator.storage.estimate()).usage"),
        )
        if size <= 20000:
            t = meter()
            old = page.evaluate(
                """async s=>JSON.parse(await (await (await import('/original.mjs')).exportReport(s,'json')).text())""",
                s,
            )
            assert len(validate_session(old)) == size
            record["full"] = dict(
                **elapsed(t), encodedBytes=len(json.dumps(old, separators=(",", ":")))
            )
            del old
        samples = []
        for j in range(9):
            gid = f"g-{size}-{j}"
            op = dict(id=gid, gestureId=gid)
            page.evaluate(
                """id=>{
              const ids={operationId:id,gestureId:id};
              r.emit('worker','input',{gestureId:id,kind:'native'});
              r.emit('operations','attempt',ids);
              r.emit('operations','output',{...ids,outputId:id,state:'complete'});
              r.emit('operations','terminal',{...ids,state:'complete'});
            }""",
                gid,
            )
            a = index.high
            amount = index.bytes
            t = meter()
            s = page.evaluate("state()")
            index.sync(s, read)
            assert len(index.select(op, a)) == 4
            samples.append(dict(**elapsed(t), encodedBytes=index.bytes - amount))
        record.update(
            live=samples,
            queries=index.queries,
            medianMs=statistics.median(x["wallMs"] for x in samples),
        )
        print(json.dumps(record), flush=True)
    s = page.evaluate("async()=> (await r.control('stop')).current")
    index.sync(s, read)
    assert not s["gaps"] and s["state"] == "Completed"
    index.db.close()
    t = meter()
    result = page.evaluate(
        """async s=>{
      await boot();
      const status=await r.control('status');
      let bytes=0,n=0,peak=0;
      await mod.exportReport(s,'jsonl',indexedDB,{write(chunk){
        n+=chunk.trim().split('\\n').length;bytes+=chunk.length;peak=Math.max(peak,chunk.length)
      },close(){},abort(){}});
      return {reports:status.reportCount,n,bytes,peak}
    }""",
        s,
    )
    assert result["n"] == s["count"] and result["reports"] >= 10
    print(json.dumps(dict(reopenAndStream=result, **elapsed(t))), flush=True)
    page.close()


if __name__ == "__main__":
    port, path = (
        (Path(os.environ["REDOWN_USER_DATA_DIR"]) / "DevToolsActivePort")
        .read_text()
        .splitlines()
    )
    with TemporaryDirectory(dir=".") as folder, sync_playwright() as pw:
        b = pw.chromium.connect_over_cdp(
            "ws://127.0.0.1:" + port + path, no_defaults=True
        )
        bench(b, Path(folder), sys.argv[1])
