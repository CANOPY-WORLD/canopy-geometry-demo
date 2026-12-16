# Greater London in Three.js

[Open CANOPY Geometry](https://canopy-world.github.io/canopy-geometry-demo/london/). The first view fits all 1,735 cells. Use [Whole London](https://canopy-world.github.io/canopy-geometry-demo/london/#whole) to return to the overview. Click the main overview or the bottom-left map to open a district. The bottom-left map covers all of Greater London. Select any 1 km square to load that area in the same 3D viewer. The marker and URL track the last selection. The orange outline follows the ground visible in the camera. Drag to pan, right-drag to orbit, and scroll or pinch to zoom. Selecting a new square preserves a wider view. Wheel zoom keeps the ground point under the cursor steady. The viewer blends into the overview by 6.5 km on desktop or 4.8 km on narrow screens. Only Whole London explicitly recentres the city during navigation.

At district scale the viewer streams intersecting cells and releases geometry outside the view. Zoom in for detailed roofs and street furniture. The tile count includes ground-only cells. At the city boundary, the camera can see beyond the available data.

Black dots on the lower-left map show landmarks. Hover or focus a dot for its name. Click a shared dot to choose a nearby landmark, filter a long list or open the grid square. The expanded map draws every landmark at its own pivot at all zoom levels. Click overlapping targets to choose from the points under the pointer, or zoom in to separate them. Escape closes the list.

Use **Expand** for the [large map](https://canopy-world.github.io/canopy-geometry-demo/london/#map), zoom controls, place shortcuts and tile search. Select a tile with the pointer or tab into the grid and use the arrow keys and Enter. Share a tile using its fragment, for example [b_-3_6](https://canopy-world.github.io/canopy-geometry-demo/london/#b_-3_6). Dark green marks the original 64 tiles, light green marks the other building tiles and grey marks ground-only tiles.

The city view and catalogue use [BoHan Ye’s London Geometry Atlas](https://srst-by722.github.io/london-geometry-atlas/), including its simplified river outlines. The viewer verifies the engine, catalogue and remote assets against the release pinned in `source.js`. Review changes to the upstream code and update the revision and SHA-256 hashes together when adopting another release. The external service requires network access. The independent West London editor remains available if the atlas is unreachable. Existing asset and place links still open the original tools.

## Rebuilding the overview

Run `python tools/build_overview.py /path/to/london-geometry-atlas` with Python 3.12 and Pillow 13 from the demo root. Use the same public revision as `london/source.js`. The script checks the catalogue and source hashes before parsing the atlas. The two WebP files rasterize land cover, roads, water and ordinary building footprints at 10 and 20 metres per pixel. Run `python tools/build_districts.py /path/to/london-geometry-atlas` with the same environment to generate the intermediate sheets in `london/districts/`. Both generators follow the atlas assembler and subtract the lowest base within each building group from every top before applying height thresholds and drawing shadows. Each sheet spans 4 km and uses 2.5 metres per pixel. The viewer fetches visible sheets and fades back to the city texture as it zooms out. The skyline uses approximate axis-aligned envelopes for building parts with a top at least 30 metres above the lowest base of the building group. Envelopes over 9,000 square metres are omitted to avoid covering irregular footprints. These envelopes are for navigation only. Detailed landmarks and street objects load at district scale.

Source credits include BoHan Ye’s London Geometry Atlas, Overture Maps 2026-10-21.0, Microsoft ML Buildings and [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL 1.0, Environment Agency LiDAR © 2017, 2018, 2020 and ONS and OS data under OGL v3.0. Heights include estimates.

## West London editor

[Explore the 8 × 8 km model](https://canopy-world.github.io/canopy-geometry-demo/london/west.html) or [start at Royal Albert Hall](https://canopy-world.github.io/canopy-geometry-demo/london/?place=royal_albert_hall).

The model covers 64 one-kilometre cells of the Imperial Corridor. Search for a landmark, click an area label or choose a grid cell. Drag to orbit, right-drag to pan, and scroll to zoom. The layers button controls buildings, landmarks, street furniture, labels and shadows. **Open code** and **Tile code** open the existing scene editor. Changes made there are local to the browser until you save and publish a replacement module.

## Inspect a facade

Open [building 6 in tile 5,3](https://canopy-world.github.io/canopy-geometry-demo/london/?place=5_3&building=6) and use **Layers → 3D details** to compare the two views. **Open code** isolates the building in the editor. Try [building 1184 in tile 5,4](https://canopy-world.github.io/canopy-geometry-demo/?asset=b_5_4#building_1184) to inspect the fitted slope and eaves. In the editor, keep **Isolate** selected and toggle **3D details**. Use **Edit code** to change house parameters.

The street view adds detail when the vertical view spans at most 115 metres. Each visible cell upgrades up to 16 nearby building groups, or eight on smaller screens and devices with limited memory. The browser replaces the corresponding wall and roof surfaces and frees the extra geometry on zoom-out. The same scene modules drive both views. No separate window or roof files are downloaded.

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

For local inspection, run `python3 -m http.server 8080 --bind 127.0.0.1` from the repository root. Open [the local viewer](http://127.0.0.1:8080/london/west.html). The parent directory is required because detailed assets are shared with the editor.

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
| `frameDepth` | Optional inset in metres for complete sash windows. Default 0.14, range 0 to 0.5. Zero restores the surface pattern. |
| `fascia`, `gutter` | Optional roof edge thickness and channel width in metres. Defaults 0.14 and 0.10, maxima 0.5 and 0.25. Zero fascia disables both. Zero gutter keeps the fascia alone. |
| `chimneys`, `plant` | Lists of [east, north, yaw in radians, length, width, height, base offset from the local roof datum]. |

## Coverage and limits

The model contains 81,761 ordinary building groups with 88,126 footprint profiles, 267 landmark assemblies, 13,893 trees and 42,757 street furniture placements. All 269 previously omitted profiles are present. The existing building and part IDs are unchanged.

* Of the 269 additions, 29 have matching original facade and roof geometry. These carry `recovery: "original-fit"`. The remaining 240 use recorded plans and heights with estimated details. Entire plans are retained where buildings cross the boundary. A few peripheral profiles lie outside the square.
* Across the full model, 87,791 profiles have source geometry matches. The other 335 use the `footprint` recovery label. The detailed modules include 17,883 eaves extensions, 43,603 chimneys and 2,740 rooftop equipment boxes.
* At close range, London stock brick, red brick and stucco use the existing procedural pattern to locate complete sash openings. Reveals, projecting sills, cross rails, eaves boards and gutters use estimated dimensions. These dimensions are editable. Signs, blinds and other window types retain their surface patterns. Chimney sides stop at the fitted roof planes.
* A separate close-up compilation of every profile generated 2,971,331 openings on 79,129 profiles. These are procedural counts. Neighbours can obscure party walls, and the map only builds nearby geometry. The source does not provide an observed inventory of individual windows.
* Overlapping outlines can give ambiguous material assignments. The overview simplifies rooflines and leaves out fixtures. The combined map levels the ground and does not replay traffic.

Geometry and mapping credits include CANOPY, Overture Maps and [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under ODbL. The viewer generates geometry in the browser without source meshes or original texture images.

## Compressed outer buildings and district landmarks

BoHan Ye's [landmark collection](https://github.com/CANOPY-WORLD/canopy-geometry-demo/pull/8) at `530b6510baa98c4cf029f40e262bb4db170ff7ac` covers 473 landmarks, including 13 reused Atlas models. The 460 local scenes include a Tower Bridge upgrade. The viewer retains the separate West London collection. Check the conditions in `landmarks.json` before interpreting any geometry as measured. Details, roofs and finishes may be illustrative.

The [editable outer building sources](https://github.com/SRST-by722/canopy-geometry-demo/tree/3a6f3db628bd8bfbd10663e175cc43186e2119d1/london/buildings) come from [PR 9](https://github.com/CANOPY-WORLD/canopy-geometry-demo/pull/9). Pages serves only gzip files for these 1,619 cells. Each file is a lossless encoding of the original UTF-8 module. To extract one editable copy outside the published tree, run `gzip -dc london/buildings/b_14_4/scene.js.gz > /tmp/b_14_4.js` from the repository root.

Use Python 3.12 and Node 24. Verify an existing checkout without downloading sources:

```sh
python3 tools/pack_buildings.py --check
node --test tests/*.mjs
python3 -B -m unittest discover -s tests
```

To regenerate from the pinned source revision in a clean checkout, fetch the PR objects and run the packer. Keep uncompressed scenes off the Pages branch.

```sh
git fetch origin refs/pull/9/head
python3 tools/pack_buildings.py
```

For a new release review the source changes, update the pinned commit, index and browser index checksum together, then regenerate before publishing. Update module cache keys when changing the loader. Verify all decoded sizes and hashes and check the full published tree stays below 1 GB. Gzip output can vary between zlib versions.

The overview starts without waiting for the verified landmark catalogue. The map and search share that catalogue. The building index and detailed scene modules load only at district scale. District workers match building IDs to the pinned Atlas tile hash, decompress each requested tile and verify the original byte count and SHA-256 before module import. Servers may also return decoded bytes. Missing browser decompression support, corrupt files or failed assembly fall back to the Atlas building tile. Failure of both sources is visible in the viewer. The viewer still requires network access to the pinned Atlas for the engine and ground layers.

## Greater London terrain

Open [Hampstead](https://canopy-world.github.io/canopy-geometry-demo/london/#b_5_9) or [Kensington](https://canopy-world.github.io/canopy-geometry-demo/london/#b_5_3) to compare **Flat**, **True 1×** and **Relief 3×**. The latter exaggerates vertical displacement for inspection. The cursor readout and the centre transect always report unexaggerated ground heights in metres above Ordnance Datum Newlyn. The profile rescales vertically to fit the current view. The optional colour overlay highlights the Thames valley. The standalone West London editor retains its original coordinate frame.

The source is the [2022 Environment Agency LiDAR Composite DTM at 1 m](https://www.data.gov.uk/dataset/01b3ee39-da3f-47b6-83da-dc98e73a461f/lidar-composite-dtm-2022-1m). © Environment Agency copyright and/or database right 2022. All rights reserved. Licensed under the [Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/). Contains OS data. The [OSTN15 grid](https://cdn.proj.org/uk_os_OSTN15_NTv2_OSGBtoETRS.tif) is supplied by Ordnance Survey through PROJ. [Source receipts](terrain/sources.json) identify the 93 archives by URL, SHA-256, raster and British National Grid coordinates.

The field uses five-metre block means sampled bilinearly onto a 10 m lattice. The local origin is 51.506427° N, 0.200473° W. The inherited approximation uses 111320 metres per degree of latitude and the origin cosine for longitude. PROJ converts WGS84 to EPSG:27700 with OSTN15. Only the 1,735 Atlas cells are valid. A narrow skirt outside the coverage supports rendering. No interior samples were filled. Anomalous pits in the source remain visible. The 2 cm encoding increment describes quantisation only.

The viewer checks the index and decompressed grids against SHA-256. Whole London starts from a 50 m field and samples it at 50 or 100 m. Districts fetch overlapping 5 km pages on demand. The viewer falls back to flat ground if the overview fails and offers Retry for failed pages. The original building group order and visibility claims are preserved. Ordinary roofs move with a common group datum and wall bottoms extend down slopes. Detailed landmarks translate at their pivots. Mapped streets and water follow the ground mesh. Foundations, bridge clearances, water levels and alignment require separate checks before simulation.

Run `python3 tools/pack_terrain.py /path/to/reviewed-field` with NumPy to package the reviewed heights.gz and coverage.json. The field has 4,601 rows by 6,001 columns, north to south from local (-22000, 21000), little-endian signed 16-bit samples at 50 units per metre. The packer prints the index hash for relief.js. Run `node --test tests/*.mjs` to check the complete field digest, shared samples, overview, district centre heights, deferred loading and retry behaviour. Keep raw source archives outside Pages.

## Neighbourhood layers

Rotate the view to see the projected north arrow. Select **N** to reset. At spans of 3 km or less, **Street names** shows a collision-filtered selection of named roads. **Building types** projects tagged footprints onto ordinary 3D buildings. The original geometry and authored landmark materials stay intact.

Red indicates an explicit listed grade, green flats, blue offices and amber houses. Listing takes precedence over use. Untagged areas retain their finishes. The overlay uses closed ways and omits relation-only outlines. Differences between survey dates, coordinate transforms and outlines can cause partial colouring. This map cannot establish legal listing status, occupancy or the number of dwellings.

The downloadable [index](context/index.json) lists SHA-256 hashes for uncompressed 2 km pages. Each gzip JSON page holds street anchors (class rank, east, north, name) and building outlines (class index, then alternating east and north offsets in decimetres from the southwest corner). These derived databases are © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Geofabrik extracts dated 15 December 2026 are listed below.

- [greater-london.osm.pbf](https://download.geofabrik.de/europe/united-kingdom/england/greater-london/greater-london-261215.osm.pbf) SHA-256 `9a562064b37863421b0d4faa1f4081d4595052d57c023fa90fa23810cf1879d4`

Rebuild from the repository root with Python 3.12, osmium 4.4.0 and pyproj 3.8.0. Store the named inputs outside the site and supply their absolute paths. For Avon, provide the directory containing the PROJ OSTN15 grid. London uses its local atlas projection and ignores the grid argument. Review removed pages separately after a refresh.

```sh
python tools/pack_context.py london /path/to/grids /path/to/greater-london.osm.pbf
node --test tests/context.test.mjs
```

## Design proposals

Select **Design** on a neighbourhood, then **Zoom in**. The garden tools work after the local tile is ready and the camera span is at most 600 m. Click open ground to add a tree, a square of four or sixteen trees at 6 m spacing, a planting bed, a path segment or a bench. The placement check skips centres underneath loaded ordinary buildings. It does not test full footprints, underground services, site boundaries, water, road use, detailed landmarks or planting suitability.

**Hide existing tree** masks a matched trunk and its three crown instances. This applies to street trees in the detailed 3D layer. Source records, evidence and distant baked maps are unchanged. **View original** temporarily hides proposals and restores source trees. **Clear proposal** restores the original model and can be undone within this session.

**Example room** opens a separate 12 × 8 m demonstration. In plan or 3D, add 3 m partitions, desks, chairs, shelves and sofas on a 10 cm grid. The room checks rectangular bounds and overlaps. It does not represent a surveyed floor. Use **Move** and select an item, then click a destination or rotate by 90 degrees. **Remove** deletes a proposal item. **Undo** and **Redo** operate separately in each editor.

The browser saves the last proposal on this device for each site and space. **Export** downloads a JSON design record. The garden uses the site's local east and north in metres. The room origin is the floor centre. Rotations are quarter turns counterclockwise. The `exclude` entries identify existing tree centres to hide. Both layers are visual studies. They never write to the source database or trigger a solver.
