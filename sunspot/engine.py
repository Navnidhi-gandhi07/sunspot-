"""Deterministic geometry-based solar/shadow model in local UTM metres."""
from pathlib import Path
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from functools import lru_cache
import json, math
from astral import Observer
from astral.sun import elevation, azimuth
from shapely.geometry import shape, Point, LineString, Polygon, mapping
from shapely.affinity import translate
from shapely.ops import unary_union
from shapely.strtree import STRtree

CAMPUS=json.loads((Path(__file__).resolve().parents[1]/'data/processed/campus.json').read_text())
BOUNDARY=shape(CAMPUS['boundary'])
BUILDINGS=CAMPUS['buildings']
GEOMS=[shape(b['geometry']) for b in BUILDINGS]
TREE=STRtree(GEOMS)
MAX_HEIGHT=max(b['high'] for b in BUILDINGS)
SEATS={s['id']:s for s in CAMPUS['seats']}
TZ=ZoneInfo('Asia/Kolkata')
OBS=Observer(30.3545,76.3658)
def parse_time(date,time):
    dt=datetime.fromisoformat(f'{date}T{time}')
    if dt.tzinfo is not None or dt.second or dt.microsecond:raise ValueError('Use a local date and HH:MM')
    return dt.replace(tzinfo=TZ)
@lru_cache(maxsize=1024)
def solar(dt):
    el=elevation(OBS,dt);az=azimuth(OBS,dt)
    return el,az
def solar_dict(dt):
    el,az=solar(dt)
    return {'elevation':round(el,2),'azimuth':round(az,2),'daylight':el>0}
def state(x,y,dt):
    """Trace ray toward sun, intersect footprints, compare required height.
    min/nominal/max form sensitivity scenarios, not probabilistic confidence.
    """
    el,az=solar(dt)
    if el<=0:return 'night'
    angle=math.radians(az); slope=math.tan(math.radians(el))
    reach=min(3000,MAX_HEIGHT/max(slope,.001)+1)
    p=Point(x,y)
    ray=LineString([(x,y),(x+reach*math.sin(angle),y+reach*math.cos(angle))])
    flags=[False,False,False]
    for i in TREE.query(ray,predicate='intersects'):
        i=int(i);g=GEOMS[i]
        if g.covers(p): return 'inside_building'
        distance=p.distance(g.intersection(ray))
        need=distance*slope
        b=BUILDINGS[i]
        for j,k in enumerate(('low','height','high')):
            flags[j]|=b[k]>=need
        if flags[0]:return 'shaded'
    if not flags[2]:
        # Outside map extent, especially near sunrise/sunset; unknown occluders.
        if reach>150:return 'sunny_uncertain'
        return 'sunny'
    return 'shade_uncertain' if flags[1] else 'sunny_uncertain'
def is_sunny(status):return status in ('sunny','sunny_uncertain')
def sweep(g,dx,dy):
    if g.geom_type=='MultiPolygon':return unary_union([sweep(p,dx,dy) for p in g.geoms])
    if g.geom_type!='Polygon':return g
    parts=[g,translate(g,dx,dy)]
    for ring in [g.exterior,*g.interiors]:
        coords=list(ring.coords)
        for a,b in zip(coords,coords[1:]):
            q=Polygon([a,b,(b[0]+dx,b[1]+dy),(a[0]+dx,a[1]+dy)])
            if not q.is_empty and q.area>1e-8:parts.append(q)
    return unary_union(parts)
@lru_cache(maxsize=24)
def shadow_map(dt):
    el,az=solar(dt)
    if el<=0:return mapping(BOUNDARY)
    ang=math.radians(az);tan=math.tan(math.radians(el))
    pieces=[]
    for b,g in zip(BUILDINGS,GEOMS):
        length=min(3000,b['height']/max(tan,.001))
        s=sweep(g,-length*math.sin(ang),-length*math.cos(ang))
        if s.intersects(BOUNDARY):pieces.append(s.intersection(BOUNDARY))
    return mapping(unary_union(pieces).simplify(.35,preserve_topology=True))
def evaluate_seat(seat,dt,duration):
    if seat['status']!='annotated':return {**seat,'state':'needs_review','minutes':0,'robust_minutes':0,'shade_at':None,'timeline':[]}
    times=[dt+timedelta(minutes=i) for i in range(0,241,5)]
    states=[state(seat['x'],seat['y'],t) for t in times]
    n=0; robust=0
    for s in states:
        if not is_sunny(s):break
        n+=1
    for s in states:
        if s!='sunny':break
        robust+=1
    minutes=max(0,min(240,(n-1)*5)) if n else 0
    robust_minutes=max(0,min(240,(robust-1)*5)) if robust else 0
    transition=times[n].isoformat() if 0<n<len(times) else None
    return {**seat,'state':states[0],'minutes':minutes,'robust_minutes':robust_minutes,
            'fits':minutes>=duration,'shade_at':transition,'timeline':[{'time':t.strftime('%H:%M'),'state':s} for t,s in zip(times,states)]}
@lru_cache(maxsize=32)
def recommend(dt,duration):
    out=[evaluate_seat(s,dt,duration) for s in SEATS.values()]
    return sorted(out,key=lambda s:(s.get('fits',False),s['minutes'],s['robust_minutes']),reverse=True)
