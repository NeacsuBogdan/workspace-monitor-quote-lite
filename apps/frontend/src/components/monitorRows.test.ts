import { describe, expect, it } from "vitest";
import {
  buildRows,
  filterRows,
  sortRows,
  type MonitorRowEntry,
  type SortState
} from "./monitorRows";

const symbolLookup = new Map([
  ["AAPL", { symbol: "AAPL", name: "Apple Inc.", exchange: "NASDAQ", currency: "USD" }],
  ["MSFT", { symbol: "MSFT", name: "Microsoft Corporation", exchange: "NASDAQ", currency: "USD" }]
]);

const quoteLookup = new Map([
  [
    "AAPL",
    {
      symbol: "AAPL",
      ts: 1,
      last: 100,
      bid: 99,
      ask: 101,
      open: 95,
      high: 102,
      low: 94,
      volume: 1000,
      change: 5,
      changePct: 5.26
    }
  ],
  [
    "MSFT",
    {
      symbol: "MSFT",
      ts: 1,
      last: 200,
      bid: 199,
      ask: 201,
      open: 198,
      high: 205,
      low: 197,
      volume: 500,
      change: 2,
      changePct: 1.01
    }
  ]
]);

describe("monitorRows helpers", () => {
  const entries: MonitorRowEntry[] = [
    { rowId: "AAPL-0", displaySymbol: "AAPL", baseSymbol: "AAPL" },
    { rowId: "MSFT-0", displaySymbol: "MSFT", baseSymbol: "MSFT" }
  ];

  it("builds row data from display entries", () => {
    const rows = buildRows(entries, symbolLookup, quoteLookup);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      rowId: "AAPL-0",
      symbol: "AAPL",
      baseSymbol: "AAPL",
      name: "Apple Inc."
    });
  });

  it("filters rows by symbol or company name", () => {
    const rows = buildRows(entries, symbolLookup, quoteLookup);
    expect(filterRows(rows, "micr")).toHaveLength(1);
    expect(filterRows(rows, "AAPL")).toHaveLength(1);
  });

  it("sorts rows by selected numeric column", () => {
    const rows = buildRows(entries, symbolLookup, quoteLookup);
    const sort: SortState = {
      column: "last",
      direction: "desc"
    };

    const sorted = sortRows(rows, sort);
    expect(sorted[0]?.baseSymbol).toBe("MSFT");
    expect(sorted[1]?.baseSymbol).toBe("AAPL");
  });
});
