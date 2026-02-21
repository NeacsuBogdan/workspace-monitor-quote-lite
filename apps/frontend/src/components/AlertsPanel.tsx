import { useEffect, useMemo, useState } from "react";
import type { AlertCondition } from "../alerts/alertEngine";
import { useAlertStore } from "../store/alertStore";

interface AlertsPanelProps {
  selectedSymbol: string | null;
  symbolOptions: string[];
}

const conditionOptions: Array<{ value: AlertCondition; label: string }> = [
  { value: "last_gt", label: "last > X" },
  { value: "last_lt", label: "last < X" },
  { value: "change_pct_gt", label: "changePct > X" }
];

function formatHistoryTime(timestamp: number): string {
  return new Date(timestamp).toLocaleTimeString();
}

function AlertsPanel({ selectedSymbol, symbolOptions }: AlertsPanelProps): JSX.Element {
  const rules = useAlertStore((state) => state.rules);
  const history = useAlertStore((state) => state.history);
  const addRule = useAlertStore((state) => state.addRule);
  const removeRule = useAlertStore((state) => state.removeRule);
  const toggleRule = useAlertStore((state) => state.toggleRule);
  const clearHistory = useAlertStore((state) => state.clearHistory);

  const uniqueSymbolOptions = useMemo(() => {
    const set = new Set<string>();
    for (const symbol of symbolOptions) {
      if (symbol.trim().length > 0) {
        set.add(symbol);
      }
    }
    return [...set];
  }, [symbolOptions]);

  const [draftSymbol, setDraftSymbol] = useState<string>("");
  const [draftCondition, setDraftCondition] = useState<AlertCondition>("last_gt");
  const [draftThreshold, setDraftThreshold] = useState<string>("0");

  useEffect(() => {
    if (selectedSymbol && draftSymbol.length === 0) {
      setDraftSymbol(selectedSymbol);
      return;
    }

    if (!draftSymbol && uniqueSymbolOptions[0]) {
      setDraftSymbol(uniqueSymbolOptions[0]);
    }
  }, [selectedSymbol, draftSymbol, uniqueSymbolOptions]);

  function handleCreateRule(): void {
    const threshold = Number.parseFloat(draftThreshold);
    if (!draftSymbol || Number.isNaN(threshold)) {
      return;
    }

    addRule({
      symbol: draftSymbol,
      condition: draftCondition,
      threshold
    });
  }

  return (
    <section className="alerts-panel" data-testid="alerts-panel">
      <header className="alerts-header">
        <h3>Alerts</h3>
        <button type="button" onClick={clearHistory} data-testid="alerts-clear-history-button">
          Clear history
        </button>
      </header>

      <div className="alerts-create">
        <label className="field">
          Symbol
          <select
            value={draftSymbol}
            onChange={(event) => setDraftSymbol(event.target.value)}
            data-testid="alerts-symbol-select"
          >
            {uniqueSymbolOptions.length === 0 ? <option value="">No symbols</option> : null}
            {uniqueSymbolOptions.map((symbol) => (
              <option key={symbol} value={symbol}>
                {symbol}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Condition
          <select
            value={draftCondition}
            onChange={(event) => setDraftCondition(event.target.value as AlertCondition)}
            data-testid="alerts-condition-select"
          >
            {conditionOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Threshold
          <input
            type="number"
            step="0.01"
            value={draftThreshold}
            onChange={(event) => setDraftThreshold(event.target.value)}
            data-testid="alerts-threshold-input"
          />
        </label>
        <button
          type="button"
          className="alerts-add-button"
          onClick={handleCreateRule}
          disabled={uniqueSymbolOptions.length === 0}
          data-testid="alerts-add-button"
        >
          Add alert
        </button>
      </div>

      <div className="alerts-rules">
        <h4>Rules</h4>
        {rules.length === 0 ? (
          <p className="alerts-empty" data-testid="alerts-rules-empty">
            No rules configured.
          </p>
        ) : (
          <ul data-testid="alerts-rules-list">
            {rules.map((rule) => (
              <li key={rule.id}>
                <span>
                  <strong>{rule.symbol}</strong> {conditionOptions.find((item) => item.value === rule.condition)?.label}{" "}
                  {rule.threshold.toFixed(2)}
                </span>
                <div className="alerts-actions">
                  <button type="button" onClick={() => toggleRule(rule.id)} data-testid={`alerts-toggle-${rule.id}`}>
                    {rule.enabled ? "Disable" : "Enable"}
                  </button>
                  <button type="button" onClick={() => removeRule(rule.id)} data-testid={`alerts-remove-${rule.id}`}>
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="alerts-history">
        <h4>History</h4>
        {history.length === 0 ? (
          <p className="alerts-empty" data-testid="alerts-history-empty">
            No alerts triggered yet.
          </p>
        ) : (
          <ul data-testid="alerts-history-list">
            {history.slice(0, 12).map((event) => (
              <li key={event.id} data-testid="alerts-history-item">
                <span>{event.message}</span>
                <time>{formatHistoryTime(event.ts)}</time>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export default AlertsPanel;
