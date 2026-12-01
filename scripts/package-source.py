from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent.parent
paths = [root / 'package.json', root / 'package-lock.json', root / 'README.md', root / 'PROGRESS.md', root / 'LICENSE']
for folder in ['dist', 'scripts', 'tests']:
    paths.extend((root / folder).rglob('*'))
with ZipFile(root / 'dist/source.zip', 'w', ZIP_DEFLATED, compresslevel=6) as z:
    for path in sorted(set(paths)):
        if path.is_file() and path.name not in ['source.zip', 'qa-mobile.html'] and '__pycache__' not in path.parts:
            z.write(path, path.relative_to(root))
print('Source archive ready')
