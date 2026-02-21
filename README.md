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
```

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
