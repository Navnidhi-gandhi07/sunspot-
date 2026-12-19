# Test evidence and validation

## Automated checks
Tested in Python 3.12 with pytest: 10 passing tests across solar geometry, input validation, seat forecasts, route graph, route comparison and real-shaped Lambda HTTP API v2 fixture.
- `python -m pytest -q`
- `node --check static/app.js`
- `sam validate --lint --region ap-south-1` with SAM CLI 1.175.0: valid template.
- `sam build`: successful local build of Python Lambda and static UI. No AWS account used and no resources deployed. Docker was unavailable, so `sam local start-api` and `sam local invoke` container execution were not tested; the handler itself was invoked directly through pytest.

## Browser smoke test

The application was run locally and tested in headless Chromium. All three modes loaded with no JavaScript errors. SunSpot rendered 17 marked spots and a dynamic building shadow map. SunWalk produced two route summaries and map polylines. SunAlert preview, future scheduling, localStorage persistence and removal were verified. Mobile width 390 pixels produced no horizontal overflow. Browser permission was denied in the scheduling test, confirming in-page scheduling works without system notification permission.

Optional repeat test:
```sh
npm install --no-save playwright
npx playwright install chromium
node scripts/browser_smoke.cjs
```
The script launches the Python server on port 8799, uses a future December date for scheduling, and creates screenshots in the ignored `artifacts/` folder. Pass an existing Chromium binary path as the first argument to skip the browser download.

## Example modeled results (20 December 2026 around 11:00 IST)
- **H Hostel seating → O Hostel south seating:** shortest 436 m, 69% modeled sunlight; sun-optimised 520 m, 91% modeled sunlight. This is a 22 percentage point improvement for an 84 m detour. Route distances exclude the approximate endpoint access connectors.
- **H Hostel seating:** first predicted non-sunny sample at 12:20 PM IST. A 15-minute reminder is scheduled for 12:05 PM IST if that time is future.
- 17 user-marked point records; one mapped inside a building, 16 usable. Model geometry and user seating points are not an engineering survey.
- Forecast and route values are computational outputs from assumed / floor-based heights. **They are not measured accuracy or field results.** No ground-truth dataset has been collected.

Weather integration was exercised with a fallback for an unavailable far-future date. Live weather availability and OS-level background notifications were not independently validated on a user's device. Test scenarios validate software behavior rather than environmental accuracy.
