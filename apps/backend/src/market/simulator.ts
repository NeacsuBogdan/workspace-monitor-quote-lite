import type { Quote, SymbolInfo } from "@workspace/shared";
import { createSymbolUniverse } from "./symbols.js";

export interface MarketSimulatorOptions {
  symbolCount?: number;
  tickIntervalMs?: number;
  seed?: number;
  now?: () => number;
}

type TickListener = (quotes: Quote[]) => void;

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundTo(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export class MarketDataSimulator {
  private readonly symbols: SymbolInfo[];

  private readonly quoteMap = new Map<string, Quote>();

  private readonly listeners = new Set<TickListener>();

  private readonly tickIntervalMs: number;

  private readonly random: () => number;

  private readonly now: () => number;

  private timer: NodeJS.Timeout | null = null;

  constructor(options: MarketSimulatorOptions = {}) {
    this.symbols = createSymbolUniverse(options.symbolCount ?? 200);
    this.tickIntervalMs = Math.max(10, options.tickIntervalMs ?? 100);
    this.now = options.now ?? (() => Date.now());
    this.random = createSeededRng(options.seed ?? 42);

    for (const symbolInfo of this.symbols) {
      const base = roundTo(10 + this.random() * 190, 2);
      const spread = roundTo(Math.max(0.01, base * 0.0007), 2);
      const ts = this.now();

      this.quoteMap.set(symbolInfo.symbol, {
        symbol: symbolInfo.symbol,
        ts,
        last: base,
        bid: roundTo(base - spread, 2),
        ask: roundTo(base + spread, 2),
        open: base,
        high: base,
        low: base,
        volume: Math.floor(1000 + this.random() * 100_000),
        change: 0,
        changePct: 0
      });
    }
  }

  start(): void {
    if (this.timer) {
      return;
    }

    this.timer = setInterval(() => {
      this.step();
    }, this.tickIntervalMs);
  }

  stop(): void {
    if (!this.timer) {
      return;
    }

    clearInterval(this.timer);
    this.timer = null;
  }

  onTick(listener: TickListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getSymbols(): SymbolInfo[] {
    return this.symbols.map((symbol) => ({ ...symbol }));
  }

  hasSymbol(symbol: string): boolean {
    return this.quoteMap.has(symbol);
  }

  getQuotes(symbols?: readonly string[]): Quote[] {
    if (!symbols || symbols.length === 0) {
      return Array.from(this.quoteMap.values(), (quote) => ({ ...quote }));
    }

    const out: Quote[] = [];
    for (const symbol of symbols) {
      const quote = this.quoteMap.get(symbol);
      if (quote) {
        out.push({ ...quote });
      }
    }
    return out;
  }

  step(): Quote[] {
    const updates: Quote[] = [];
    const ts = this.now();

    for (const symbol of this.symbols) {
      if (this.random() < 0.35) {
        const previous = this.quoteMap.get(symbol.symbol);
        if (!previous) {
          continue;
        }

        const movePct = (this.random() - 0.5) * 0.01;
        const nextLast = roundTo(Math.max(1, previous.last * (1 + movePct)), 2);
        const spread = roundTo(Math.max(0.01, nextLast * 0.0007), 2);
        const nextVolume = previous.volume + Math.floor(100 + this.random() * 5000);
        const nextChange = roundTo(nextLast - previous.open, 2);
        const nextChangePct = roundTo((nextChange / previous.open) * 100, 2);

        const nextQuote: Quote = {
          symbol: previous.symbol,
          ts,
          last: nextLast,
          bid: roundTo(nextLast - spread, 2),
          ask: roundTo(nextLast + spread, 2),
          open: previous.open,
          high: Math.max(previous.high, nextLast),
          low: Math.min(previous.low, nextLast),
          volume: nextVolume,
          change: nextChange,
          changePct: nextChangePct
        };

        this.quoteMap.set(previous.symbol, nextQuote);
        updates.push({ ...nextQuote });
      }
    }

    if (updates.length > 0) {
      for (const listener of this.listeners) {
        listener(updates);
      }
    }

    return updates;
  }
}
