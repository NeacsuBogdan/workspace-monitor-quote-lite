import type { SymbolInfo } from "@workspace/shared";
import { useCallback, useEffect, useMemo, useState } from "react";
import MonitorGrid from "../components/MonitorGrid";
import { buildRows } from "../components/monitorRows";
import QuotePanel from "../components/QuotePanel";
import { useQuoteStream } from "../hooks/useQuoteStream";
import { fetchQuotes, fetchSymbols } from "../lib/api";
import { useQuoteStore } from "../store/quoteStore";

interface Watchlist {
  id: string;
  name: string;
  symbols: string[];
}

const BASE_SYMBOLS = ["AAPL", "MSFT", "GOOGL", "AMZN", "META", "NVDA", "TSLA", "NFLX"];

function createDefaultWatchlists(symbols: SymbolInfo[]): Watchlist[] {
  const symbolSet = new Set(symbols.map((item) => item.symbol));
  const core = BASE_SYMBOLS.filter((symbol) => symbolSet.has(symbol));
  const fallback = symbols.slice(0, 8).map((item) => item.symbol);
  const coreSymbols = core.length > 0 ? core : fallback;
  const liquidSymbols = symbols.slice(0, 25).map((item) => item.symbol);

  return [
    {
      id: "core-tech",
      name: "Core Tech",
      symbols: coreSymbols
    },
    {
      id: "liquid-25",
      name: "Liquid 25",
      symbols: liquidSymbols
    }
  ];
}

function normalizeSymbol(value: string): string {
  return value.trim().toUpperCase();
}

