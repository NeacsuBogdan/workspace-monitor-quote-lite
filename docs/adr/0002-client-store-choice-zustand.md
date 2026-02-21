# ADR 0002: Client Store Choice (Zustand + Map)

- Status: Accepted
- Date: 2026-02-21

## Context

The monitor UI needs low-overhead real-time state updates, targeted subscription reads, and simple integration with React components. The update path is high-frequency and should avoid deep reducer boilerplate.

## Decision

Use Zustand stores for quote and alert state, with quote data held as `Map<symbol, Quote>`.

Implementation details:

- `quotesBySymbol: Map<string, Quote>` for current values.
- `priceHistoryBySymbol: Map<string, number[]>` for sparkline history.
- batched `applyTickBatch` for stream updates.
- separate alert store with persisted rules and runtime dedupe state.

## Consequences

Positive:

- Minimal ceremony with direct action functions.
- Efficient keyed updates and lookups for row render/selectors.
- Easy persistence integration for alerts/preferences.

Tradeoffs:

- Requires disciplined immutable map replacement patterns.
- State shape is app-specific and less opinionated than heavier frameworks.
