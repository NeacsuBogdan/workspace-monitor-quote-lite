# workspace-monitor-quote-lite

Monorepo foundation for a real-time monitor + quote portfolio project.

## Tech stack

- Frontend: React + TypeScript + Vite
- Backend: Fastify + WebSocket + TypeScript
- Shared package: DTO/types
- Tooling: ESLint, Prettier, Vitest

## Workspace layout

- `apps/frontend`: React UI
- `apps/backend`: Fastify + WebSocket server
- `packages/shared`: shared domain and protocol types
- `docs`: architecture decision records

## Architecture diagram (Stage 10)

```mermaid
flowchart LR
  subgraph Browser["Browser (React + TypeScript)"]
    Router["/monitor route"]
    Grid["Monitor Grid (react-window)"]
    Quote["Quote Panel + Sparkline"]
    Alerts["Alerts + Toasts"]
    Store["Zustand Quote/Alert Stores"]
    Prefs["Preferences localStorage"]
  end

  subgraph Backend["Fastify Backend (Node + TypeScript)"]
    REST["REST: /health /symbols /quotes /metrics"]
    WS["WebSocket: /ws"]
    Batch["Per-connection batcher (200ms)"]
    Sim["Market Data Simulator"]
    Logs["Pino structured logs"]
  end

  Shared["@workspace/shared DTOs"]

  Router --> Grid
  Router --> Quote
  Router --> Alerts
  Grid --> Store
  Quote --> Store
  Alerts --> Store
  Prefs --> Router
  Store --> Grid
  Store --> Quote

  Grid -->|Snapshot fetch| REST
  Store -->|Subscribe / Unsubscribe| WS
  WS -->|Tick batches| Store

  Sim --> Batch
  Batch --> WS
  Sim --> REST
  WS --> Logs
  REST --> Logs

  Shared --- Browser
  Shared --- Backend
```

## Run locally

```bash
npm install
npm run dev
```

Default ports:

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:3001`

## Useful scripts

```bash
npm run lint
npm run typecheck
npm run test
npm run build
npm run docker:up
npm run docker:down
```

`npm run test` runs workspace unit tests first, then Playwright e2e.

## Backend API (Stage 1)

REST:

- `GET /health`
- `GET /metrics`
- `GET /symbols`
- `GET /quotes?symbols=AAPL,MSFT` (optional `symbols`, returns snapshot)

WebSocket:

- URL: `ws://localhost:3001/ws`
- Client messages:
  - `{ "type": "subscribe", "symbols": ["AAPL"] }`
  - `{ "type": "unsubscribe", "symbols": ["AAPL"] }`
- Server messages:
  - `{ "type": "hello" }`
  - `{ "type": "tick", "quotes": [...] }` (batched)
  - `{ "type": "error", "message": "..." }`

## Monitor UI (Stage 4)

- Real-time quote stream with reconnect and heartbeat detection
- Virtualized monitor grid (`react-window`) for large row counts
- Client-side sort by `Symbol`, `Last`, `Chg`, `Chg%`, `Bid`, `Ask`, `Volume`
- Text filter across symbol and company name
- Demo mode expansion to `5,000` and `10,000` rows
- Dev perf logs:
  - stream flush timing (`[perf][stream]`)
  - monitor render timing (`[perf][render]`)

## Quote Panel (Stage 5)

- Live selected-symbol details synced with monitor updates
- Last updated time with age and stale/fresh badge
- Mini sparkline rendered from recent last-price history

## Alerts (Stage 6)

- Alert rule types:
  - `last > X`
  - `last < X`
  - `changePct > X`
- Rules persisted in localStorage (`workspace-alert-rules-v1`)
- Tick-driven alert evaluation with anti-duplicate transition logic and cooldown
- Toast notifications plus in-app alert history

## Preferences (Stage 7)

- Persisted monitor preferences in localStorage (`workspace-monitor-preferences-v1`)
  - watchlists
  - active watchlist
  - sort
  - filter
  - selected columns
  - demo row mode
- Export current preferences to JSON
- Import preferences from JSON and apply safely against available symbols

## QA Hardening (Stage 8)

- Playwright e2e coverage for:
  - app load + live connection
  - add symbol + open quote panel
  - create alert + verify trigger toast/history
  - monitor empty-filter state
  - symbols endpoint error-state handling
- Robust frontend states:
  - explicit symbols load error + retry
  - explicit snapshot quote error + retry
  - empty symbol universe banner
  - empty watchlist/row message handling

## Docker + CI (Stage 9)

Docker one-command demo:

```bash
npm run docker:up
```

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:3001`

Stop containers:

```bash
npm run docker:down
```

GitHub Actions workflow (`.github/workflows/ci.yml`) runs:

- lint
- typecheck
- test (unit + Playwright e2e)
- build

## Architecture Decisions (Stage 10)

ADRs are stored in `docs/adr/`:

- `docs/adr/0001-ws-batching-strategy.md`
- `docs/adr/0002-client-store-choice-zustand.md`
- `docs/adr/0003-grid-virtualization-react-window.md`
- `docs/adr/0004-client-throttling-strategy.md`

## Performance notes (Stage 10)

Current design guardrails:

- Server-side WS batching default: `200ms` (`WS_BATCH_INTERVAL_MS`)
- Client-side stream flush throttle: `120ms` (`UI_THROTTLE_MS`, ~8.3 UI updates/sec)
- Grid virtualization: fixed row height + overscan via `react-window`
- Data shape for updates: `Map<symbol, Quote>` to avoid full-table merges
- Backend observability:
  - structured logs via `pino`
  - counters via `GET /metrics`

Basic local metrics sample (single client subscribed to 4 symbols):

- `totalConnections: 1`
- `activeConnections: 0` (after socket close)
- `wsMessagesReceived: 1` (subscribe command)
- `wsMessagesSent: 2` (hello + one tick batch)
- `wsTicksSent: 4` (one quote per subscribed symbol)
- `wsErrorsSent: 0`

Sample command used for local metrics probe:

```bash
node --input-type=module -e "import { createApp } from './apps/backend/dist/app.js'; import { WebSocket } from 'ws'; const app = await createApp({ simulatorOptions: { symbolCount: 200, tickIntervalMs: 100 }, wsBatchIntervalMs: 200 }); await app.listen({ host: '127.0.0.1', port: 3101 }); const ws = new WebSocket('ws://127.0.0.1:3101/ws'); ws.on('open', () => ws.send(JSON.stringify({ type: 'subscribe', symbols: ['AAPL','MSFT','NVDA','TSLA'] }))); await new Promise((resolve) => ws.on('message', () => { ws.close(); resolve(null); })); const metrics = await fetch('http://127.0.0.1:3101/metrics').then((r) => r.json()); console.log(metrics); await app.close();"
```
