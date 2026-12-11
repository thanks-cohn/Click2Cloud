"""Serve a fixed JPEG and a Base64-retention-sized JPEG on a disposable loopback port."""
from base64 import b64decode
from hashlib import sha256
from http.server import BaseHTTPRequestHandler, HTTPServer
import json

SMALL = b64decode('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAQDAwMDAgQDAwMEBAQFBgoGBgUFBgwICQcKDgwPDg4MDQ0PERYTDxAVEQ0NExoTFRcYGRkZDxIbHRsYHRYYGRj/2wBDAQQEBAYFBgsGBgsYEA0QGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBgYGBj/wAARCAAYABgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD5F0jwz9393+ld5pHhn7v7v9K6nSPDP3f3f6V00el+X/o9svz9Gcfw+w9/8/T6x47C5NhXisU7JbLrJ9l5/lu9DDhjiWVSUYxZy0el+X/o1svz9Gcfw+w9/wDP0K9J0jwz9393+lFfm2Pz7MM2rPETm4rpFNpJdvN9319LJf0DlfEUKdBJMtR6X5f+jWy/P0Zx/D7D3/l/Lf0jwz9393+lFFfM5pmeIzPM6n1iV1CTjFdEk7aLu7Xb6+lkv4d4VxlWEI2e53mkeGfu/u/0ooor6nB0Y+zR+3ZfmFf2K1P/2Q==')
comment = bytes(20_000)
LARGE = SMALL[:2] + b"\xff\xfe" + (len(comment) + 2).to_bytes(2, "big") + comment + SMALL[2:]
FIXTURES = {"/small.jpg": SMALL, "/large.jpg": LARGE}
PAGE = b'''<!doctype html><meta charset="utf-8"><title>ReDown Local evidence fixture</title>
<style>img{width:160px;height:160px;margin:18px}body{background:#fffdf6}</style>
<h1>ReDown Local evidence fixture</h1>
<p>Use the first image for the short item and the second for the large item.</p>
<img src="/small.jpg" alt="Short JPEG fixture"><img src="/large.jpg" alt="Large JPEG fixture">'''

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/":
            content, kind = PAGE, "text/html; charset=utf-8"
        elif self.path in FIXTURES:
            content, kind = FIXTURES[self.path], "image/jpeg"
        else:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", kind)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(content)))
        self.end_headers()
        self.wfile.write(content)


if __name__ == "__main__":
    with HTTPServer(("127.0.0.1", 0), Handler) as server:
        print(json.dumps({"address": f"http://127.0.0.1:{server.server_port}/", "files": {
            path: {"bytes": len(data), "sha256": sha256(data).hexdigest()} for path, data in FIXTURES.items()
        }}, indent=2), flush=True)
        server.serve_forever()
