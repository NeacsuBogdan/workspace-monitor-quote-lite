import { memo } from "react";
import type { MonitorRowData } from "./monitorRows";

interface MonitorGridProps {
  rows: MonitorRowData[];
  selectedSymbol: string | null;
  onSelectSymbol: (symbol: string) => void;
}

function formatPrice(value: number | undefined): string {
  if (value === undefined) {
    return "--";
  }
  return value.toFixed(2);
}

function formatSigned(value: number | undefined, suffix = ""): string {
  if (value === undefined) {
    return "--";
  }
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}${suffix}`;
}

function formatVolume(value: number | undefined): string {
  if (value === undefined) {
    return "--";
  }
  return Intl.NumberFormat("en-US").format(value);
}

function getChangeClass(change: number | undefined): string {
  if (change === undefined || change === 0) {
    return "neutral";
  }
  return change > 0 ? "up" : "down";
}

const GridRow = memo(function GridRow({
  row,
  isSelected,
  onSelectSymbol
}: {
  row: MonitorRowData;
  isSelected: boolean;
  onSelectSymbol: (symbol: string) => void;
}) {
  const changeClass = getChangeClass(row.quote?.change);

  return (
    <button
      type="button"
      className={`monitor-row ${isSelected ? "selected" : ""}`}
      onClick={() => onSelectSymbol(row.symbol)}
    >
      <span className="cell symbol">
        <strong>{row.symbol}</strong>
        <small>{row.name}</small>
      </span>
      <span className="cell right">{formatPrice(row.quote?.last)}</span>
      <span className={`cell right ${changeClass}`}>{formatSigned(row.quote?.change)}</span>
      <span className={`cell right ${changeClass}`}>{formatSigned(row.quote?.changePct, "%")}</span>
      <span className="cell right">{formatPrice(row.quote?.bid)}</span>
      <span className="cell right">{formatPrice(row.quote?.ask)}</span>
      <span className="cell right">{formatVolume(row.quote?.volume)}</span>
    </button>
  );
});

function MonitorGrid({ rows, selectedSymbol, onSelectSymbol }: MonitorGridProps): JSX.Element {
  return (
    <section className="grid-shell" aria-label="Monitor grid">
      <header className="monitor-header-row">
        <span className="cell symbol">Symbol</span>
        <span className="cell right">Last</span>
        <span className="cell right">Chg</span>
        <span className="cell right">Chg%</span>
        <span className="cell right">Bid</span>
        <span className="cell right">Ask</span>
        <span className="cell right">Volume</span>
      </header>

      <div className="monitor-grid-body">
        {rows.map((row) => (
          <GridRow
            key={row.symbol}
            row={row}
            isSelected={selectedSymbol === row.symbol}
            onSelectSymbol={onSelectSymbol}
          />
        ))}
      </div>
    </section>
  );
}

export default memo(MonitorGrid);
