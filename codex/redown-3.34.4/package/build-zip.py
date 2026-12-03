"""Archive a built ReDown extension with stable entry times and permissions."""
import argparse
import hashlib
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('build', type=Path)
parser.add_argument('archive', type=Path)
args = parser.parse_args()
root = args.build.resolve()
files = sorted(path for path in root.rglob('*') if path.is_file())
if not (root / 'manifest.json').is_file() or not (root / 'src/build-info.mjs').is_file():
    parser.error('build must contain an unpacked extension')
if args.archive.resolve().is_relative_to(root):
    parser.error('archive must be outside the extension build')
with ZipFile(args.archive, 'w') as archive:
    for path in files:
        relative = path.relative_to(root)
        if relative.parts[0] not in ('manifest.json', 'api-tools.json', 'src', 'extension', 'right2cloud-module'):
            parser.error(f'unexpected package entry: {relative}')
        entry = ZipInfo(relative.as_posix())
        entry.create_system = 3
        entry.external_attr = 0o100644 << 16
        archive.writestr(entry, path.read_bytes(), ZIP_DEFLATED, compresslevel=9)
with ZipFile(args.archive) as archive:
    assert all(archive.read(path.relative_to(root).as_posix()) == path.read_bytes() for path in files)
digest = hashlib.sha256(args.archive.read_bytes()).hexdigest()
args.archive.with_suffix('.zip.sha256').write_text(f'{digest}  {args.archive.name}\n', encoding='ascii')
print(f'{len(files)} entries, {args.archive.stat().st_size} bytes, SHA-256 {digest}')
