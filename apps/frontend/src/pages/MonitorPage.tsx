import type { SymbolInfo } from "@workspace/shared";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AlertsPanel from "../components/AlertsPanel";
import AlertToasts from "../components/AlertToasts";
import MonitorGrid from "../components/MonitorGrid";
import {
  buildRows,
  filterRows,
  sortRows,
  type MonitorRowEntry,
  type SortColumn,
  type SortState
} from "../components/monitorRows";
import QuotePanel from "../components/QuotePanel";
import { useQuoteStream } from "../hooks/useQuoteStream";
import { fetchQuotes, fetchSymbols } from "../lib/api";
import { useQuoteStore } from "../store/quoteStore";

interface Watchlist {
  id: string;
  name: string;
  symbols: string[];
}

type ExpandMode = "watchlist" | "5000" | "10000";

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

function createDisplayEntries(symbols: string[], mode: ExpandMode): MonitorRowEntry[] {
  if (symbols.length === 0) {
    return [];
  }

  if (mode === "watchlist") {
    return symbols.map((symbol) => ({
      rowId: symbol,
      displaySymbol: symbol,
      baseSymbol: symbol
    }));
  }

  const targetRows = mode === "5000" ? 5000 : 10000;
  const out: MonitorRowEntry[] = [];
  for (let index = 0; index < targetRows; index += 1) {
    const baseSymbol = symbols[index % symbols.length] ?? symbols[0] ?? "AAPL";
    const copyIndex = Math.floor(index / symbols.length);
    const suffix = copyIndex === 0 ? "" : `.${String(copyIndex).padStart(3, "0")}`;

    out.push({
      rowId: `${baseSymbol}-${index}`,
      displaySymbol: `${baseSymbol}${suffix}`,
      baseSymbol
    });
  }

  return out;
}

function MonitorPage(): JSX.Element {
  const [symbols, setSymbols] = useState<SymbolInfo[]>([]);
  const [watchlists, setWatchlists] = useState<Watchlist[]>([]);
  const [activeWatchlistId, setActiveWatchlistId] = useState<string>("core-tech");
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState<string>("");
  const [filterText, setFilterText] = useState<string>("");
  const [expandMode, setExpandMode] = useState<ExpandMode>("watchlist");
  const [sortState, setSortState] = useState<SortState>({
    column: "symbol",
    direction: "asc"
  });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const renderStartRef = useRef(0);

  if (import.meta.env.DEV && typeof performance !== "undefined") {
    renderStartRef.current = performance.now();
  }

  const quotesBySymbol = useQuoteStore((state) => state.quotesBySymbol);
  const priceHistoryBySymbol = useQuoteStore((state) => state.priceHistoryBySymbol);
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

  const displayEntries = useMemo(
    () => createDisplayEntries(watchlistSymbols, expandMode),
    [watchlistSymbols, expandMode]
  );

  const rows = useMemo(
    () => buildRows(displayEntries, symbolLookup, quotesBySymbol),
    [displayEntries, symbolLookup, quotesBySymbol]
  );

  const visibleRows = useMemo(() => {
    const filtered = filterRows(rows, filterText);
    return sortRows(filtered, sortState);
  }, [rows, filterText, sortState]);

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

  const handleSortChange = useCallback((column: SortColumn) => {
    setSortState((current) => {
      if (current.column === column) {
        return {
          column,
          direction: current.direction === "asc" ? "desc" : "asc"
        };
      }

      return {
        column,
        direction: "asc"
      };
    });
  }, []);

  const selectedSymbolInfo = selectedSymbol ? symbolLookup.get(selectedSymbol) : undefined;
  const selectedQuote = selectedSymbol ? quotesBySymbol.get(selectedSymbol) : undefined;
  const selectedHistory = selectedSymbol ? priceHistoryBySymbol.get(selectedSymbol) ?? [] : [];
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

  useEffect(() => {
    if (!import.meta.env.DEV || typeof performance === "undefined") {
      return;
    }

    const elapsed = performance.now() - renderStartRef.current;
    console.debug(
      `[perf][render] rows=${visibleRows.length} mode=${expandMode} sort=${sortState.column}:${sortState.direction} filter=\"${filterText}\" in ${elapsed.toFixed(
        2
      )}ms`
    );
  }, [
    visibleRows.length,
    expandMode,
    sortState.column,
    sortState.direction,
    filterText,
    connectionState,
    lastMessageTs
  ]);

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

        <label className="field">
          Filter rows
          <input
            value={filterText}
            onChange={(event) => setFilterText(event.target.value)}
            placeholder="Filter symbol or company"
          />
        </label>

        <label className="field">
          Demo rows
          <select
            value={expandMode}
            onChange={(event) => setExpandMode(event.target.value as ExpandMode)}
          >
            <option value="watchlist">Watchlist size</option>
            <option value="5000">5,000 rows</option>
            <option value="10000">10,000 rows</option>
          </select>
        </label>
      </section>

      <p className="loading-banner">Visible rows: {visibleRows.length}</p>
      {loadError ? <p className="error-banner">{loadError}</p> : null}
      {connectionError ? <p className="error-banner">{connectionError}</p> : null}
      {lastMessageTs ? (
        <p className="loading-banner">Last stream update: {new Date(lastMessageTs).toLocaleTimeString()}</p>
      ) : null}
      {isLoading ? <p className="loading-banner">Loading symbols and snapshot quotes...</p> : null}

      <section className="content-grid">
        <MonitorGrid
          rows={visibleRows}
          selectedSymbol={selectedSymbol}
          onSelectSymbol={setSelectedSymbol}
          sort={sortState}
          onSortChange={handleSortChange}
        />
        <QuotePanel symbolInfo={selectedSymbolInfo} quote={selectedQuote} history={selectedHistory} />
      </section>

      <AlertsPanel selectedSymbol={selectedSymbol} symbolOptions={watchlistSymbols} />
      <AlertToasts />
    </main>
  );
}

export default MonitorPage;
