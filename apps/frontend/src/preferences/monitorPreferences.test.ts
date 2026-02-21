import { describe, expect, it } from "vitest";
import {
  DEFAULT_EXPAND_MODE,
  DEFAULT_SORT_STATE,
  DEFAULT_VISIBLE_COLUMNS,
  createMonitorPreferences,
  hydratePreferencesForSymbols,
  parseMonitorPreferencesJson,
  serializeMonitorPreferences
} from "./monitorPreferences";

describe("monitorPreferences helpers", () => {
  it("serializes and parses preferences", () => {
    const preferences = createMonitorPreferences({
      watchlists: [{ id: "w1", name: "List", symbols: ["AAPL"] }],
      activeWatchlistId: "w1",
      sortState: { column: "last", direction: "desc" },
      filterText: "apple",
      expandMode: "5000",
      visibleColumns: ["last", "volume"]
    });

    const json = serializeMonitorPreferences(preferences);
    const parsed = parseMonitorPreferencesJson(json);
    expect(parsed).not.toBeNull();
    expect(parsed?.activeWatchlistId).toBe("w1");
    expect(parsed?.sortState.column).toBe("last");
    expect(parsed?.visibleColumns).toEqual(["last", "volume"]);
  });

  it("hydrates with fallback when preferences are missing", () => {
    const fallback = [{ id: "core", name: "Core", symbols: ["AAPL", "MSFT"] }];
    const hydrated = hydratePreferencesForSymbols(null, new Set(["AAPL", "MSFT"]), fallback);

    expect(hydrated.watchlists).toEqual(fallback);
    expect(hydrated.activeWatchlistId).toBe("core");
    expect(hydrated.sortState).toEqual(DEFAULT_SORT_STATE);
    expect(hydrated.expandMode).toBe(DEFAULT_EXPAND_MODE);
    expect(hydrated.visibleColumns).toEqual(DEFAULT_VISIBLE_COLUMNS);
  });

  it("sanitizes imported watchlists against available symbols", () => {
    const parsed = parseMonitorPreferencesJson(
      JSON.stringify({
        version: 1,
        watchlists: [{ id: "x", name: "Imported", symbols: ["AAPL", "UNKNOWN"] }],
        activeWatchlistId: "x",
        sortState: { column: "ask", direction: "asc" },
        filterText: "",
        expandMode: "10000",
        visibleColumns: ["ask", "volume"]
      })
    );

    const fallback = [{ id: "fallback", name: "Fallback", symbols: ["MSFT"] }];
    const hydrated = hydratePreferencesForSymbols(parsed, new Set(["AAPL", "MSFT"]), fallback);

    expect(hydrated.watchlists[0]?.symbols).toEqual(["AAPL"]);
    expect(hydrated.activeWatchlistId).toBe("x");
  });
});
