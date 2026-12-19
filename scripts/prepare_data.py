"""Build local metre-coordinate data from open geodata and user annotation."""
import json, math
from pathlib import Path
from pyproj import Transformer
from shapely.geometry import shape, mapping, Point
from shapely.ops import transform, nearest_points
from shapely import make_valid
from shapely.strtree import STRtree
ROOT=Path(__file__).resolve().parents[1]
R=ROOT/'data/raw'; O=ROOT/'data/processed'; O.mkdir(exist_ok=True)
origin=(630500,3358300)
T=Transformer.from_crs(4326,32643,always_xy=True)
back=Transformer.from_crs(32643,4326,always_xy=True)
def project(x,y,z=None):
 a,b=T.transform(x,y);return a-origin[0],b-origin[1]
def local(f):return make_valid(transform(project,shape(f['geometry'])))
def read(n):return json.loads((R/(n+'.geojson')).read_text())['features']
def geom(g):return mapping(g)
campus=local(read('campus_boundary')[0])
osm=read('buildings'); osmb={f['id']:f['properties'] for f in osm}
bld=[]
for f in read('overture_buildings'):
 g=local(f); p=f['properties']
 if p.get('is_underground') or not campus.buffer(150).intersects(g):continue
 if g.geom_type not in ('Polygon','MultiPolygon'):continue
 match=osmb.get(p.get('nearest_osm_overlap_id')) if p.get('strong_osm_overlap') else None
 kind=match.get('category') if match else p.get('category') or 'unknown'
 h=p.get('height_m')
 if h is None and match:h=match.get('height_m')
 if h is not None:
  status='floor_estimate';lo=h*3/3.2;hi=h*3.5/3.2
 else:
  # Geometry-only default scenarios, never claim as observations.
  defaults={'dormitory':(12.8,6.4,25.6),'apartments':(12.8,6.4,25.6),'university':(9.6,3.2,19.2),'commercial':(6.4,3.2,12.8),'service':(3.2,2.5,6.4)}
  h,lo,hi=defaults.get(kind,(6.4,3.2,12.8));status='assumed'
 bld.append({'id':f['id'],'name':p.get('name') or (match or {}).get('name'),'type':kind,'geometry':geom(g),'height':h,'low':lo,'high':hi,'height_source':status,'inside':campus.intersects(g)})
# Never merge duplicate OSM + Overture footprints. Separate OSM retained for audit.
paths=[]
for f in read('pathways'):
 p=f['properties'];g=local(f)
 if not campus.buffer(30).intersects(g) or g.geom_type!='LineString':continue
 if p.get('foot')=='no' or p.get('access') in ['private','no']:continue
 if p['category'] not in ('footway','path','cycleway','pedestrian','steps','service','residential','living_street','unclassified'):continue
 paths.append({'id':f['id'],'kind':p['category'],'geometry':geom(g),'access':p.get('access'),'foot':p.get('foot')})
outdoors=[]
for f in read('outdoor_spaces'):
 g=local(f);p=f['properties']
 outdoors.append({'id':f['id'],'name':p.get('name'),'kind':p['category'],'geometry':geom(g),'candidate':p.get('outdoor_candidate')})
# Manual point digitization from 985×512 annotated screenshot, approximate georeference:
# top-left mapped campus boundary vertex (UTM 630566, 3359121) at (85,71);
# bottom-left (630653,3358395) at (132,450) -> 0.522 px/m.
# Coordinates intentionally approximate; user confirmed mapped paths largely correct.
marks=[
 ('COS Complex seating',285,219),('E Hostel outdoor area',511,168),('G Hostel seating',484,205),
 ('Central academic complex',650,190),('Academic courtyard',700,174),
 ('Upper semicircular lawn',676,113),('TSLAS north seating',730,68),
 ('Directorate east seating',780,289),('H Hostel seating',409,314),
 ('D Hostel south seating',172,433),('C Hostel south seating',209,423),
 ('O Hostel south seating',286,412),('B Hostel south seating',321,412),
 ('South residences west',392,401),('South residences central',457,393),
 ('South residences east',496,388),('Q Hostel south seating',542,374)]
gs=[shape(f['geometry']) for f in bld];tree=STRtree(gs)
def occupied(p):return any(gs[int(i)].covers(p) for i in tree.query(p))
seats=[]
for i,(name,x,y) in enumerate(marks,1):
 original=Point(630566-origin[0]+(x-85)/.522,3359121-origin[1]-(y-71)/.522)
 p=original
 # Small digitization adjustment only, don't invent a site across a building.
 if occupied(p):
  for radius in (2,4,6,8,10,12):
   choices=[Point(p.x+radius*math.cos(theta),p.y+radius*math.sin(theta)) for theta in (k*math.pi/8 for k in range(16))]
   valid=[q for q in choices if campus.covers(q) and not occupied(q)]
   if valid:p=valid[0];break
 status='needs_review' if occupied(p) or not campus.covers(p) else 'annotated'
 lon,lat=back.transform(p.x+origin[0],p.y+origin[1])
 seats.append({'id':f's{i:02d}','name':name,'x':round(p.x,2),'y':round(p.y,2),'lat':lat,'lon':lon,'original_pixel':[x,y],'original_xy':[original.x,original.y],'adjustment_m':round(p.distance(original),1),'status':status,'source':'user-marked screenshot; approximate georeference','verified':False})
data={'projection':'EPSG:32643 local metres','origin':origin,'boundary':geom(campus),'bounds':campus.bounds,'buildings':bld,'paths':paths,'outdoors':outdoors,'seats':seats,'attribution':'© OpenStreetMap contributors (ODbL); Overture Maps Foundation, Google Open Buildings and Microsoft ML Buildings (ODbL). User annotations.'}
(O/'campus.json').write_text(json.dumps(data,separators=(',',':')))
(O/'seat_annotations.json').write_text(json.dumps(seats,indent=2))
print('Buildings',len(bld),'floor-estimates',sum(x['height_source']=='floor_estimate' for x in bld),'paths',len(paths),'seats',len(seats),'usable',sum(s['status']=='annotated' for s in seats))
for s in seats: print(s['id'],s['name'],s['status'],s['adjustment_m'])
