# Air Quality & Weather Alert

A personal, on-demand fullstack app that checks the current air quality and
weather at your location and prominently alerts you — in the browser and as
a native OS notification — when conditions are bad. Defaults to Singapore if
your location can't be determined.

## Screenshots

_Shown with the same sample API responses the end-to-end tests use, so no live weather call was needed._

![Bad conditions: a red warning banner lists every reason, next to the current reading and AQI badge](docs/screenshots/aq-warning.png)
*Bad conditions: a red warning banner lists every reason, next to the current reading and AQI badge*

![Search any city instead of your own location](docs/screenshots/aq-search.png)
*Search any city instead of your own location*

![Phone layout](docs/screenshots/aq-phone.png)
*Phone layout*

## Features

- **Auto-locates you**: browser geolocation first (most accurate, asks your
  permission), falls back to IP-based geolocation, then to Singapore as a
  last resort.
- **Search any place**: type a city/place name to look up its conditions
  instead of (or in addition to) your own location, via Open-Meteo's free
  geocoding API. The selection sticks across refreshes until you switch back
  to "Use my location."
- **Current conditions**: temperature, wind, weather description, and US AQI
  (with the standard EPA category and color) from
  [Open-Meteo](https://open-meteo.com/) — free, no API key required.
- **Alerts, not just data**: a color-coded in-page banner *and* a native
  browser/OS notification when air quality or weather crosses a caution or
  warning threshold.
- **No accounts, no database, nothing stored**: fully stateless. See
  [Privacy & data flow](#privacy--data-flow) below.
- **Rigorously tested**: pytest (backend) and Vitest + Playwright (frontend)
  run in CI on every push, with all third-party APIs mocked so the test
  suite is deterministic and never depends on a live network call.

## Architecture

```
backend/   FastAPI service — aggregates weather + air quality, resolves
           location, evaluates alert level, in-memory TTL cache
frontend/  React + TypeScript + Vite dashboard — geolocation, fetch +
           Zod-validated API client, alert banner, OS notifications
```

The backend exposes two endpoints:

- `GET /api/conditions?lat=&lon=` — if `lat`/`lon` are omitted, the backend
  resolves a location itself (IP geolocation, then Singapore). It always
  returns HTTP 200, even when an upstream API fails — a failed weather or
  air-quality fetch degrades the response (`partial: true`, a per-field
  `error`) instead of breaking the whole request, so the frontend always has
  something to render.
- `GET /api/locations/search?query=` — proxies Open-Meteo's geocoding API
  for the location-search feature; same graceful-degradation contract
  (always 200, empty `results` + an `error` string on upstream failure).

The alert-evaluation logic (`backend/src/app/services/alerts.py`) is a pure
function with no I/O, so it's exhaustively unit-tested at every threshold
boundary.

## Privacy & data flow

This app was built with a "no data leaked" requirement, so here's exactly
what happens to your data:

- **Your coordinates** (from browser geolocation, or a fallback) are sent
  from your browser to your own locally-running backend, which forwards
  them to Open-Meteo to fetch weather/air-quality for that point. That's
  the only third party your location is ever sent to.
- **If browser geolocation is denied or unavailable**, the backend asks
  [ipapi.co](https://ipapi.co/) to resolve an approximate location from
  your public IP address. This is the one case where your IP is sent to a
  third party; if you'd rather avoid that entirely, just grant the browser
  location permission, or run with browser geolocation only.
- **Location search queries** (whatever you type into the search box) are
  sent from your browser to your backend, which forwards them to
  Open-Meteo's geocoding API to look up matching places. Nothing you search
  is stored anywhere.
- **No accounts, no database, no history.** The backend keeps only an
  in-memory cache (a few minutes' TTL) to avoid hammering the free APIs on
  repeated refresh clicks; it's cleared on restart and never touches disk.
- **No API keys or secrets are required** for the MVP — Open-Meteo and
  ipapi.co are both used key-free for non-commercial use. `.env.example`
  files exist to document the config pattern, not because secrets are
  needed today.
- **No analytics, no tracking scripts.**
- **CORS is locked** to the exact configured frontend origin (never `*`).

## Prerequisites

- Python 3.11+
- Node.js 20+
- (optional) Docker + Docker Compose, if you'd rather not install either
  toolchain locally

## Running locally

**Backend**

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -e ".[dev]"
copy .env.example .env
uvicorn app.main:app --app-dir src --reload --port 8000
```

**Frontend** (in a second terminal)

```powershell
cd frontend
npm install
copy .env.example .env
npm run dev
```

Open the URL Vite prints (default `http://localhost:5173`).

## Running with Docker

```bash
docker compose up --build
```

Backend on `http://localhost:8000`, frontend on `http://localhost:4173`.

## Using it

1. On load, your browser will ask for location permission. Grant it for the
   most accurate results — or deny it, and the backend will fall back to an
   approximate IP-based location (or Singapore).
2. Grant the notification permission prompt (or click **Enable
   notifications** if it doesn't appear automatically — some browsers only
   allow requesting it from a direct click).
3. Click **Refresh** any time to re-check. This version checks **on
   demand only** — there's no background scheduler, so you won't get
   alerted unless the app is open and you (or a future automation) trigger
   a refresh. See [Known limitations](#known-limitations--future-work).
4. Want conditions somewhere else? Type a place name into the search box
   near the top. Pick a result to switch the whole app to that location —
   it stays selected across refreshes until you click **Use my location
   instead** to go back to your detected location.

## Testing

**Backend**

```powershell
cd backend
ruff check .
ruff format --check .
mypy src
pytest --cov=app --cov-report=term-missing
```

**Frontend**

```powershell
cd frontend
npm run lint
npm run typecheck
npm run test:unit -- --coverage
npx playwright install chromium   # first time only
npm run test:e2e
```

Both suites run automatically in GitHub Actions on every push and pull
request (`.github/workflows/ci.yml`). All external HTTP calls (Open-Meteo,
ipapi.co) are mocked in tests via `respx` (backend) and Playwright's
`page.route()` / mocked `fetch` (frontend) — no test run ever depends on a
live third-party API.

## Known limitations & future work

- **On-demand only, by design.** There's no background/scheduled checker in
  this version, so a "toast notification" only ever fires while the app is
  open and a refresh happens. A natural next step would be an OS task
  scheduler (or similar) that runs a headless check periodically.
- **Notifications depend on OS + browser settings.** Even with the in-page
  permission granted, your OS/browser must also allow notifications from
  the browser (check Windows notification settings if toasts don't appear).
  The in-page alert banner is the reliable fallback that doesn't depend on
  any of this.
- **ipapi.co's free-tier rate limit isn't precisely published.** It's used
  as a best-effort fallback; if it's ever throttled, the app falls back to
  Singapore rather than failing.
- Not built (intentionally out of scope): email/SMS alerts, historical
  trend charts, saved/favorite locations, viewing multiple locations at
  once, user accounts.

## Tech stack & why

- **FastAPI + httpx (async) + Pydantic** on the backend — boring, proven,
  and easy to test thoroughly (httpx's transport layer is mocked with
  `respx`, so the whole suite runs with zero real network calls).
- **React + TypeScript + Vite** on the frontend — the standard, well
  documented combination. API responses are validated at runtime with
  [Zod](https://zod.dev/), so a backend/frontend contract drift fails with
  a clear error instead of silently corrupting the UI.
- **No database.** The app is fully stateless by design: nothing to leak,
  nothing to migrate, nothing to back up.

## License

[MIT](LICENSE)
