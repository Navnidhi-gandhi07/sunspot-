"""Noded campus pedestrian graph and distance-vs-sunlight comparison."""
import math
from functools import lru_cache
from shapely.geometry import shape
from shapely.ops import unary_union
import networkx as nx
from .engine import CAMPUS, SEATS, state, is_sunny
def build_graph():
    merged=unary_union([shape(p['geometry']) for p in CAMPUS['paths']])
    lines=list(merged.geoms) if hasattr(merged,'geoms') else [merged]
    graph=nx.Graph()
    for line in lines:
        if line.geom_type!='LineString':continue
        for a,b in zip(line.coords,list(line.coords)[1:]):
            length=math.dist(a,b)
            if length<.01:continue
            n=max(1,math.ceil(length/12))
            prev=tuple(round(v,3) for v in a)
            for i in range(1,n+1):
                now=tuple(round(a[j]+(b[j]-a[j])*i/n,3) for j in range(2))
                if prev!=now:graph.add_edge(prev,now,distance=math.dist(prev,now))
                prev=now
    # Keep all connected components; endpoint selection prefers the largest
    # component. Annotated points are linked by unvalidated access connectors.
    comp=max(nx.connected_components(graph),key=len)
    return graph.subgraph(comp).copy(),graph.number_of_nodes()
GRAPH,ALL_NODES=build_graph()
def nearest(s):
    p=(s['x'],s['y'])
    node=min(GRAPH.nodes,key=lambda n:math.dist(n,p))
    return node,math.dist(node,p)
@lru_cache(maxsize=16)
def edge_sun(dt):
    d={}
    for a,b,attr in GRAPH.edges(data=True):
        statuses=[state(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,dt) for t in (.25,.5,.75)]
        d[frozenset((a,b))]=(sum(is_sunny(s) for s in statuses)/3,sum(s=='sunny' for s in statuses)/3)
    return d
def describe(path,dt,sun):
    d=exposure=robust=0
    for a,b in zip(path,path[1:]):
        dist=GRAPH[a][b]['distance'];f,r=sun[frozenset((a,b))]
        d+=dist;exposure+=dist*f;robust+=dist*r
    return {'points':path,'distance_m':round(d),'walk_minutes':round(d/75,1),'sun_m':round(exposure),'sun_percent':round(100*exposure/d) if d else 0,'robust_sun_percent':round(100*robust/d) if d else 0}
def route(start,end,dt,preference=0.8):
    if start==end:raise ValueError('Select two different spots')
    if start not in SEATS or end not in SEATS:raise ValueError('Unknown seating spot')
    a,b=SEATS[start],SEATS[end]
    if a['status']!='annotated' or b['status']!='annotated':raise ValueError('Choose two usable seating spots')
    na,da=nearest(a);nb,db=nearest(b)
    if max(da,db)>100:raise ValueError('One of these spots is too far from the mapped connected walking network')
    if na==nb:raise ValueError('These spots connect to the same route node; choose farther-apart locations')
    sun=edge_sun(dt)
    shortest=nx.shortest_path(GRAPH,na,nb,weight='distance')
    base=describe(shortest,dt,sun);best=base
    for factor in (0.5,1,2,4,8):
        weight=factor*preference
        def cost(u,v,d):return d['distance']*(1+weight*(1-sun[frozenset((u,v))][0]))
        path=nx.shortest_path(GRAPH,na,nb,weight=cost)
        result=describe(path,dt,sun)
        if result['distance_m']<=1.5*base['distance_m']+1 and (result['sun_percent']>best['sun_percent'] or (result['sun_percent']==best['sun_percent'] and result['distance_m']<best['distance_m'])):best=result
    return {'shortest':base,'sunny':best,'start_connector':[(a['x'],a['y']),na],'end_connector':[(b['x'],b['y']),nb],
            'connectors_m':[round(da),round(db)],'graph_nodes':GRAPH.number_of_nodes(),
            'note':'Exposure sampled at selected departure time. Dotted connectors are approximate and excluded from route metrics. Walking access is not field-verified.'}
