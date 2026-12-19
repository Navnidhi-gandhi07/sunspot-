from sunspot.routing import *
from sunspot.engine import parse_time

def test_graph_exists():
    assert GRAPH.number_of_nodes()>100
    assert nx.is_connected(GRAPH)

def test_walk_route():
    r=route('s01','s17',parse_time('2026-12-20','11:00'))
    assert r['shortest']['distance_m']>0
    assert r['sunny']['sun_percent']>=r['shortest']['sun_percent']
    assert r['sunny']['distance_m']<=1.5*r['shortest']['distance_m']+1
    assert r['sunny']['points'][0]==r['shortest']['points'][0]
    assert r['sunny']['points'][-1]==r['shortest']['points'][-1]
