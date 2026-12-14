# Masa Plan

<p align="center">
  <img src="docs/screenshots/menu-mobile.png" width="19%" alt="Daily menu with kcal and macros">
  <img src="docs/screenshots/cocina-mobile.png" width="19%" alt="Step-by-step batch cooking session">
  <img src="docs/screenshots/compra-mobile.png" width="19%" alt="Shopping list with prices">
  <img src="docs/screenshots/entreno-mobile.png" width="19%" alt="Per-set workout log">
  <img src="docs/screenshots/peso-mobile.png" width="19%" alt="Weight chart with target band">
</p>

<p align="center">
  <img src="docs/screenshots/menu-desktop.png" width="49%" alt="Menu on desktop">
  <img src="docs/screenshots/compra-desktop.png" width="49%" alt="Shopping list on desktop">
</p>

Self-hosted web app (PWA) to follow a muscle-gain plan: a weekly menu built around batch cooking, a shopping list with a supermarket price comparison, a home workout routine with per-set logging, and weekly body-weight tracking that tells you when to eat more.

Everything is stored in a single SQLite file on your own server, so your phone, tablet and computer all see the same plan.

> The user interface and the bundled plan are in Spanish (Spanish supermarkets, metric units). The code is commented in Spanish.

[Versión en español](README.es.md)

## Features

| Section | What it does |
|---|---|
| **Menu** (Menú) | Monday–Sunday × 4 meals with approximate kcal and macros and where each meal comes from (batch container 1/2, fresh, quick N-minute recipe). Edit meals, swap them between days, scale all quantities with a single factor, or go back to the original plan. |
| **Cooking** (Cocina) | Two batch-cooking sessions (Sunday → Mon–Wed, Wednesday → Thu–Sun): ordered steps, a "cool uncovered" food-safety step, how to split the food into glass containers of each size, a persistent checklist and a timer per step. |
| **Shopping** (Compra) | List by category with checkboxes, editable zone (city, postcode, supermarkets), per-store prices with a visible origin (estimated / verified / manual), basket comparison, choose one store for everything or per product, edit prices. |
| **Workout** (Entreno) | Days A/B/C (push, pull, legs) for training at home, configurable weekly frequency, sets/reps/RIR/tempo/rest/technique cues, per-set log, last session shown next to each exercise, rest timer with sound and vibration. |
| **Weight** (Peso) | Weekly log, hand-made SVG chart with the target rate band (0.25–0.5 kg/week) and a +150–200 kcal suggestion if progress stalls for 2–3 weeks (one tap raises the menu factor). |

Also: installable as a PWA, offline cache through a service worker (HTTPS only), no build step, no external requests at runtime, self-hosted fonts.

## Quick start with Docker

```bash
git clone https://github.com/Raulman08/muscle-gain-meal-planner.git
cd muscle-gain-meal-planner
cp .env.example .env        # optional: adjust bind address, port, time zone
docker compose up -d --build
```

Open <http://127.0.0.1:8104>. On first start the database is created in `./data/masa-plan.db` and filled with the example plan.

```bash
docker compose logs -f      # logs
docker compose down         # stop (data stays in ./data)
```

