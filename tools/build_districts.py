"""Render 4 km intermediate map sheets from the pinned London atlas."""
import hashlib
import json
import re
import sys
from collections import defaultdict
from pathlib import Path

from PIL import Image, ImageDraw

root = Path(sys.argv[1])
output = Path(__file__).resolve().parents[1] / 'london' / 'districts'
output.mkdir(exist_ok=True)
decoder = json.JSONDecoder()


def read(path, sha):
    data = (root / path).read_bytes()
    if hashlib.sha256(data).hexdigest() != sha:
        raise ValueError(path)
    return data.decode()


catalog = json.loads(read('status.json', 'ae6409c815c3ea3f6fbac184045c541a9618134b4e4686e6682730a50d17c96e'))
colors = dict(park='#aac79a', grass='#bdd5a7', wood='#82ac88', river='#639bad',
              pond='#78a7b4', road='#939693', arterial='#faf0cf', pitch='#9cbd87',
              cemetery='#a2be94', scrub='#9abb89', ballast='#948678', railway='#afa49a',
              lane='#aaa9a1', pavement='#d3cfc4', plaza='#c5beb2', track='#b19d89',
              rail='#8d8076', sand='#e4cead', overpass='#efe2c4', deck='#b1aaa1')
sheets = defaultdict(list)
for c in catalog['cells']:
    sheets[c['x']//4,c['y']//4].append(c)


def paint(ring, holes, color):
    if not holes:
        draw.polygon(ring,color)
        return
    xs, ys = zip(*ring)
    box = (int(min(xs)),int(min(ys)),int(max(xs))+1,int(max(ys))+1)
    mask = Image.new('1',(box[2]-box[0],box[3]-box[1]))
    brush = ImageDraw.Draw(mask)
    for i, polygon in enumerate([ring]+holes):
        brush.polygon([(a-box[0],b-box[1]) for a,b in polygon],int(i==0))
    base.paste(color,box,mask)


for (sx,sy), cells in sorted(sheets.items()):
    # Render at 1 m, then filter to 2.5 m per pixel for antialiased streets.
    west, north = (sx-1)*4000, sy*4000
    base = Image.new('RGBA',(4000,4000))
    draw = ImageDraw.Draw(base)
    for c in cells:
        x, y = (c['x']%4)*1000, (3-c['y']%4)*1000
        draw.rectangle((x,y,x+999,y+999),'#e6e2d5')
    for c in cells:
        source = read(c['realm'],c['realmSha'])
        for match in re.finditer(r'extrude\("([a-z_]+)\d+",',source):
            kind = match[1].rstrip('_')
            if kind not in colors:
                continue
            ring, end = decoder.raw_decode(source,match.end())
            holes, _ = decoder.raw_decode(source,source.index(',',end+1)+1)
            def pixels(points):
                return [(a-west,north-b) for a,b in points]
            paint(pixels(ring),[pixels(h) for h in holes],colors[kind])
    for c in cells:
        if c['status']=='empty':
            continue
        source = read(c['file'],c['sha'])
        x, y = (c['x']%4+.5)*1000,(3.5-c['y']%4)*1000
        for match in re.finditer(r'house\("[^"]+",',source):
            rings, end = decoder.raw_decode(source,match.end())
            props, _ = decoder.raw_decode(source,end+1)
            polygons = [[(x+a,y-b) for a,b in ring] for ring in rings]
            h = props['top']
            offset = min(6,h*.3)
            draw.polygon([(a+offset,b-offset) for a,b in polygons[0]],'#897e70')
            paint(polygons[0],polygons[1:],'#a3917c' if h>=20 else '#baab99')
    base.resize((1600,1600),Image.Resampling.LANCZOS).save(output/f'{sx}_{sy}.webp',quality=87)
print(len(sheets),'sheets')
