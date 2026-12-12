"""Regenerate only after reviewing the associated handbook delta."""
import json, re, sys, hashlib
from pathlib import Path

here = Path(__file__).resolve().parent
index = here / 'knowledge.json'
root = here.parents[2]
src = root / 'redown-mini/src'

def inventory():
    rows = []
    for folder, prefix in [(src, 'redown-mini/src'), (here, 'campaign13')]:
        for path in sorted(folder.glob('*')):
            if path.suffix not in {'.mjs','.json','.md','.css','.html','.py','.sh','.cmd','.txt'} or path == index:
                continue
            data = path.read_bytes()
            lines = data.decode().splitlines()
            symbols = {}
            for n, line in enumerate(lines, 1):
                for match in re.findall(r"(?:function |def |class )([\w$]+)|(?:emit|record|trace)\(['\"]([\w.-]+)|['\"]([A-Z]+_[A-Z_0-9]+)['\"]", line):
                    symbols.setdefault(''.join(match), []).append(n)
            rows.append(dict(path=prefix+'/'+path.name, sha256=hashlib.sha256(data).hexdigest(), lines=len(lines), symbols=symbols))
    return dict(schemaVersion=1, version='0.1.10', acquired='2026-12-12', files=rows)

if __name__ == '__main__':
    term = ' '.join(sys.argv[1:])
    if term == '--write':
        index.write_text(json.dumps(inventory(), indent=1)+'\n')
    elif term == '--check':
        if json.loads(index.read_text()) != inventory():
            sys.exit('Stale source or missing knowledge. Review handbook and regenerate.')
    else:
        for row in json.loads(index.read_text())['files']:
            if term.lower() in json.dumps(row).lower():
                print(row['path'], {k:v for k,v in row['symbols'].items() if term.lower() in k.lower()})
        for line in (here/'KNOWLEDGE.md').read_text().splitlines():
            if term.lower() in line.lower(): print(line)
