"""Optional live forecast: geometric predictions work if provider is unavailable."""
from datetime import datetime
from functools import lru_cache
import json,time,urllib.request,urllib.parse
from .engine import OBS,TZ

@lru_cache(maxsize=12)
def _get(day,bucket):
    q=urllib.parse.urlencode({'latitude':OBS.latitude,'longitude':OBS.longitude,'hourly':'temperature_2m,cloud_cover,wind_speed_10m,direct_radiation','timezone':'Asia/Kolkata','start_date':day,'end_date':day})
    url='https://api.open-meteo.com/v1/forecast?'+q
    try:
        with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'SunSpot academic hackathon prototype'}),timeout=3) as response:
            return json.load(response).get('hourly',{})
    except Exception:return {}

def forecast(dt):
    day=dt.date().isoformat()
    hourly=_get(day,int(time.time()//900))
    hour=dt.strftime('%Y-%m-%dT%H:00')
    try:i=hourly['time'].index(hour)
    except (KeyError,ValueError):return {'available':False,'note':'Live forecast unavailable for this date. Geometry-only predictions remain available.'}
    result={k:hourly[k][i] for k in ('temperature_2m','cloud_cover','wind_speed_10m','direct_radiation')}
    result.update(available=True,source='Open-Meteo',time=hour)
    return result
