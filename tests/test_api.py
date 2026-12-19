import json
from sunspot.api import dispatch

def test_api_predict():
    status,_,body=dispatch('/api/predict','date=2026-12-20&time=11%3A00&duration=60')
    d=json.loads(body)
    assert status==200 and len(d['spots'])==17 and d['shadow']['type'] in ('Polygon','MultiPolygon','GeometryCollection')
def test_invalid_requests():
    assert dispatch('/api/predict','date=bad&time=11:00')[0]==400
    assert dispatch('/api/predict','date=2026-12-20&time=11:00&duration=999')[0]==400
    assert dispatch('/api/unknown')[0]==404
    assert dispatch('/api/campus',method='POST')[0]==405
