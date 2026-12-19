"""Replay the three controlled lab origins from a source checkout, on loopback only."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import time

images = Path(__file__).resolve().parents[4] / "tests/fixtures/images"


class Fixture(BaseHTTPRequestHandler):
    def do_GET(self):
        port = self.server.server_port
        name = self.path.split("?")[0]
        if name == "/":
            if port == 18423:
                page = "".join(f'<img width=300 height=220 src="http://images.test:18423/{v}">'
                               for v in ("deny.png", "redirect", "picture.jpg"))
            else:
                page = f"""<body style='background:#ddd;padding:100px'><img width=300 height=250 src=http://images.test:{port}/picture.png>
   <img width=300 height=250 src=http://images.test:{port}/redirect>
   <video width=300 height=250 src=http://images.test:{port}/loading.mp4 controls></video><br>
   <img width=300 height=250 src=http://images.test:{port}/slow>
   <img width=300 height=250 src=http://images.test:{port}/body>
   <img width=300 height=250 src=http://images.test:{port}/picture.jpg></body>"""
            data, mime = page.encode(), "text/html"
        elif name == "/redirect":
            self.send_response(302)
            self.send_header("Location", "/picture.webp")
            self.end_headers()
            return
        elif name == "/deny.png" and port == 18423 and not self.headers.get("Referer"):
            self.send_response(403)
            self.end_headers()
            return
        else:
            file = name[1:] if name in ("/picture.png", "/picture.jpg", "/picture.webp", "/loading.mp4") else "picture.png"
            data = (images / file).read_bytes()
            mime = "video/mp4" if file.endswith("mp4") else "image/" + file.split(".")[-1].replace("jpg", "jpeg")
        delay = port == 18422 and not self.headers.get("Referer")
        if name == "/slow" and delay:
            time.sleep(32)
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        if name == "/body" and delay:
            time.sleep(32)
        self.wfile.write(data)


if __name__ == "__main__":
    assert (images / "picture.png").is_file(), "Run in a source checkout"
    servers = [ThreadingHTTPServer(("127.0.0.1", p), Fixture) for p in (18421, 18422, 18423)]
    for server in servers[:-1]:
        Thread(target=server.serve_forever, daemon=True).start()
    servers[-1].serve_forever()
