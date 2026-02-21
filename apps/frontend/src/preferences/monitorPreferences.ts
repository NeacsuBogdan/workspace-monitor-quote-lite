import {
  ALL_METRIC_COLUMNS,
  type SortColumn,
  type SortDirection,
  type SortState,
  type VisibleMetricColumn
} from "../components/monitorRows";

export type ExpandMode = "watchlist" | "5000" | "10000";

export interface PreferenceWatchlist {
  id: string;
  name: string;
  symbols: string[];
}

export interface MonitorPreferences {
  version: 1;
  watchlists: PreferenceWatchlist[];
  activeWatchlistId: string;
  sortState: SortState;
  filterText: string;
  expandMode: ExpandMode;
  visibleColumns: VisibleMetricColumn[];
}

export const MONITOR_PREFERENCES_STORAGE_KEY = "workspace-monitor-preferences-v1";

export const DEFAULT_SORT_STATE: SortState = {
  column: "symbol",
  direction: "asc"
};

export const DEFAULT_EXPAND_MODE: ExpandMode = "watchlist";

export const DEFAULT_VISIBLE_COLUMNS: VisibleMetricColumn[] = [...ALL_METRIC_COLUMNS];

const SORT_COLUMNS: SortColumn[] = [
  "symbol",
  "last",
  "change",
  "changePct",
  "bid",
  "ask",
  "volume"
];
const SORT_DIRECTIONS: SortDirection[] = ["asc", "desc"];
const EXPAND_MODES: ExpandMode[] = ["watchlist", "5000", "10000"];

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isSortColumn(value: unknown): value is SortColumn {
  return typeof value === "string" && SORT_COLUMNS.includes(value as SortColumn);
}

function isSortDirection(value: unknown): value is SortDirection {
  return typeof value === "string" && SORT_DIRECTIONS.includes(value as SortDirection);
}

function isExpandMode(value: unknown): value is ExpandMode {
  return typeof value === "string" && EXPAND_MODES.includes(value as ExpandMode);
}

function normalizeVisibleColumns(value: unknown): VisibleMetricColumn[] {
  if (!Array.isArray(value)) {
    return [...DEFAULT_VISIBLE_COLUMNS];
  }

  const allowed = new Set(ALL_METRIC_COLUMNS);
  const out: VisibleMetricColumn[] = [];
  for (const item of value) {
    if (typeof item === "string" && allowed.has(item as VisibleMetricColumn) && !out.includes(item as VisibleMetricColumn)) {
      out.push(item as VisibleMetricColumn);
    }
  }

  if (out.length === 0) {
    return [...DEFAULT_VISIBLE_COLUMNS];
  }
  return out;
}

function normalizeWatchlists(value: unknown): PreferenceWatchlist[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const out: PreferenceWatchlist[] = [];
  for (const item of value) {
    if (!isObject(item)) {
      continue;
    }

    const id = typeof item.id === "string" ? item.id.trim() : "";
    const name = typeof item.name === "string" ? item.name.trim() : "";
    if (!id || !name) {
      continue;
    }

    const symbolsRaw = Array.isArray(item.symbols) ? item.symbols : [];
    const symbols = symbolsRaw
      .filter((symbol): symbol is string => typeof symbol === "string")
      .map((symbol) => symbol.trim().toUpperCase())
      .filter((symbol) => symbol.length > 0);

    out.push({
      id,
      name,
      symbols: [...new Set(symbols)]
    });
  }

  return out;
}

function normalizeSortState(value: unknown): SortState {
  if (!isObject(value)) {
    return { ...DEFAULT_SORT_STATE };
  }

  const column = isSortColumn(value.column) ? value.column : DEFAULT_SORT_STATE.column;
  const direction = isSortDirection(value.direction) ? value.direction : DEFAULT_SORT_STATE.direction;
  return { column, direction };
}

