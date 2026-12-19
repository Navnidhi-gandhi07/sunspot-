import json
from pathlib import Path
from lambda_handler import handler

def test_lambda_genuine_event_shape():
    e=json.loads(Path('events/predict.json').read_text())
    r=handler(e,None)
    assert r['statusCode']==200 and r['headers']['content-type'].startswith('application/json')
    assert len(json.loads(r['body'])['spots'])==17

def test_lambda_serves_frontend():
    r=handler({'rawPath':'/','requestContext':{'http':{'method':'GET'}}},None)
    assert r['statusCode']==200 and 'SunSpot' in r['body']
