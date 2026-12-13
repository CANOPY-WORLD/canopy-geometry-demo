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

## Editing a building

Start with the [recovered pitched roof in tile 3,5](https://canopy-world.github.io/canopy-geometry-demo/?asset=b_3_5#building_1444), the [shopfront in tile 0,0](https://canopy-world.github.io/canopy-geometry-demo/?asset=b_0_0#building_13) or a [boundary footprint](https://canopy-world.github.io/canopy-geometry-demo/?asset=b_0_0#building_1281). Each link selects one building. Choose **Edit code**, change a parameter and click **Compile**. Clear **Isolate** to see the neighbours. Use **Download code** to save the edited tile.

Each building group contains one or more `house(id, rings, parameters)` calls. Coordinates in rings and fixture centres are relative to the cell centre. The first ring outlines the building and any further rings describe courtyards.

| Parameters | Meaning |
| --- | --- |
| `base`, `top`, `rise`, `angle`, `overhang` | Base and ridge elevations, roof rise, ridge direction in radians and horizontal eaves extension in metres. |
| `floorGrade`, `roofGrade` | Optional [east, north, east slope, north slope] relative to the cell centre. Slopes are in metres per metre. |
| `finish`, `cover`, `tint` | Procedural wall and roof material keys and a linear wall colour multiplier. |
| `bay`, `storey`, `sill`, `bays` | Bay width, storey spacing and vertical pattern offset in metres. Optional bay counts override the width rule in ring order. |
| `shop`, `shopHeight`, `shopBays` | A separate street-level material, height and bay counts per edge. A count of -1 leaves the edge without a shop. |
| `chimneys`, `plant` | Lists of [east, north, yaw in radians, length, width, height, base offset from the local roof datum]. |

## Coverage and limits

The model contains 81,761 ordinary building groups with 88,126 footprint profiles, 267 landmark assemblies, 13,893 trees and 42,757 street furniture placements. All 269 previously omitted profiles are present. The existing building and part IDs are unchanged.

* Of the 269 additions, 29 have matching original facade and roof geometry. These carry `recovery: "original-fit"`. The remaining 240 use recorded plans and heights with estimated details. Entire plans are retained where buildings cross the boundary. A few peripheral profiles lie outside the square.
* Across the full model, 87,791 profiles have source geometry matches. The other 335 use the `footprint` recovery label. The detailed modules include 17,883 eaves extensions, 43,603 chimneys and 2,740 rooftop equipment boxes.
* The browser draws wall and roof patterns procedurally. Windows, blinds and signs are surface patterns. Overlapping outlines can give ambiguous material assignments. The overview simplifies rooflines and leaves out fixtures. The combined map levels the ground and does not replay traffic.

Geometry and mapping credits include CANOPY, Overture Maps and [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL. The viewer generates geometry in the browser without source meshes or original texture images.
