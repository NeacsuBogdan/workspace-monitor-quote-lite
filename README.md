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
