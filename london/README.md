# West London in Three.js

[Explore the 8 × 8 km model](https://canopy-world.github.io/canopy-geometry-demo/london/) or [start at Royal Albert Hall](https://canopy-world.github.io/canopy-geometry-demo/london/?place=royal_albert_hall).

The model covers 64 one-kilometre cells of the Imperial Corridor. Search for a landmark, click an area label or choose a grid cell. Drag to orbit, right-drag to pan, and scroll to zoom. The layers button controls buildings, landmarks, street furniture, labels and shadows. **Open code** and **Tile code** open the existing scene editor. Changes made there are local to the browser until you save and publish a replacement module.

## Editing the scene

All geometry sources are readable JavaScript. Cells use east and north indices from 0 to 7, increasing from southwest to northeast. World axes are east, north and up in metres. The centre of cell `x_y` is `(1000*x - 3500, 1000*y - 3500)`. The combined view uses level ground. Individual detailed landmark and building modules retain the recorded vertical offsets.

| Files | Purpose |
| --- | --- |
| `atlas/*.js` | Sixteen overview modules each cover four cells. Each combines land polygons with building outlines, courtyard rings and height tiers. |
| `realm/x_y.js` | Detailed land cover, water, road, rail and path outlines. Layer offsets provide visual separation. |
| `details/x_y.js` | Tree, boundary and street furniture families with local dimensions, rotations and placements. |
| `../scenes/b_x_y/scene.js` | Detailed ordinary buildings with footprints, roof, bay and storey parameters. |
| `../scenes/<landmark>/scene.js` | Individual landmark assemblies. Royal Albert Hall is in `../scene.js`. |
| `../finishes.js` | Local drawing rules for ordinary building facades and roofs. |
| `viewer.js` | Browser runtime built with the Three.js geometry compiler. |

The viewer loads overview modules first and substitutes detailed models near the camera. It releases unused detail geometry. When changing a building footprint, update the matching overview shape too. A landmark may span multiple cells and is assigned to one cell by its centre. All module imports are from this site. Only deploy trusted JavaScript.

For local inspection, run `python3 -m http.server 8080 --bind 127.0.0.1` from the repository root. Open [the local viewer](http://127.0.0.1:8080/london/). The parent directory is required because detailed assets are shared with the editor.

## Coverage and limits

The generated model includes 81,509 ordinary building groups with 87,857 footprint profiles, 267 landmark assemblies, 13,893 trees and 42,757 street furniture placements. The building fit omitted 269 unmatched ordinary footprint profiles. Roof details, facade patterns, plant dimensions, ornamental features and bridge levels include estimates. Overview models simplify small features. This is a static visualization with no dynamic traffic replay or surveyed terrain.

Geometry and mapping credits include CANOPY, Overture Maps and [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL. The viewer generates geometry in the browser without source meshes or original texture images.
