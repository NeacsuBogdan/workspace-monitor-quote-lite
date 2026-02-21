import type { SymbolInfo } from "@workspace/shared";

const COMMON_SYMBOLS: Array<[string, string]> = [
  ["AAPL", "Apple Inc."],
  ["MSFT", "Microsoft Corporation"],
  ["GOOGL", "Alphabet Inc."],
  ["AMZN", "Amazon.com Inc."],
  ["META", "Meta Platforms Inc."],
  ["NVDA", "NVIDIA Corporation"],
  ["TSLA", "Tesla Inc."],
  ["NFLX", "Netflix Inc."],
  ["AMD", "Advanced Micro Devices Inc."],
  ["INTC", "Intel Corporation"],
  ["ORCL", "Oracle Corporation"],
  ["IBM", "International Business Machines Corporation"],
  ["CSCO", "Cisco Systems Inc."],
  ["ADBE", "Adobe Inc."],
  ["CRM", "Salesforce Inc."],
  ["UBER", "Uber Technologies Inc."],
  ["SNOW", "Snowflake Inc."],
  ["SHOP", "Shopify Inc."],
  ["PYPL", "PayPal Holdings Inc."],
  ["SQ", "Block Inc."]
];

const EXCHANGES = ["NASDAQ", "NYSE", "LSE", "XETRA", "TSX"];

export function createSymbolUniverse(count: number): SymbolInfo[] {
  const safeCount = Math.max(1, count);
  const out: SymbolInfo[] = [];

  for (let idx = 0; idx < safeCount; idx += 1) {
    const common = COMMON_SYMBOLS[idx];
    const exchange = EXCHANGES[idx % EXCHANGES.length] ?? "NASDAQ";

    if (common) {
      out.push({
        symbol: common[0],
        name: common[1],
        exchange,
        currency: "USD"
      });
      continue;
    }

    const serial = String(idx - COMMON_SYMBOLS.length + 1).padStart(4, "0");
    out.push({
      symbol: `SYM${serial}`,
      name: `Synthetic Corp ${serial}`,
      exchange,
      currency: "USD"
    });
  }

  return out;
}
