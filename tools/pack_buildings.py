"""Build or verify one gzip member per reviewed London building tile."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path
import re
import subprocess
import tarfile

ROOT = Path(__file__).resolve().parents[1]
LONDON = ROOT / 'london'
SOURCE = '7b867f2ee14a27c31c8076eaa79c4cf49b535831'


def check(data, row, tile):
    if len(data) != row['bytes'] or hashlib.sha256(data).hexdigest() != row['sha']:
        raise ValueError(f'Unexpected source content for {tile}')


def pack(index):
    # Stream the pinned objects without checking uncompressed scenes into Pages.
    command = ['git', 'archive', SOURCE, 'london/buildings']
    seen = set()
    with subprocess.Popen(command, cwd=ROOT, stdout=subprocess.PIPE) as proc:
        with tarfile.open(fileobj=proc.stdout, mode='r|') as archive:
            for member in archive:
                if member.isdir():
                    continue
                match = re.fullmatch(r'london/buildings/(b_-?\d+_-?\d+)/scene.js', member.name)
                if not match or not member.isfile():
                    raise ValueError(member.name)
                tile = match[1]
                data = archive.extractfile(member).read()
                check(data, index[tile], tile)
                target = ROOT / (member.name + '.gz')
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(gzip.compress(data, compresslevel=6, mtime=0))
                seen.add(tile)
        proc.stdout.close()
        if proc.wait() or seen != index.keys():
            raise ValueError('Incomplete tile archive')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    raw = (LONDON / 'buildings.json').read_bytes()
    loader = (LONDON / 'buildings.js').read_text()
    if hashlib.sha256(raw).hexdigest() not in loader or f'bytes:{len(raw)}' not in loader:
        raise ValueError('Building index differs from the browser pin')
    index = json.loads(raw)
    if not args.check:
        pack(index)
    folder = LONDON / 'buildings'
    files = {p.relative_to(folder).as_posix() for p in folder.rglob('*') if p.is_file()}
    if files != {f'{tile}/scene.js.gz' for tile in index}:
        raise ValueError('Extra or missing building files in Pages tree')
    total = 0
    for tile, row in index.items():
        data = (folder / tile / 'scene.js.gz').read_bytes()
        check(gzip.decompress(data), row, tile)
        total += len(data)
    print(len(index), 'tiles,', total, 'gzip bytes,', sum(t['bytes'] for t in index.values()), 'original bytes')


if __name__ == '__main__':
    main()
