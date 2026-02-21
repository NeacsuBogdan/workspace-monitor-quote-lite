import type { Quote, SymbolInfo } from "@workspace/shared";

export interface MonitorRowEntry {
  rowId: string;
  displaySymbol: string;
  baseSymbol: string;
}

export interface MonitorRowData {
  rowId: string;
  symbol: string;
  baseSymbol: string;
  name: string;
  quote: Quote | undefined;
}

export type SortColumn = "symbol" | "last" | "change" | "changePct" | "bid" | "ask" | "volume";
export type SortDirection = "asc" | "desc";
export type VisibleMetricColumn = Exclude<SortColumn, "symbol">;

export interface SortState {
  column: SortColumn;
  direction: SortDirection;
}

export const ALL_METRIC_COLUMNS: VisibleMetricColumn[] = [
  "last",
  "change",
  "changePct",
  "bid",
  "ask",
  "volume"
];

export function buildRows(
  entries: MonitorRowEntry[],
  symbolLookup: Map<string, SymbolInfo>,
  quoteLookup: Map<string, Quote>
): MonitorRowData[] {
  return entries.map((entry) => {
    const info = symbolLookup.get(entry.baseSymbol);
    return {
      rowId: entry.rowId,
      symbol: entry.displaySymbol,
      baseSymbol: entry.baseSymbol,
      name: info?.name ?? "Unknown",
      quote: quoteLookup.get(entry.baseSymbol)
    };
  });
}

function compareNumbers(left: number | undefined, right: number | undefined): number {
  const a = left ?? Number.NEGATIVE_INFINITY;
  const b = right ?? Number.NEGATIVE_INFINITY;
  return a - b;
}

export function filterRows(rows: MonitorRowData[], filterText: string): MonitorRowData[] {
  const term = filterText.trim().toLowerCase();
  if (term.length === 0) {
    return rows;
  }

  return rows.filter((row) => {
    return (
      row.symbol.toLowerCase().includes(term) ||
      row.baseSymbol.toLowerCase().includes(term) ||
      row.name.toLowerCase().includes(term)
    );
  });
}

export function sortRows(rows: MonitorRowData[], sort: SortState): MonitorRowData[] {
  const directionMultiplier = sort.direction === "asc" ? 1 : -1;
  const copy = [...rows];

  copy.sort((left, right) => {
    let result = 0;

    switch (sort.column) {
      case "symbol":
        result = left.symbol.localeCompare(right.symbol);
        break;
      case "last":
        result = compareNumbers(left.quote?.last, right.quote?.last);
        break;
      case "change":
        result = compareNumbers(left.quote?.change, right.quote?.change);
        break;
      case "changePct":
        result = compareNumbers(left.quote?.changePct, right.quote?.changePct);
        break;
      case "bid":
        result = compareNumbers(left.quote?.bid, right.quote?.bid);
        break;
      case "ask":
        result = compareNumbers(left.quote?.ask, right.quote?.ask);
        break;
      case "volume":
        result = compareNumbers(left.quote?.volume, right.quote?.volume);
        break;
      default:
        result = 0;
    }

    if (result === 0) {
      return left.rowId.localeCompare(right.rowId) * directionMultiplier;
    }

    return result * directionMultiplier;
  });

  return copy;
}