To open it from your phone, set `MASA_BIND` in `.env` to an address the phone can reach (see [Security](#security)).

## Running without Docker

Requires Node.js 20 or newer (`better-sqlite3` ships prebuilt binaries for common platforms; otherwise it needs Python and a C++ toolchain).

```bash
npm ci
npm start                   # http://127.0.0.1:8104
npm run dev                 # restarts on file changes (node --watch)
```

An example systemd unit is in [`deploy/masa-plan.service`](deploy/masa-plan.service). Do not run it at the same time as Docker: they use the same port.

## Configuration

Docker Compose reads `.env` (copy it from [`.env.example`](.env.example)):

| Variable | Default | Meaning |
|---|---|---|
| `MASA_BIND` | `127.0.0.1` | Host address the port is published on |
| `MASA_PORT` | `8104` | Host port |
| `MASA_DATA` | `./data` | Host directory holding the SQLite database |
| `TZ` | `UTC` | Time zone (decides what "today" is in the logs) |
| `PRICE_TTL_HOURS` | `24` | How long a price estimate is cached per zone |
| `PRICES_LIVE` | (empty) | `1` = allow store adapters that query a live source (none implemented) |

Without Docker the server reads `PORT` (8104), `HOST` (`127.0.0.1`) and `DB_PATH` (`data/masa-plan.db`), plus `PRICE_TTL_HOURS` and `PRICES_LIVE`.

## Data and backups

All data lives in `data/masa-plan.db` (SQLite in WAL mode). To back it up while the app is running:

```bash
sqlite3 data/masa-plan.db ".backup 'masa-plan-backup.db'"
```

or stop the container and copy the `data/` directory.

**Reset to the original plan** (per section or everything, from Settings) re-seeds the menu, batch blocks, shopping list and routine. It **never** deletes the weight history or logged sets (sets are stored by a stable exercise slug). Resetting the shopping list does delete manual prices.

The example plan (menu, recipes, shopping list, routine, starting weight and zone) is in [`server/seed-data.js`](server/seed-data.js). Edit it before the first start if you want a different starting point; the starting weight and the zone can also be changed in the app.

## Security

Masa Plan has **no authentication**. Anyone who can reach the port can read and change the plan.

- The default `MASA_BIND=127.0.0.1` only allows access from the same machine (put a reverse proxy with authentication in front if needed).
- To use it from your phone, bind to a VPN address (e.g. your Tailscale or WireGuard IP) or to `0.0.0.0` on a trusted home network.
- Never expose it directly to the internet.
- The service worker (offline mode) only registers over HTTPS; over plain HTTP the app works the same without the offline cache. A VPN with HTTPS termination (for example `tailscale serve`) or a reverse proxy gives you both.

## Architecture

- **Backend:** Node.js + Express + SQLite ([better-sqlite3](https://github.com/WiseLibs/better-sqlite3)), versioned SQL migrations.
- **Frontend:** vanilla JavaScript SPA with ES modules, no build step, no framework.

```
server/
  index.js            entry point (opens DB, listens)
  app.js              Express: /api + static files + SPA fallback
  db.js               connection, versioned migrations (server/migrations/NNN_*.sql), key/value settings
  seed-data.js        example plan (menu, blocks, shopping, routine, profile, zone)
  seed.js             first-run seed + per-section resets
  routes/             profile (profile, zone, reset), menu (menu and blocks), shopping, training (routine and weight)
  prices/service.js   user overrides > per-zone cache (TTL) > live adapter > estimate
  prices/adapters/    common interface (base.js) and supermarket registry (index.js)
  lib/weight.js       stall detection
public/               SPA (index.html, css/app.css, js/app.js, js/views/*.js, sw.js, manifest)
scripts/verify-seed.js
test/api.test.js
```

### API (JSON under `/api`)

- `GET /health` · `GET|PUT /profile` · `GET|PUT /zone` · `GET /stores` · `POST /reset {section: menu|bloques|compra|rutina|todo}`
- `GET /menu` · `PUT /meals/:id` · `POST /meals/swap {a,b}` · `GET /blocks` · `PATCH /steps/:id {done}` · `POST /blocks/:code/clear`
- `GET /shopping[?refresh=1]` · `PATCH /shopping/:id` · `POST /shopping/uncheck-all` · `POST /shopping/choose {store|null}` · `PUT|DELETE /prices/:itemId/:store`
- `GET /workout` · `PUT /workout/training {weekdays}` · `PUT /exercises/:id` · `GET /workout/session?code=A&date=YYYY-MM-DD` · `GET /workout/history/:slug` · `POST /workout/sets` · `DELETE /workout/sets/:id`
- `GET|POST /weights` · `DELETE /weights/:id`

## Prices: what is real and what is estimated

- There is no official public API for Spanish supermarkets. The store adapters implement a common interface but **none of them queries a live source**: the estimate is the normal path.
- Estimate = reference price from the plan × the chain's price level × a zone adjustment (e.g. Balearic Islands +4 %) × a stable per-product variation (±6 %). It is useful for comparing, it is **not** a real price.
- When you check a price in a shop, save it as **verified** or **manual**: it takes priority over the estimate and never expires.
- To add a real adapter: subclass `StoreAdapter` with `live = true` and `fetchLive()` (use `fetchJson`, which has a timeout), register it in `server/prices/adapters/index.js` and start with `PRICES_LIVE=1`. If it fails or takes more than 4 s, the estimate is used. Respect each site's terms of use.

## Tests

```bash
npm test                    # API tests with an in-memory database (node:test)
npm run verify-seed         # checks the seed on a fresh database
npm run verify-seed -- --db # checks your real database (DB_PATH or data/masa-plan.db)
docker exec masa-plan node scripts/verify-seed.js --db
```

## Limitations

- Single user, no accounts and no authentication.
- Calories and macros are estimates from common food composition tables (the example days add up to about 2,920–3,040 kcal and 153–170 g of protein). This is not medical or nutritional advice: adapt it to your needs or ask a professional.
- Prices are estimates unless you enter them yourself.
- On iPhone the browser does not allow vibration; the rest-timer sound works after the first tap on the screen.

## License

[MIT](LICENSE) © Raulman08. The bundled fonts (Barlow, Barlow Condensed, IBM Plex Mono) are under the SIL Open Font License.
