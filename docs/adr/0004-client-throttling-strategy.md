# ADR 0004: Client Throttling Strategy

- Status: Accepted
- Date: 2026-02-21

## Context

Even with server batching, frequent WS updates can still trigger excessive client render cycles, especially with large virtualized lists and simultaneous interactions (sort/filter/select/alerts).

## Decision

Throttle client-side application of incoming ticks with a pending map and timed flush (default `120ms`, `UI_THROTTLE_MS`).

Implementation details:

- WebSocket handler stores latest quotes in `pendingQuotesRef` keyed by symbol.
- A single timer flushes pending quotes at throttle cadence.
- Alert evaluation runs on the same flushed batch to stay aligned with UI state.
- Stream heartbeat and reconnect logic remain independent of flush timing.

## Consequences

Positive:

- Caps UI update frequency to roughly 8-9 fps.
- Reduces rerender pressure while preserving recent values.
- Keeps alert checks and UI quote updates coherent.

Tradeoffs:

- Introduces small client-side display lag.
- Rapid oscillations within one window may be collapsed to latest value.
