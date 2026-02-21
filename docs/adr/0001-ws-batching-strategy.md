# ADR 0001: WebSocket Batching Strategy

- Status: Accepted
- Date: 2026-02-21

## Context

The market simulator emits frequent quote updates. Pushing every simulator tick directly to every WebSocket client creates avoidable message overhead and increases browser render churn.

## Decision

Use per-connection buffering with a `Map<symbol, Quote>` and flush batched `tick` messages every configured interval (default `200ms`, `WS_BATCH_INTERVAL_MS`).

Implementation details:

- Each connection keeps independent subscriptions.
- Incoming simulator updates are merged by symbol into that connection's pending map.
- On flush, one `tick` message containing all pending quotes is sent.
- Latest quote wins within the same batch window.

## Consequences

Positive:

- Lower message rate and lower JSON serialization overhead.
- Duplicate symbol updates within the window are collapsed.
- Better scalability for multiple clients.

Tradeoffs:

- Adds bounded delivery latency (up to batch interval).
- Requires per-connection memory for pending maps.
