# ☀ SunSpot — Find your place in the sun

A winter sunlight planner for Thapar Institute of Engineering and Technology, Patiala, India. Instead of a generic weather app, SunSpot predicts where building shadows will fall and uses the same deterministic geometric model for three features.

- **SunSpot:** choose a date, time and stay duration; rank the outdoor seating places marked by a student.
- **SunWalk:** compare a shortest mapped walking route against a sunlight-biased route with a maximum 50% detour limit. Display the estimated sunny share and conservative scenario share.
- **SunAlert:** forecast the first 5-minute sample that stops being nominally sunny, schedule a lead-time reminder, and optionally send a browser notification while the app is open. The preview demonstrates a reminder immediately.

## Run locally (no AWS account or paid API necessary)

Requires Python 3.12 (3.11 may also work, but 3.12 is the tested runtime). Windows PowerShell:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python server.py
```

macOS / Linux:
```sh
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python server.py
```

Open http://127.0.0.1:8000 in your browser. No API credentials are necessary. The prepared data is already included, so you do not need to collect coordinates.

## Demo sequence

1. Select **20 Dec 2026, 11:00 AM IST**, with a one-hour stay. Explore the ranked spots and click map markers. Change the slider to see shadows move. Toggle shadows and zoom/pan.
2. Open **SunWalk**, choose **H Hostel seating → O Hostel south seating**, keep sunshine preference at 80%, and click Find walking routes. The model produces a shorter path and a sunnier alternative (if available). Dotted connectors are approximate access links.
3. Open **SunAlert**, select H Hostel seating and the same 11:00 time. A predicted transition near 12:20 IST should appear for this date in the packaged model. Preview the reminder instantly, or schedule it for a future date/time. Use 5, 10, 15 or 30 minutes lead time.
4. Explain that confidence varies with height assumptions and that forecast weather is optional. Cloud cover can make direct sunshine unavailable even where geometry suggests sun.

## Architecture

```
Browser (HTML/CSS/Canvas + localStorage reminders)
             │ HTTP GET
Local Python HTTP server OR Amazon API Gateway HTTP API
             │
AWS Lambda-compatible Python handler / shared API
     ┌───────┼────────────────┐
     │       │                │
Astral     Shapely/STRtree  NetworkX
solar      ray & shadow     graph routing
     │       │                │
     └───────┴── campus.json ─┘
                  │
     OSM + Overture footprints, pathways,
     student seating marks, scenario heights
Optional Open-Meteo weather (display only)
```

All times are Asia/Kolkata. Solar position from Astral; use a local UTM EPSG:32643 projected metre coordinate system. Ray-footprint intersections compare low/nominal/high heights. The shadow overlay is the geometric sweep of buildings opposite the sun. Seat and transition forecasts sample every five minutes, up to 240 minutes. A conservative-duration result requires every sampled condition to be sunny under the taller-building scenario. Routes are noded and subdivided into segments of at most 12 m; edge cost is distance times a penalty for shade. Exposure is sampled at departure time, not recalculated along moving routes.

## AWS deployment / local AWS tools

AWS SAM CLI and Docker are free local-development tools. The included SAM template creates API Gateway HTTP API and Lambda (Python 3.12) if explicitly deployed. **No cloud deployment is necessary to run the local server, and cloud deployment has not been performed.** AWS charges may apply to deployed resources; verify your eligible credits/free plan before deploying.

Install AWS SAM CLI: https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html

From the repository:
```sh
sam validate --lint --region ap-south-1
sam build
sam local start-api --port 3000
```
The last step needs a local Docker engine. Open http://127.0.0.1:3000. To run only the event fixture:
```sh
sam local invoke SunSpotFunction --event events/predict.json
```
If you have an AWS account and choose to deploy, use `sam build --use-container` (Docker) for Lambda Linux-compatible dependencies, then `sam deploy --guided`. Open the `SunSpotUrl` stack output. Do not deploy from an unreviewed paid account (cloud resources can incur charges). Delete a deployed test stack with `sam delete`. The native app and Lambda event tests run with no account.

## API

| Endpoint | Query parameters |
|---|---|
| /api/campus | none |
| /api/predict | date=YYYY-MM-DD, time=HH:MM, duration=30/60/120 |
| /api/walk | date, time, start=s09, end=s12, preference=0.8 |
| /api/weather | date, time |
| /api/health | none |

## Data and limitations

OpenStreetMap and the Overture Maps 2026-12-16.0 release (including Google Open Buildings and Microsoft ML Buildings) provide real footprints and path geometry. `data/raw` retains source features and attribution. The 17 seating locations are approximate digitizations from a student's annotated image; 16 are usable and one appears inside a mapped footprint so it is marked for review. Paths are the publicly mapped network that the student said was mostly correct. Route access and connections have not been physically verified.

The processed layer has 995 building footprints within a 150 m surrounding-campus buffer, 27 with usable floor-based height estimates. Missing heights are **explicitly assumed scenarios**, not measured observations. The floor model uses 3.2 m per floor and 3.0–3.5 m sensitivity bounds. More uncertainty comes from missing tree canopy/height, building additions, footprint coverage, terrain, cloud/fog and screenshot georeferencing. Therefore do not interpret results as actual sun observations, medical advice or route-safety guarantees. No model accuracy has been claimed. For navigation the map should be used as a planning aid only. Weather does not modify geometric calculations.

Alerts are local-browser reminders, not cloud push, email or SMS. They run while the app is open; OS permission and browser background throttling may affect delivery. The preview is a demonstration, not a scheduled notification.

## Validation

```sh
pip install pytest
python -m pytest -q
```

Tests cover solar geometry, sensitivity forecast, graph connectivity, route comparison, input validation and Lambda event handling. Browser smoke test documented in `docs/TESTING.md`. No verified field measurements are available.

## Attribution

© OpenStreetMap contributors — https://www.openstreetmap.org/copyright (ODbL 1.0). Overture Maps Foundation and contributing datasets (ODbL; source properties per feature) — https://overturemaps.org/. Weather data from Open-Meteo — https://open-meteo.com/. Original coverage report in `docs/Data_Completeness_Report.md`. Derived database retains ODbL attribution; application source is provided separately from the open data rights. See `LICENSE` and `docs/README.md`.
