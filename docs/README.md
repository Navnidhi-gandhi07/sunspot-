# SunSpot — Thapar Institute, Patiala | geospatial data package

Collected 19 December 2026. All sources are freely available open data; no paid service or personal account was used.

## Start here

- `campus_boundary.geojson`: OpenStreetMap mapped university boundary, way 395256540, not a legal/cadastral boundary.
- `buildings.geojson` / `buildings.csv`: OpenStreetMap building footprints and mapped floor counts, with height estimates and missing values. Includes nearby surroundings.
- `building_parts.geojson` / CSV: separately mapped building parts; do not count independently as full buildings.
- `pathways.geojson` / CSV: all mapped highway ways, including pedestrian paths and service roads. Filter by `walkway_type`, `access`, and `foot`; verify on-site access.
- `outdoor_spaces.geojson` / CSV: outdoor polygons and mapped features; `outdoor_candidate` identifies likely lawn/park/bench-type candidates, not guaranteed public seating.
- `overture_buildings.geojson` / CSV: independent alternative footprint inventory, with provenance and overlap against OSM. Do not simply append this layer to OSM because many footprints describe the same buildings.
- `height_survey.csv`: survey template for OSM buildings without source heights/floors.
- `coverage.json`: machine-readable observed record counts.
- `campus_coverage.png`: visual footprint coverage comparison.

## Scope and coordinate system

GeoJSON uses WGS84 decimal longitude, latitude (EPSG:4326). CSV includes the exact geometry as WKT and a representative point within each polygon / on each line, not necessarily the centroid. For physical shadows, reproject to UTM zone 43N (EPSG:32643) so distances are in metres. The acquisition bbox was west 76.3575, south 30.3495, east 76.3750, north 30.3595. Features marked `inside` are fully covered by the campus polygon, `intersects` cross its boundary, and `surroundings` are outside. Lines/polygons were preserved without clipping. A feature outside this bbox may still cast a shadow near an edge; expand the extent when modelling long shadows.

## Height properties

`height_raw` is the unmodified source height attribute. `height_m` is either a positive source-reported height (not field-verified), an estimated floor-count height, or null. We use 3.2 m/floor, with a sensitivity range of 3.0–3.5 m/floor, for prototyping. These are assumptions, not systematic confidence bounds and exclude roofs. No default height was invented. Height 0 is invalid for ordinary above-ground buildings and is not used; A Block has this OSM tag but has 8 floors. `height_status` distinguishes source-reported, estimated, and missing. Do not confuse estimates with measured heights.

## Attribution and license

- OpenStreetMap, © OpenStreetMap contributors, ODbL 1.0: https://www.openstreetmap.org/copyright
- Actual OSM bounding-box endpoint: https://api.openstreetmap.org/api/0.6/map.json?bbox=76.3575,30.3495,76.375,30.3595
- Boundary source: https://www.openstreetmap.org/way/395256540
- Overture Maps Foundation, release 2026-12-16.0, building theme: https://docs.overturemaps.org/guides/buildings/ ; https://docs.overturemaps.org/getting-data/overturemaps-py/
- Overture feature-level sources (including Google Open Buildings, Microsoft ML Buildings, OpenStreetMap) and licenses are retained as `sources`. ODbL license information is retained for all source records. Display attribution on the app and keep redistribution consistent with the applicable ODbL terms.
- The CSV and GeoJSON outputs are not proprietary basemap imagery. Their source geometry is open map data; derived heights are labelled and retain source attribution.

For additional estimated heights, see the Google Open Buildings 2.5D Temporal source described in section 7 of the completeness report. Its matching 2023 tile was identified but not successfully sampled; no raster values are included.
