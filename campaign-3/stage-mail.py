"""Embed local assets in the Edge bundle so remote files are never required."""
import base64
import json
import sys
from pathlib import Path
from PIL import Image

def assets(folder):
    try:
        message = json.loads((folder/'message.json').read_text(encoding='utf8'))
    except (OSError, ValueError):
        message = None
    try:
        path = folder/'mascot.png'
        # Leave room for base64, HTML and headers in Resend's 40 MB limit.
        if path.stat().st_size > 28_000_000:
            raise ValueError('image too large')
        with Image.open(path, formats=['PNG']) as image:
            image.verify()
        with Image.open(path) as image:
            image.load()
        png = base64.b64encode(path.read_bytes()).decode()
    except Exception as error:
        print('Using image-free mail:', type(error).__name__, file=sys.stderr)
        png = None
    return dict(message=message, png=png)

if __name__ == '__main__':
    src = Path('license-mail.mjs').read_text()
    data = assets(Path('email-assets'))
    Path(sys.argv[1], 'license-mail.mjs').write_text(src.replace('const bundled = {};', 'const bundled = '+json.dumps(data)+';'))
