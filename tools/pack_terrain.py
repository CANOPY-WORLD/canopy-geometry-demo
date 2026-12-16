"""Package the reviewed 10 m north-up London field as a 50 m overview and 5 km pages."""
import argparse
import gzip
import hashlib
import json
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1] / 'london' / 'terrain'
FIELD_SHA = '041f3eb21af255e352b4fe7a05eaae9a17ccfcbf2eeadea8a03cb735ab1c793d'


def pack(source):
    raw = gzip.decompress((source / 'heights.gz').read_bytes())
    manifest = json.loads((source / 'coverage.json').read_text())
    assert hashlib.sha256(raw).hexdigest() == manifest['sha256'] == FIELD_SHA
    assert len(manifest['tiles']) == 1735 and not manifest['partial'] and not manifest['filled']
    grid = np.frombuffer(raw, dtype='<i2').reshape(4601, 6001)
    pages = {}
    ROOT.mkdir(exist_ok=True)

    def write(name, values):
        data = values.tobytes()
        pages[name] = dict(width=values.shape[1], height=values.shape[0],
                           sha=hashlib.sha256(data).hexdigest())
        (ROOT / (name + '.gz')).write_bytes(gzip.compress(data, compresslevel=6, mtime=0))

    write('overview', grid[::5, ::5])
    for y in range(0, 4600, 500):
        for x in range(0, 6000, 500):
            # Shared vertices and one extra sample for bilinear edges.
            block = grid[y:y+502, x:x+502]
            if block.any():
                write(f'{x//500}_{y//500}', block)
    manifest['pages'] = pages
    data = (json.dumps(manifest, separators=(',', ':')) + '\n').encode()
    (ROOT / 'index.json').write_bytes(data)
    print(hashlib.sha256(data).hexdigest(), len(pages), 'pages')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    pack(parser.parse_args().source)
