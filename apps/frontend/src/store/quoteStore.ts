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
  connectionState: ConnectionState;
  connectionError: string | null;
  lastMessageTs: number | null;
  setSnapshot: (quotes: Quote[]) => void;
  applyTickBatch: (quotes: Quote[]) => void;
  setConnectionState: (state: ConnectionState, error?: string | null) => void;
  markMessageActivity: (timestamp: number) => void;
}

export const useQuoteStore = create<QuoteStoreState>((set) => ({
  quotesBySymbol: new Map<string, Quote>(),
  connectionState: "disconnected",
  connectionError: null,
  lastMessageTs: null,
  setSnapshot: (quotes) =>
    set(() => ({
      quotesBySymbol: new Map(quotes.map((quote) => [quote.symbol, quote] as const))
    })),
  applyTickBatch: (quotes) =>
    set((state) => {
      if (quotes.length === 0) {
        return state;
      }

      const nextMap = new Map(state.quotesBySymbol);
      for (const quote of quotes) {
        nextMap.set(quote.symbol, quote);
      }

      return {
        quotesBySymbol: nextMap,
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