function MonitorPage(): JSX.Element {
  const [symbols, setSymbols] = useState<SymbolInfo[]>([]);
  const [watchlists, setWatchlists] = useState<Watchlist[]>([]);
  const [activeWatchlistId, setActiveWatchlistId] = useState<string>("core-tech");
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const quotesBySymbol = useQuoteStore((state) => state.quotesBySymbol);
  const setSnapshot = useQuoteStore((state) => state.setSnapshot);
  const connectionState = useQuoteStore((state) => state.connectionState);
  const connectionError = useQuoteStore((state) => state.connectionError);
  const lastMessageTs = useQuoteStore((state) => state.lastMessageTs);

  useEffect(() => {
    let cancelled = false;

    async function loadSymbols(): Promise<void> {
      try {
        const symbolResponse = await fetchSymbols();
        if (cancelled) {
          return;
        }

        setSymbols(symbolResponse);
        const defaults = createDefaultWatchlists(symbolResponse);
        setWatchlists(defaults);
        setActiveWatchlistId(defaults[0]?.id ?? "");
      } catch (error) {
        if (cancelled) {
          return;
        }
        setLoadError(error instanceof Error ? error.message : "Failed to load symbols");
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadSymbols();
    return () => {
      cancelled = true;
    };
  }, []);

  const symbolLookup = useMemo(
    () => new Map(symbols.map((symbol) => [symbol.symbol, symbol] as const)),
    [symbols]
  );

  const activeWatchlist = useMemo(
    () => watchlists.find((watchlist) => watchlist.id === activeWatchlistId) ?? watchlists[0] ?? null,
    [watchlists, activeWatchlistId]
  );

  const watchlistSymbols = useMemo(() => activeWatchlist?.symbols ?? [], [activeWatchlist]);
  useQuoteStream(watchlistSymbols);

  useEffect(() => {
    let cancelled = false;

    async function loadQuotes(): Promise<void> {
      if (watchlistSymbols.length === 0) {
        setSnapshot([]);
        return;
      }

      try {
        const quotes = await fetchQuotes(watchlistSymbols);
        if (cancelled) {
          return;
        }
        setSnapshot(quotes);
        setLoadError(null);
      } catch (error) {
        if (cancelled) {
          return;
        }
        setLoadError(error instanceof Error ? error.message : "Failed to load quotes");
      }
    }

    void loadQuotes();
    return () => {
      cancelled = true;
    };
  }, [watchlistSymbols, setSnapshot]);

  useEffect(() => {
    if (watchlistSymbols.length === 0) {
      setSelectedSymbol(null);
      return;
    }

    if (!selectedSymbol || !watchlistSymbols.includes(selectedSymbol)) {
      setSelectedSymbol(watchlistSymbols[0] ?? null);
    }
  }, [watchlistSymbols, selectedSymbol]);

  const rows = useMemo(
    () => buildRows(watchlistSymbols, symbolLookup, quotesBySymbol),
    [watchlistSymbols, symbolLookup, quotesBySymbol]
  );

  const filteredSearchResults = useMemo(() => {
    const term = searchInput.trim().toLowerCase();
    if (term.length === 0) {
      return [];
    }

    return symbols
      .filter((item) => {
        return item.symbol.toLowerCase().includes(term) || item.name.toLowerCase().includes(term);
      })
      .slice(0, 8);
  }, [symbols, searchInput]);

  const handleAddSymbol = useCallback(() => {
    const symbol = normalizeSymbol(searchInput);
    if (!symbol || !activeWatchlist || !symbolLookup.has(symbol)) {
      return;
    }

    setWatchlists((current) =>
      current.map((watchlist) => {
        if (watchlist.id !== activeWatchlist.id) {
          return watchlist;
        }

        if (watchlist.symbols.includes(symbol)) {
          return watchlist;
        }

        return {
          ...watchlist,
          symbols: [...watchlist.symbols, symbol]
        };
      })
    );

    setSearchInput("");
    setSelectedSymbol(symbol);
  }, [activeWatchlist, searchInput, symbolLookup]);

  const selectedSymbolInfo = selectedSymbol ? symbolLookup.get(selectedSymbol) : undefined;
  const selectedQuote = selectedSymbol ? quotesBySymbol.get(selectedSymbol) : undefined;
  const statusLabel = useMemo(() => {
    if (connectionState === "connected") {
      return "Live";
    }
    if (connectionState === "connecting") {
      return "Connecting";
    }
    if (connectionState === "reconnecting") {
      return "Reconnecting";
    }
    if (connectionState === "error") {
      return "Error";
    }
    return "Disconnected";
  }, [connectionState]);

  return (
    <main className="monitor-shell">
      <header className="top-bar">
        <div>
          <h1>Workspace Monitor + Quote Lite</h1>
          <p>Live monitor stream for selected watchlist symbols.</p>
        </div>
        <div className={`status-chip status-${connectionState}`}>{statusLabel}</div>
      </header>

      <section className="toolbar">
        <label className="field">
          Watchlist
          <select
            value={activeWatchlist?.id ?? ""}
            onChange={(event) => setActiveWatchlistId(event.target.value)}
          >
            {watchlists.map((watchlist) => (
              <option key={watchlist.id} value={watchlist.id}>
                {watchlist.name}
              </option>
            ))}
          </select>
        </label>

        <label className="field grow">
          Search + add symbol
          <div className="search-row">
            <input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Type symbol or company name"
              list="symbol-suggestions"
            />
            <button type="button" onClick={handleAddSymbol}>
              Add
            </button>
          </div>
          <datalist id="symbol-suggestions">
            {filteredSearchResults.map((item) => (
              <option key={item.symbol} value={item.symbol}>
                {item.name}
              </option>
            ))}
          </datalist>
        </label>
      </section>

      {loadError ? <p className="error-banner">{loadError}</p> : null}
      {connectionError ? <p className="error-banner">{connectionError}</p> : null}
      {lastMessageTs ? (
        <p className="loading-banner">Last stream update: {new Date(lastMessageTs).toLocaleTimeString()}</p>
      ) : null}
      {isLoading ? <p className="loading-banner">Loading symbols and snapshot quotes...</p> : null}

      <section className="content-grid">
        <MonitorGrid
          rows={rows}
          selectedSymbol={selectedSymbol}
          onSelectSymbol={setSelectedSymbol}
        />
        <QuotePanel symbolInfo={selectedSymbolInfo} quote={selectedQuote} />
      </section>
    </main>
  );
}

export default MonitorPage;
