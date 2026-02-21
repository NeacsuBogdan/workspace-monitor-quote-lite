import type { SymbolInfo } from "@workspace/shared";
import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import AlertsPanel from "../components/AlertsPanel";
import AlertToasts from "../components/AlertToasts";
import MonitorGrid from "../components/MonitorGrid";
import {
  ALL_METRIC_COLUMNS,
  buildRows,
  filterRows,
  sortRows,
  type MonitorRowEntry,
  type SortColumn,
  type SortState,
  type VisibleMetricColumn
} from "../components/monitorRows";
import QuotePanel from "../components/QuotePanel";
import { useQuoteStream } from "../hooks/useQuoteStream";
import {
  DEFAULT_EXPAND_MODE,
  DEFAULT_SORT_STATE,
  DEFAULT_VISIBLE_COLUMNS,
  createMonitorPreferences,
  hydratePreferencesForSymbols,
  loadMonitorPreferences,
  parseMonitorPreferencesJson,
  saveMonitorPreferences,
  serializeMonitorPreferences,
  type ExpandMode,
  type PreferenceWatchlist
} from "../preferences/monitorPreferences";
import { fetchQuotes, fetchSymbols } from "../lib/api";
import { useQuoteStore } from "../store/quoteStore";

const BASE_SYMBOLS = ["AAPL", "MSFT", "GOOGL", "AMZN", "META", "NVDA", "TSLA", "NFLX"];

const columnLabels: Record<VisibleMetricColumn, string> = {
  last: "Last",
  change: "Chg",
  changePct: "Chg%",
  bid: "Bid",
  ask: "Ask",
  volume: "Volume"
};

