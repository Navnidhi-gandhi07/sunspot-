# SunSpot: Thapar Campus Data Completeness Report
**Acquisition date: 19 December 2026 | Patiala, Punjab, India**

## 1. Observed data coverage
| Layer | Campus (inside/intersects) | Surroundings | Total records |
| --- | ---: | ---: | ---: |
| OSM building footprints | 158 | 11 | 169 |
| OSM building parts (separate) | 3 | 0 | 3 |
| OSM roads and pathways | 177 | 144 | 321 |
| OSM outdoor spaces/features | 44 | 0 | 44 |
| Overture building footprints | 340 | 837 | 1,177 |

Counts represent mapped features, not a census or proven physical completeness. 158 OSM footprints are fully inside the mapped boundary. Overture includes 335 inside and 5 intersecting. Its broader footprint inventory is a separate alternative layer, not extra confirmed buildings and not a merged dataset. At IoU >=0.60, 158 of the 340 Overture features overlap an OSM building strongly; 182 do not, and may reflect extra structures, segmentation differences or mapping errors. Overture source records for campus features: 158 OpenStreetMap, 119 Google Open Buildings, 63 Microsoft ML Buildings.

## 2. Height coverage
| Source | Direct positive height values (not independently measured) | Heights estimated from floor counts | Missing |
| --- | ---: | ---: | ---: |
| OSM campus buildings (158) | 0 | 27 (17.1%) | 131 (82.9%) |
| OSM campus building parts (3) | 0 | 2 | 1 |
| Overture campus buildings (340) | 0 | 27 (7.9%) | 313 (92.1%) |

No field-measured building heights were obtained. A positive map height attribute would be source-reported rather than independently verified. Floor estimates use 3.2 metres per mapped storey, with a 3.0–3.5 m sensitivity range; actual floor heights may fall outside that range. Zero-height tag rejected for an eight-storey A Block; floor count used instead. Roof heights are not included. Unknown heights remain null, rather than being fabricated.

## 3. Outdoor and pedestrian coverage
- 177 campus-intersecting highway ways: 111 service, 60 footway, 3 path and 3 cycleway. 66 are explicitly footway/path/cycleway; cycleway access for pedestrians must be verified.
- 44 campus outdoor features: 21 grass land-use polygons, 16 sports pitches, 4 parks, 1 track, 1 water feature and 1 swimming pool. The 21 grass and 4 park records are potential SunSpot candidate areas, not verified benches or unrestricted seating.
- No mapped benches or individual trees were returned in this extract. This is a mapping gap, NOT proof they are absent at Thapar. Vegetation shade is not represented.
- Path connectivity, access restrictions, available seats, terrain, and physical building existence/height have not been verified on site.

## 4. Processing and checks
The publicly mapped university boundary is OSM way 395256540. Fetched OSM map API data for west 76.3575, south 30.3495, east 76.375, north 30.3595; the Overpass endpoint returned HTTP 502 so the OSM map endpoint was used successfully. Building relations were assembled from outer and inner member rings. Only polygon geometries were used for footprints; building parts are stored separately. Feature IDs, map tags, version, timestamp and source links are retained. Overture 2026-12-16.0 was fetched from the public S3 dataset via the Overture client. Geometry parsing reported zero errors for the included features. Campus membership was determined by polygon intersection, not feature names. Overture overlap is planar IoU in geographic coordinates over this small region, used only for an approximate comparison; not definitive identity resolution. Both CSV and GeoJSON preserve full geometries.

## 5. Recommended implementation
Use the OSM geometry and paths for a first demo. Prioritize a small cluster of 10–20 buildings surrounding the grassy spots you want to recommend. Survey missing floors or actual heights, add source and date, and mark estimates. Use real height ranges and present shadow predictions with uncertainty. Test building shadows against 30–60 timestamped field observations before claiming accuracy. Add canopy geometry and accessible seating observations in a later iteration. Overture can enhance geometry coverage after deduplication and review. For shadow calculations, use projected metre coordinates (UTM 43N), solar azimuth/elevation, and a sufficiently expanded surrounding building buffer. Do not use degree coordinates as metres.

## 6. Source attribution
OpenStreetMap contributors, ODbL 1.0 — https://www.openstreetmap.org/copyright
OSM actual campus feature — https://www.openstreetmap.org/way/395256540
OSM extraction — https://api.openstreetmap.org/api/0.6/map.json?bbox=76.3575,30.3495,76.375,30.3595
Overture Maps Foundation, release 2026-12-16.0 — https://docs.overturemaps.org/guides/buildings/
Overture source and release metadata are preserved per feature. Credit Google Open Buildings and Microsoft ML Buildings as contributing Overture sources, together with OpenStreetMap.

## 7. Additional height source investigated
Google Open Buildings 2.5D Temporal v1 provides model-estimated building heights from 2016–2023, nominal 0.5 m raster pixels with approximately 4 m effective spatial resolution. It is not measured height and would be historical relative to our 2026 footprints. The public manifest confirms a 2023 raster tile intersects the campus. The tile is about 714 MB and a selective raster read could not be completed in this environment (HTTPS certificate / remote-read issues). No Google temporal estimated height values have been incorporated. The source remains a promising follow-up before field validation, using the original notebook or a verified local COG window read.

- Dataset documentation: https://developers.google.com/earth-engine/datasets/catalog/GOOGLE_Research_open-buildings-temporal_v1
- Public tile (2023-06-30): https://storage.googleapis.com/open-buildings-temporal-data/v1/geotiffs/39104_2023_06_30/tile_LOrq65_hrXE.tif
- Official download notebook: https://github.com/google-research/google-research/blob/master/building_detection/open_buildings_temporal_download_region_geotiffs.ipynb

The Google temporal raster is not included in this data package. No height values were invented to replace it.
