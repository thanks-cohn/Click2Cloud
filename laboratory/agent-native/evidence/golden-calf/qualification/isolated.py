"""Run with PYTHONPATH pointing at the kit's campaign13 directory. Uses synthetic events."""
import json,resource,time,statistics,sys,tempfile,os,zipfile
from pathlib import Path
from recording import Index,export_session,PAGE
from evidence import validate_session
n=int(sys.argv[1])
s=dict(sessionId="bench",schemaVersion=1,mode="heavy",count=n,adapters={},state="Completed",endedAt=1,gaps=0,pending=[])
def read(id,a,b):
    return [dict(schemaVersion=1,sessionId=id,sequence=i,producer="worker",phase="queue",tier="internal",context="controlled",epochMs=1797480000000+i,utc="2026-12-17T04:00:00.000Z",monotonicMs=i,timeOrigin=1797480000000,startedAt=None,endedAt=None,durationMs=None,intervalReason="point observation",provider="global",revision=i) for i in range(a,b+1)]
def metrics(start,cpu):
    return dict(wallMs=round((time.perf_counter()-start)*1000,3),cpuMs=round((time.process_time()-cpu)*1000,3),peakKiB=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss)
def now():return time.perf_counter(),time.process_time()
with tempfile.TemporaryDirectory(dir=".") as d:
    base=Path(d)
    start=now()
    idx=Index(base/"proof.db")
    idx.sync(s,read)
    load=metrics(*start)
    times=[]
    for j in range(21):
        high=s["count"]
        s["count"]+=4
        def increment(id,a,b):
            batch=read(id,a,b)
            for e,phase in zip(batch,("input","attempt","output","terminal")):
                e.update(phase=phase,gestureId=f'g{j}',state="complete")
                if phase!="input":e["operationId"]=f'op{j}'
            return batch
        start=now()
        idx.sync(s,increment)
        assert len(idx.select(dict(gestureId=f'g{j}',id=f'op{j}'),high))==4
        times.append(metrics(*start))
    start=now()
    def batches():
        rows=idx.db.execute("select data from events order by seq")
        while page:=rows.fetchmany(PAGE):yield [json.loads(r[0]) for r in page]
    receipt=export_session(base,s,batches())
    with zipfile.ZipFile(base/"proof.zip","w",zipfile.ZIP_DEFLATED) as z:z.write(base/receipt["file"],receipt["file"])
    with zipfile.ZipFile(base/"proof.zip") as z:assert z.testzip() is None
    print(json.dumps(dict(events=n,load=load,medianMs=statistics.median(t["wallMs"] for t in times),medianCpuMs=statistics.median(t["cpuMs"] for t in times),livePeakKiB=times[-1]["peakKiB"],exportAndZip=metrics(*start),sizes={p.name:p.stat().st_size for p in base.iterdir()},queries=idx.queries)),flush=True)
    idx.db.close()
