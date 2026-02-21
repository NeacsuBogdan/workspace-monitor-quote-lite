import type { Quote, SymbolInfo } from "@workspace/shared";

export interface MonitorRowData {
  symbol: string;
  name: string;
  quote: Quote | undefined;
}

export function buildRows(
  symbols: string[],
  symbolLookup: Map<string, SymbolInfo>,
  quoteLookup: Map<string, Quote>
): MonitorRowData[] {
  return symbols.map((symbol) => {
    const info = symbolLookup.get(symbol);
    return {
      symbol,
      name: info?.name ?? "Unknown",
      quote: quoteLookup.get(symbol)
    };
  });
}
