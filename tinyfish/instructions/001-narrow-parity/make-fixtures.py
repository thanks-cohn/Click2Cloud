"""Generate harmless deterministic PNG fixtures and hashes; no network or cloud writes."""
from pathlib import Path
import hashlib, json, struct, zlib, html
root = Path(__file__).resolve().parent
out = root / "generated-fixtures"
out.mkdir(exist_ok=True)
routes = json.loads((root / "routes.json").read_text())["routes"]
names = [r["asset"] for r in routes] + [f"repeat-{i}.png" for i in range(1, 5)]
def chunk(tag, data):
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xffffffff)
hashes = {}
for i, name in enumerate(names):
    w = h = 128
    color = bytes(((i*43+17)%256, (i*79+37)%256, (i*113+67)%256))
    raw = (b"\x00" + color*w)*h
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB",w,h,8,2,0,0,0)) + chunk(b"IDAT", zlib.compress(raw)) + chunk(b"IEND",b"")
    (out/name).write_bytes(png)
    hashes[name] = hashlib.sha256(png).hexdigest()
(out/"sha256.json").write_text(json.dumps(hashes,indent=2)+"\n")
cards = "".join(f'<figure><img id="{html.escape(n[:-4])}" src="{html.escape(n)}" alt="{html.escape(n)}" width="128" height="128"><figcaption>{html.escape(n)}</figcaption></figure>' for n in names)
(out/"index.html").write_text('<!doctype html><meta charset="utf-8"><title>ReDown Narrow QA 001</title><style>body{font-family:system-ui}main{display:flex;flex-wrap:wrap}figure{width:220px;margin:12px}</style><h1>Narrow QA 001 — synthetic images</h1><main>'+cards+'</main>',encoding="utf-8")
print(f"Generated {len(names)} PNGs and SHA-256 manifest at {out}")
