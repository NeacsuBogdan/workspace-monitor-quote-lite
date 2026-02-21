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