function normalizePreferences(value: unknown): MonitorPreferences | null {
  if (!isObject(value)) {
    return null;
  }

  const watchlists = normalizeWatchlists(value.watchlists);
  const activeWatchlistId =
    typeof value.activeWatchlistId === "string" ? value.activeWatchlistId.trim() : "";
  const filterText = typeof value.filterText === "string" ? value.filterText : "";
  const sortState = normalizeSortState(value.sortState);
  const expandMode = isExpandMode(value.expandMode) ? value.expandMode : DEFAULT_EXPAND_MODE;
  const visibleColumns = normalizeVisibleColumns(value.visibleColumns);

  return {
    version: 1,
    watchlists,
    activeWatchlistId,
    sortState,
    filterText,
    expandMode,
    visibleColumns
  };
}

export function createMonitorPreferences(input: Omit<MonitorPreferences, "version">): MonitorPreferences {
  return {
    version: 1,
    ...input
  };
}

export function serializeMonitorPreferences(preferences: MonitorPreferences): string {
  return JSON.stringify(preferences, null, 2);
}

export function parseMonitorPreferencesJson(rawText: string): MonitorPreferences | null {
  try {
    const parsed = JSON.parse(rawText) as unknown;
    return normalizePreferences(parsed);
  } catch {
    return null;
  }
}

export function loadMonitorPreferences(): MonitorPreferences | null {
  try {
    const raw = localStorage.getItem(MONITOR_PREFERENCES_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    return parseMonitorPreferencesJson(raw);
  } catch {
    return null;
  }
}

export function saveMonitorPreferences(preferences: MonitorPreferences): void {
  try {
    localStorage.setItem(
      MONITOR_PREFERENCES_STORAGE_KEY,
      serializeMonitorPreferences(preferences)
    );
  } catch {
    // Ignore storage errors to keep app functional.
  }
}

export function sanitizeWatchlists(
  inputWatchlists: PreferenceWatchlist[],
  availableSymbols: Set<string>,
  fallbackWatchlists: PreferenceWatchlist[]
): PreferenceWatchlist[] {
  const out: PreferenceWatchlist[] = [];

  for (const watchlist of inputWatchlists) {
    const symbols = watchlist.symbols.filter((symbol) => availableSymbols.has(symbol));
    if (symbols.length === 0) {
      continue;
    }

    out.push({
      id: watchlist.id,
      name: watchlist.name,
      symbols: [...new Set(symbols)]
    });
  }

  if (out.length > 0) {
    return out;
  }

  return fallbackWatchlists.map((watchlist) => ({
    ...watchlist,
    symbols: watchlist.symbols.filter((symbol) => availableSymbols.has(symbol))
  }));
}

export interface HydratedPreferences {
  watchlists: PreferenceWatchlist[];
  activeWatchlistId: string;
  sortState: SortState;
  filterText: string;
  expandMode: ExpandMode;
  visibleColumns: VisibleMetricColumn[];
}

export function hydratePreferencesForSymbols(
  preferences: MonitorPreferences | null,
  availableSymbols: Set<string>,
  fallbackWatchlists: PreferenceWatchlist[]
): HydratedPreferences {
  if (!preferences) {
    return {
      watchlists: fallbackWatchlists,
      activeWatchlistId: fallbackWatchlists[0]?.id ?? "",
      sortState: { ...DEFAULT_SORT_STATE },
      filterText: "",
      expandMode: DEFAULT_EXPAND_MODE,
      visibleColumns: [...DEFAULT_VISIBLE_COLUMNS]
    };
  }

  const watchlists = sanitizeWatchlists(preferences.watchlists, availableSymbols, fallbackWatchlists);
  const activeWatchlistId = watchlists.some((watchlist) => watchlist.id === preferences.activeWatchlistId)
    ? preferences.activeWatchlistId
    : watchlists[0]?.id ?? "";

  return {
    watchlists,
    activeWatchlistId,
    sortState: preferences.sortState,
    filterText: preferences.filterText,
    expandMode: preferences.expandMode,
    visibleColumns: preferences.visibleColumns.length > 0 ? preferences.visibleColumns : [...DEFAULT_VISIBLE_COLUMNS]
  };
}