function createDefaultWatchlists(symbols: SymbolInfo[]): PreferenceWatchlist[] {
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
  const initialPreferences = useMemo(() => loadMonitorPreferences(), []);
  const [symbols, setSymbols] = useState<SymbolInfo[]>([]);
  const [watchlists, setWatchlists] = useState<PreferenceWatchlist[]>([]);
  const [activeWatchlistId, setActiveWatchlistId] = useState<string>(
    initialPreferences?.activeWatchlistId ?? ""
  );
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState<string>("");
  const [filterText, setFilterText] = useState<string>(initialPreferences?.filterText ?? "");
  const [expandMode, setExpandMode] = useState<ExpandMode>(
    initialPreferences?.expandMode ?? DEFAULT_EXPAND_MODE
  );
  const [sortState, setSortState] = useState<SortState>(
    initialPreferences?.sortState ?? DEFAULT_SORT_STATE
  );
  const [visibleColumns, setVisibleColumns] = useState<VisibleMetricColumn[]>(
    initialPreferences?.visibleColumns ?? DEFAULT_VISIBLE_COLUMNS
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [symbolsLoadError, setSymbolsLoadError] = useState<string | null>(null);
  const [quotesLoadError, setQuotesLoadError] = useState<string | null>(null);
  const [preferencesNotice, setPreferencesNotice] = useState<string | null>(null);
  const [symbolsRetryToken, setSymbolsRetryToken] = useState<number>(0);
  const [quotesRetryToken, setQuotesRetryToken] = useState<number>(0);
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
      setSymbolsLoadError(null);
      setIsLoading(true);
      try {
        const symbolResponse = await fetchSymbols();
        if (cancelled) {
          return;
        }

        setSymbols(symbolResponse);
        const fallbackWatchlists = createDefaultWatchlists(symbolResponse);
        const hydrated = hydratePreferencesForSymbols(
          initialPreferences,
          new Set(symbolResponse.map((item) => item.symbol)),
          fallbackWatchlists
        );

        setWatchlists(hydrated.watchlists);
        setActiveWatchlistId(hydrated.activeWatchlistId);
        setSortState(hydrated.sortState);
        setFilterText(hydrated.filterText);
        setExpandMode(hydrated.expandMode);
        setVisibleColumns(hydrated.visibleColumns);
      } catch (error) {
        if (cancelled) {
          return;
        }
        setSymbolsLoadError(error instanceof Error ? error.message : "Failed to load symbols");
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
  }, [initialPreferences, symbolsRetryToken]);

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
        setQuotesLoadError(null);
        return;
      }

      try {
        setQuotesLoadError(null);
        const quotes = await fetchQuotes(watchlistSymbols);
        if (cancelled) {
          return;
        }
        setSnapshot(quotes);
      } catch (error) {
        if (cancelled) {
          return;
        }
        setQuotesLoadError(error instanceof Error ? error.message : "Failed to load quotes");
      }
    }

    void loadQuotes();
    return () => {
      cancelled = true;
    };
  }, [watchlistSymbols, setSnapshot, quotesRetryToken]);

  useEffect(() => {
    if (watchlistSymbols.length === 0) {
      setSelectedSymbol(null);
      return;
    }

    if (!selectedSymbol || !watchlistSymbols.includes(selectedSymbol)) {
      setSelectedSymbol(watchlistSymbols[0] ?? null);
    }
  }, [watchlistSymbols, selectedSymbol]);

  useEffect(() => {
    if (sortState.column !== "symbol" && !visibleColumns.includes(sortState.column)) {
      setSortState({
        column: "symbol",
        direction: "asc"
      });
    }
  }, [sortState, visibleColumns]);

  useEffect(() => {
    if (watchlists.length === 0) {
      return;
    }

    const preferences = createMonitorPreferences({
      watchlists,
      activeWatchlistId,
      sortState,
      filterText,
      expandMode,
      visibleColumns
    });
    saveMonitorPreferences(preferences);
  }, [watchlists, activeWatchlistId, sortState, filterText, expandMode, visibleColumns]);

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

  const handleToggleColumn = useCallback((column: VisibleMetricColumn) => {
    setVisibleColumns((current) => {
      if (current.includes(column)) {
        const next = current.filter((value) => value !== column);
        return next.length > 0 ? next : current;
      }
      return [...current, column];
    });
  }, []);

  const handleExportPreferences = useCallback(() => {
    if (watchlists.length === 0) {
      setPreferencesNotice("No preferences available to export yet.");
      return;
    }

    const preferences = createMonitorPreferences({
      watchlists,
      activeWatchlistId,
      sortState,
      filterText,
      expandMode,
      visibleColumns
    });

    const blob = new Blob([serializeMonitorPreferences(preferences)], {
      type: "application/json"
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `workspace-monitor-preferences-${new Date().toISOString().slice(0, 10)}.json`;
    anchor.click();
    URL.revokeObjectURL(url);

    setPreferencesNotice("Preferences exported.");
  }, [watchlists, activeWatchlistId, sortState, filterText, expandMode, visibleColumns]);

  const handleImportPreferences = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file) {
        return;
      }

      const rawText = await file.text();
      const parsed = parseMonitorPreferencesJson(rawText);
      if (!parsed) {
        setPreferencesNotice("Invalid preferences file.");
        return;
      }

      if (symbols.length === 0) {
        setPreferencesNotice("Symbols are still loading. Try import again.");
        return;
      }

      const fallbackWatchlists = createDefaultWatchlists(symbols);
      const hydrated = hydratePreferencesForSymbols(
        parsed,
        new Set(symbols.map((item) => item.symbol)),
        fallbackWatchlists
      );

      setWatchlists(hydrated.watchlists);
      setActiveWatchlistId(hydrated.activeWatchlistId);
      setSortState(hydrated.sortState);
      setFilterText(hydrated.filterText);
      setExpandMode(hydrated.expandMode);
      setVisibleColumns(hydrated.visibleColumns);
      setSelectedSymbol(hydrated.watchlists[0]?.symbols[0] ?? null);
      setPreferencesNotice("Preferences imported.");
    },
    [symbols]
  );

  const selectedSymbolInfo = selectedSymbol ? symbolLookup.get(selectedSymbol) : undefined;
  const selectedQuote = selectedSymbol ? quotesBySymbol.get(selectedSymbol) : undefined;
  const selectedHistory = selectedSymbol ? priceHistoryBySymbol.get(selectedSymbol) ?? [] : [];
  const monitorEmptyMessage = useMemo(() => {
    if (watchlists.length === 0) {
      return "No watchlists are available. Retry symbol load or import preferences.";
    }
    if (watchlistSymbols.length === 0) {
      return "This watchlist has no symbols yet. Add symbols from search.";
    }
    return "No rows match the current filter.";
  }, [watchlists.length, watchlistSymbols.length]);

  const hasRenderableContent = watchlists.length > 0;
  const hasNoSymbolsFromBackend = !isLoading && symbols.length === 0 && !symbolsLoadError;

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
      `[perf][render] rows=${visibleRows.length} mode=${expandMode} sort=${sortState.column}:${sortState.direction} filter="${filterText}" in ${elapsed.toFixed(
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
    <main className="monitor-shell" data-testid="monitor-page">
      <header className="top-bar">
        <div>
          <h1>Workspace Monitor + Quote Lite</h1>
          <p>Live monitor stream for selected watchlist symbols.</p>
        </div>
        <div className={`status-chip status-${connectionState}`} data-testid="connection-status">
          {statusLabel}
        </div>
      </header>

      <section className="toolbar">
        <label className="field">
          Watchlist
          <select
            value={activeWatchlist?.id ?? ""}
            onChange={(event) => setActiveWatchlistId(event.target.value)}
            disabled={!hasRenderableContent}
            data-testid="watchlist-select"
          >
            {watchlists.length === 0 ? <option value="">No watchlists</option> : null}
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
              data-testid="search-input"
            />
            <button
              type="button"
              onClick={handleAddSymbol}
              disabled={!activeWatchlist || searchInput.trim().length === 0}
              data-testid="add-symbol-button"
            >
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
            data-testid="filter-input"
          />
        </label>

        <label className="field">
          Demo rows
          <select
            value={expandMode}
            onChange={(event) => setExpandMode(event.target.value as ExpandMode)}
            data-testid="demo-rows-select"
          >
            <option value="watchlist">Watchlist size</option>
            <option value="5000">5,000 rows</option>
            <option value="10000">10,000 rows</option>
          </select>
        </label>
      </section>

      <section className="preferences-bar">
        <div className="field">
          Visible columns
          <div className="column-toggles">
            {ALL_METRIC_COLUMNS.map((column) => (
              <label key={column}>
                <input
                  type="checkbox"
                  checked={visibleColumns.includes(column)}
                  onChange={() => handleToggleColumn(column)}
                  data-testid={`column-toggle-${column}`}
                />
                {columnLabels[column]}
              </label>
            ))}
          </div>
        </div>

        <div className="preferences-actions">
          <button type="button" onClick={handleExportPreferences} data-testid="export-preferences-button">
            Export config JSON
          </button>
          <label className="import-button">
            Import config JSON
            <input
              type="file"
              accept=".json,application/json"
              onChange={handleImportPreferences}
              data-testid="import-preferences-input"
            />
          </label>
        </div>
      </section>

      <p className="loading-banner" data-testid="visible-rows-banner">
        Visible rows: {visibleRows.length}
      </p>
      {preferencesNotice ? (
        <p className="loading-banner" data-testid="preferences-notice-banner">
          {preferencesNotice}
        </p>
      ) : null}
      {symbolsLoadError ? (
        <div className="error-card" data-testid="symbols-error-state">
          <p className="error-banner">{symbolsLoadError}</p>
          <button type="button" onClick={() => setSymbolsRetryToken((value) => value + 1)}>
            Retry symbols load
          </button>
        </div>
      ) : null}
      {quotesLoadError ? (
        <div className="error-card" data-testid="quotes-error-state">
          <p className="error-banner">{quotesLoadError}</p>
          <button type="button" onClick={() => setQuotesRetryToken((value) => value + 1)}>
            Retry quote snapshot
          </button>
        </div>
      ) : null}
      {hasNoSymbolsFromBackend ? (
        <p className="loading-banner" data-testid="symbols-empty-state">
          No symbols were returned by backend.
        </p>
      ) : null}
      {connectionError ? (
        <p className="error-banner" data-testid="connection-error-banner">
          {connectionError}
        </p>
      ) : null}
      {lastMessageTs ? (
        <p className="loading-banner" data-testid="stream-update-banner">
          Last stream update: {new Date(lastMessageTs).toLocaleTimeString()}
        </p>
      ) : null}
      {isLoading ? (
        <p className="loading-banner" data-testid="symbols-loading-banner">
          Loading symbols and snapshot quotes...
        </p>
      ) : null}

      <section className="content-grid" data-testid="content-grid">
        <MonitorGrid
          rows={visibleRows}
          selectedSymbol={selectedSymbol}
          onSelectSymbol={setSelectedSymbol}
          sort={sortState}
          onSortChange={handleSortChange}
          visibleColumns={visibleColumns}
          emptyMessage={monitorEmptyMessage}
        />
        <QuotePanel symbolInfo={selectedSymbolInfo} quote={selectedQuote} history={selectedHistory} />
      </section>

      <AlertsPanel selectedSymbol={selectedSymbol} symbolOptions={watchlistSymbols} />
      <AlertToasts />
    </main>
  );
}

export default MonitorPage;
