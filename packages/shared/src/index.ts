export interface SymbolInfo {
  symbol: string;
  name: string;
  exchange: string;
  currency: string;
}

export interface Quote {
  symbol: string;
  ts: number;
  last: number;
  bid: number;
  ask: number;
  open: number;
  high: number;
  low: number;
  volume: number;
  change: number;
  changePct: number;
}

export type ClientMessage =
  | { type: "subscribe"; symbols: string[] }
  | { type: "unsubscribe"; symbols: string[] };

export type ServerMessage =
  | { type: "tick"; quotes: Quote[] }
  | { type: "hello" }
  | { type: "error"; message: string };