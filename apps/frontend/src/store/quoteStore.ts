import type { Quote } from "@workspace/shared";
import { create } from "zustand";

export type ConnectionState =
  | "disconnected"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "error";

interface QuoteStoreState {
  quotesBySymbol: Map<string, Quote>;
  priceHistoryBySymbol: Map<string, number[]>;
  connectionState: ConnectionState;
  connectionError: string | null;
  lastMessageTs: number | null;
  setSnapshot: (quotes: Quote[]) => void;
  applyTickBatch: (quotes: Quote[]) => void;
  setConnectionState: (state: ConnectionState, error?: string | null) => void;
  markMessageActivity: (timestamp: number) => void;
}

const HISTORY_LIMIT = 80;

function appendPrice(history: number[] | undefined, nextPrice: number): number[] {
  const next = history ? [...history, nextPrice] : [nextPrice];
  if (next.length <= HISTORY_LIMIT) {
    return next;
  }
  return next.slice(next.length - HISTORY_LIMIT);
}

export const useQuoteStore = create<QuoteStoreState>((set) => ({
  quotesBySymbol: new Map<string, Quote>(),
  priceHistoryBySymbol: new Map<string, number[]>(),
  connectionState: "disconnected",
  connectionError: null,
  lastMessageTs: null,
  setSnapshot: (quotes) =>
    set(() => {
      const quoteMap = new Map<string, Quote>();
      const historyMap = new Map<string, number[]>();

      for (const quote of quotes) {
        quoteMap.set(quote.symbol, quote);
        historyMap.set(quote.symbol, appendPrice(undefined, quote.last));
      }

      return {
        quotesBySymbol: quoteMap,
        priceHistoryBySymbol: historyMap
      };
    }),
  applyTickBatch: (quotes) =>
    set((state) => {
      if (quotes.length === 0) {
        return state;
      }

      const nextMap = new Map(state.quotesBySymbol);
      const nextHistoryMap = new Map(state.priceHistoryBySymbol);
      for (const quote of quotes) {
        nextMap.set(quote.symbol, quote);
        nextHistoryMap.set(
          quote.symbol,
          appendPrice(nextHistoryMap.get(quote.symbol), quote.last)
        );
      }

      return {
        quotesBySymbol: nextMap,
        priceHistoryBySymbol: nextHistoryMap,
        lastMessageTs: Date.now()
      };
    }),
  setConnectionState: (connectionState, connectionError = null) =>
    set(() => ({
      connectionState,
      connectionError
    })),
  markMessageActivity: (lastMessageTs) =>
    set(() => ({
      lastMessageTs
    }))
}));
