"""Shared HTTP API for local development and an API Gateway Lambda proxy."""
from pathlib import Path
from urllib.parse import parse_qs
import json,mimetypes
from .engine import CAMPUS,parse_time,solar_dict,shadow_map,recommend
from .routing import route,GRAPH,ALL_NODES
from .weather import forecast
STATIC=Path(__file__).resolve().parents[1]/'static'
def result(data,status=200):return status,'application/json; charset=utf-8',json.dumps(data,separators=(',',':'),allow_nan=False)
def dispatch(path,query='',method='GET'):
    if method!='GET':return result({'error':'Method not allowed'},405)
    q={k:v[0] for k,v in parse_qs(query).items()}
    try:
        if path=='/api/campus':
            return result(CAMPUS)
        if path=='/api/health':
            return result({'ok':True,'graph_nodes':GRAPH.number_of_nodes(),'all_graph_nodes':ALL_NODES})
        if path in ('/api/predict','/api/walk','/api/weather'):
            dt=parse_time(q['date'],q['time'])
            if path=='/api/weather':return result(forecast(dt))
            if path=='/api/walk':
                preference=float(q.get('preference','0.8'))
                if not 0<=preference<=1:raise ValueError('Preference must be between 0 and 1')
                return result(route(q['start'],q['end'],dt,preference))
            duration=int(q.get('duration',60))
            if not 5<=duration<=240:raise ValueError('Duration must be between 5 and 240 minutes')
            solar=solar_dict(dt)
            return result({'date':q['date'],'time':q['time'],'solar':solar,'shadow':shadow_map(dt),'spots':recommend(dt,duration),'sampling_minutes':5,'horizon_minutes':240})
        files={'/':'index.html','/index.html':'index.html','/app.js':'app.js','/styles.css':'styles.css'}
        if path in files:
            f=STATIC/files[path]
            return 200,mimetypes.guess_type(f.name)[0] or 'text/plain',f.read_text(encoding='utf-8')
        return result({'error':'Not found'},404)
    except (ValueError,KeyError) as error:
        return result({'error':str(error) if isinstance(error,ValueError) else 'Missing required query parameter'},400)
