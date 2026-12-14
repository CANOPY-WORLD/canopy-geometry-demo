"""Build a low-resolution London view from a local copy of the pinned public atlas."""
import hashlib
import json
import re
import sys
from pathlib import Path

from PIL import Image, ImageDraw

root = Path(sys.argv[1])
output = Path(__file__).resolve().parents[1] / 'london'
decoder = json.JSONDecoder()


def read(path, sha):
    data = (root / path).read_bytes()
    if hashlib.sha256(data).hexdigest() != sha:
        raise ValueError(path)
    return data.decode()


catalog = json.loads(read('status.json', 'ae6409c815c3ea3f6fbac184045c541a9618134b4e4686e6682730a50d17c96e'))
# Render at 5 m per pixel and downsample to 10 m. Coordinates are east/north.
base = Image.new('RGBA', (12000, 9200))
draw = ImageDraw.Draw(base)
colors = dict(park='#aac79a', grass='#bdd5a7', wood='#82ac88', river='#639bad',
              pond='#78a7b4', road='#a19e96', arterial='#f6e7bd', pitch='#9cbd87',
              cemetery='#a2be94', scrub='#9abb89', ballast='#a29584', railway='#afa49a')
cells = catalog['cells']
for cell in cells:
    x, y = (cell['x']+18)*200, (24-cell['y'])*200
    draw.rectangle((x,y,x+199,y+199), '#e6e2d5')
for cell in cells:
    source = read(cell['realm'],cell['realmSha'])
    for match in re.finditer(r'extrude\("([a-z_]+)\d+",', source):
        kind = match[1].rstrip('_')
        if kind not in colors:
            continue
        ring, end = decoder.raw_decode(source, match.end())
        holes, _ = decoder.raw_decode(source, source.index(',',end+1)+1)
        def pixels(points):
            return [((a+22000)/5,(21000-b)/5) for a,b in points]
        if not holes:
            draw.polygon(pixels(ring),colors[kind])
        else:
            points = pixels(ring)
            x0, y0, x1, y1 = min(p[0] for p in points), min(p[1] for p in points), max(p[0] for p in points), max(p[1] for p in points)
            box = (int(x0),int(y0),int(x1)+1,int(y1)+1)
            mask = Image.new('1',(box[2]-box[0],box[3]-box[1]))
            brush = ImageDraw.Draw(mask)
            for i, polygon in enumerate([points]+[pixels(h) for h in holes]):
                brush.polygon([(a-box[0],b-box[1]) for a,b in polygon],int(i==0))
            base.paste(colors[kind],box,mask)
print('Ground ready', flush=True)
towers = []
for cell in cells:
    if cell['status']=='empty':
        continue
    source = read(cell['file'],cell['sha'])
    x, y = (cell['x']-3.5)*1000,(cell['y']-3.5)*1000
    for m in re.finditer(r'house\("[^"]+",',source):
        rings, end = decoder.raw_decode(source,m.end())
        props, _ = decoder.raw_decode(source,end+1)
        height = props['top']
        points = [(x+a,y+b) for a,b in rings[0]]
        poly = [((a+22000)/5,(21000-b)/5) for a,b in points]
        draw.polygon(poly,'#887967' if height>=20 else '#b2a495')
        if height >= 30:
            xs, ys = zip(*points)
            towers.append([round((min(xs)+max(xs))/2), round((min(ys)+max(ys))/2),
                           round(max(xs)-min(xs)),round(max(ys)-min(ys)),round(height)])
base.resize((3000,2300),Image.Resampling.BOX).save(output/'overview-small.webp',quality=86)
base.resize((6000,4600),Image.Resampling.BOX).save(output/'overview.webp',quality=86)
(output/'skyline.json').write_text(json.dumps(towers,separators=(',',':'))+'\n')
print(len(towers),'towers')
