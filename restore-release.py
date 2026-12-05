from pathlib import Path
import base64, hashlib, shutil, zipfile

parts = sorted(Path('release-parts').glob('*.b64'))
assert len(parts) == 50, f'Expected 50 archive parts, got {len(parts)}'
archive = b''.join(base64.b64decode(p.read_bytes(), validate=True) for p in parts)
expected = 'c04ee3a0e714220bf068272873c91d5742726c47d007dc4a2d3469c7cfd810b1'
assert hashlib.sha256(archive).hexdigest() == expected, 'Release archive checksum mismatch'
Path('release.zip').write_bytes(archive)
with zipfile.ZipFile('release.zip') as z:
    z.extractall('site')
# Keep the verified original release intact. Overlay only the reviewed date-form files.
for name in ('index.html', 'app.js', 'reference-design.css'):
    target = 'birth-date-app.js' if name == 'app.js' else name
    shutil.copyfile(Path('docs') / name, Path('site/dist') / target)
shutil.copyfile('release.zip', 'site/dist/source.zip')
print('Verified and restored the complete approved release.')
