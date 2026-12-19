from datetime import timedelta
import math
from shapely.geometry import box, Point
from sunspot.engine import *

def test_projection_and_user_seats():
    assert len(SEATS)==17
    assert sum(s['status']=='annotated' for s in SEATS.values())==16
    assert all(BOUNDARY.covers(Point(s['x'],s['y'])) for s in SEATS.values())

def test_sun_position_and_night():
    mid=parse_time('2026-12-20','12:00');night=parse_time('2026-12-20','00:00')
    assert 25<solar(mid)[0]<42
    assert state(300,400,night)=='night'

def test_sweep_direction_and_length():
    s=sweep(box(0,0,10,10),20,0)
    assert s.equals(box(0,0,30,10))
    assert not s.covers(Point(-1,5))

def test_recommend_and_alert_transition():
    dt=parse_time('2026-12-20','11:00')
    r=recommend(dt,60)
    assert len(r)==17
    assert all(x['minutes']%5==0 and 0<=x['minutes']<=240 for x in r)
    assert all(x['robust_minutes']<=x['minutes'] for x in r)
    assert all(x['shade_at'] is None or len(x['shade_at'])>10 for x in r)
