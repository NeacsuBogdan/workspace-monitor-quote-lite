# ADR 0003: Grid Virtualization Strategy

- Status: Accepted
- Date: 2026-02-21

## Context

Monitor workloads include demo row counts up to 5,000-10,000 rows with continuous quote updates. Rendering all rows causes unnecessary DOM cost and degrades scroll/update smoothness.

## Decision

Use `react-window` (`FixedSizeList`) for row virtualization in the monitor grid.

Implementation details:

- Fixed row height (`46px`) for simple, fast virtualization math.
- Moderate overscan (`12`) to balance scroll smoothness and DOM size.
- Row components are memoized to reduce avoidable rerenders.
- Selection/sort/filter are applied before feeding visible rows to the virtual list.

## Consequences

Positive:

- Stable scroll performance at large row counts.
- Lower memory and layout cost compared to full rendering.
- Works well with batched state updates.

Tradeoffs:

- Fixed-size rows reduce layout flexibility.
- Requires careful key/row identity handling for correctness.
