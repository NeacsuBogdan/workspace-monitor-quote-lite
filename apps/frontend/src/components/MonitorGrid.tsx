import { memo, type CSSProperties } from "react";
import { FixedSizeList as List, type ListChildComponentProps } from "react-window";
import type { MonitorRowData, SortColumn, SortState } from "./monitorRows";

interface MonitorGridProps {
  rows: MonitorRowData[];
  selectedSymbol: string | null;
  onSelectSymbol: (symbol: string) => void;
  sort: SortState;
  onSortChange: (column: SortColumn) => void;
}

interface RowRenderData {
  rows: MonitorRowData[];
  selectedSymbol: string | null;
  onSelectSymbol: (symbol: string) => void;
}

const ROW_HEIGHT = 46;
const MAX_LIST_HEIGHT = 560;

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

const sortColumns: Array<{ key: SortColumn; label: string; align?: "left" | "right" }> = [
  { key: "symbol", label: "Symbol", align: "left" },
  { key: "last", label: "Last", align: "right" },
  { key: "change", label: "Chg", align: "right" },
  { key: "changePct", label: "Chg%", align: "right" },
  { key: "bid", label: "Bid", align: "right" },
  { key: "ask", label: "Ask", align: "right" },
  { key: "volume", label: "Volume", align: "right" }
];

function getSortIndicator(column: SortColumn, sort: SortState): string {
  if (sort.column !== column) {
    return "";
  }
  return sort.direction === "asc" ? " ↑" : " ↓";
}

const GridRow = memo(function GridRow({
  row,
  isSelected,
  onSelectSymbol,
  style
}: {
  row: MonitorRowData;
  isSelected: boolean;
  onSelectSymbol: (symbol: string) => void;
  style: CSSProperties;
}) {
  const changeClass = getChangeClass(row.quote?.change);

  return (
    <div style={style}>
      <button
        type="button"
        className={`monitor-row ${isSelected ? "selected" : ""}`}
        onClick={() => onSelectSymbol(row.baseSymbol)}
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
    </div>
  );
});

const VirtualRow = memo(function VirtualRow({
  index,
  style,
  data
}: ListChildComponentProps<RowRenderData>) {
  const row = data.rows[index];
  if (!row) {
    return null;
  }

  return (
    <GridRow
      row={row}
      style={style}
      isSelected={data.selectedSymbol === row.baseSymbol}
      onSelectSymbol={data.onSelectSymbol}
    />
  );
});

function MonitorGrid({
  rows,
  selectedSymbol,
  onSelectSymbol,
  sort,
  onSortChange
}: MonitorGridProps): JSX.Element {
  const listHeight = Math.max(ROW_HEIGHT, Math.min(MAX_LIST_HEIGHT, rows.length * ROW_HEIGHT));
  const listData: RowRenderData = {
    rows,
    selectedSymbol,
    onSelectSymbol
  };

  return (
    <section className="grid-shell" aria-label="Monitor grid">
      <header className="monitor-header-row">
        {sortColumns.map((column) => (
          <button
            type="button"
            key={column.key}
            className={`monitor-sort-cell ${column.align === "right" ? "right" : ""}`}
            onClick={() => onSortChange(column.key)}
          >
            {column.label}
            {getSortIndicator(column.key, sort)}
          </button>
        ))}
      </header>

      <div className="monitor-grid-body">
        {rows.length === 0 ? (
          <div className="empty-grid">No rows match the current filter.</div>
        ) : (
          <List
            className="virtual-list"
            height={listHeight}
            itemCount={rows.length}
            itemData={listData}
            itemSize={ROW_HEIGHT}
            overscanCount={12}
            width="100%"
          >
            {VirtualRow}
          </List>
        )}
      </div>
    </section>
  );
}

export default memo(MonitorGrid);
