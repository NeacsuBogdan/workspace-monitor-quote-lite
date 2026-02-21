import { memo, type CSSProperties } from "react";
import { FixedSizeList as List, type ListChildComponentProps } from "react-window";
import type { MonitorRowData, SortColumn, SortState, VisibleMetricColumn } from "./monitorRows";

interface MonitorGridProps {
  rows: MonitorRowData[];
  selectedSymbol: string | null;
  onSelectSymbol: (symbol: string) => void;
  sort: SortState;
  onSortChange: (column: SortColumn) => void;
  visibleColumns: VisibleMetricColumn[];
  emptyMessage?: string;
}

interface RowRenderData {
  rows: MonitorRowData[];
  selectedSymbol: string | null;
  onSelectSymbol: (symbol: string) => void;
  visibleColumns: VisibleMetricColumn[];
  gridTemplate: string;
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

const sortColumns: Record<SortColumn, { label: string; align: "left" | "right" }> = {
  symbol: { label: "Symbol", align: "left" },
  last: { label: "Last", align: "right" },
  change: { label: "Chg", align: "right" },
  changePct: { label: "Chg%", align: "right" },
  bid: { label: "Bid", align: "right" },
  ask: { label: "Ask", align: "right" },
  volume: { label: "Volume", align: "right" }
};

function getGridTemplate(activeColumns: SortColumn[]): string {
  const templateColumns: string[] = [];
  for (const column of activeColumns) {
    if (column === "symbol") {
      templateColumns.push("minmax(180px, 1.6fr)");
    } else if (column === "volume") {
      templateColumns.push("minmax(110px, 1fr)");
    } else {
      templateColumns.push("minmax(70px, 0.8fr)");
    }
  }

  return templateColumns.join(" ");
}

function getSortIndicator(column: SortColumn, sort: SortState): string {
  if (sort.column !== column) {
    return "";
  }
  return sort.direction === "asc" ? " ^" : " v";
}

const GridRow = memo(function GridRow({
  row,
  isSelected,
  onSelectSymbol,
  style,
  visibleColumns,
  gridTemplate
}: {
  row: MonitorRowData;
  isSelected: boolean;
  onSelectSymbol: (symbol: string) => void;
  style: CSSProperties;
  visibleColumns: VisibleMetricColumn[];
  gridTemplate: string;
}) {
  const changeClass = getChangeClass(row.quote?.change);

  return (
    <div style={style}>
      <button
        type="button"
        className={`monitor-row ${isSelected ? "selected" : ""}`}
        onClick={() => onSelectSymbol(row.baseSymbol)}
        style={{ gridTemplateColumns: gridTemplate }}
        data-testid={`monitor-row-${row.baseSymbol}`}
      >
        <span className="cell symbol">
          <strong>{row.symbol}</strong>
          <small>{row.name}</small>
        </span>
        {visibleColumns.map((column) => {
          if (column === "last") {
            return (
              <span key={column} className="cell right">
                {formatPrice(row.quote?.last)}
              </span>
            );
          }

          if (column === "change") {
            return (
              <span key={column} className={`cell right ${changeClass}`}>
                {formatSigned(row.quote?.change)}
              </span>
            );
          }

          if (column === "changePct") {
            return (
              <span key={column} className={`cell right ${changeClass}`}>
                {formatSigned(row.quote?.changePct, "%")}
              </span>
            );
          }

          if (column === "bid") {
            return (
              <span key={column} className="cell right">
                {formatPrice(row.quote?.bid)}
              </span>
            );
          }

          if (column === "ask") {
            return (
              <span key={column} className="cell right">
                {formatPrice(row.quote?.ask)}
              </span>
            );
          }

          return (
            <span key={column} className="cell right">
              {formatVolume(row.quote?.volume)}
            </span>
          );
        })}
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
      visibleColumns={data.visibleColumns}
      gridTemplate={data.gridTemplate}
    />
  );
});

function MonitorGrid({
  rows,
  selectedSymbol,
  onSelectSymbol,
  sort,
  onSortChange,
  visibleColumns,
  emptyMessage
}: MonitorGridProps): JSX.Element {
  const listHeight = Math.max(ROW_HEIGHT, Math.min(MAX_LIST_HEIGHT, rows.length * ROW_HEIGHT));
  const activeColumns = ["symbol", ...visibleColumns] as SortColumn[];
  const gridTemplate = getGridTemplate(activeColumns);
  const listData: RowRenderData = {
    rows,
    selectedSymbol,
    onSelectSymbol,
    visibleColumns,
    gridTemplate
  };

  return (
    <section className="grid-shell" aria-label="Monitor grid">
      <header className="monitor-header-row" style={{ gridTemplateColumns: gridTemplate }}>
        {activeColumns.map((column) => (
          <button
            type="button"
            key={column}
            className={`monitor-sort-cell ${sortColumns[column].align === "right" ? "right" : ""}`}
            onClick={() => onSortChange(column)}
          >
            {sortColumns[column].label}
            {getSortIndicator(column, sort)}
          </button>
        ))}
      </header>

      <div className="monitor-grid-body">
        {rows.length === 0 ? (
          <div className="empty-grid" data-testid="monitor-empty-state">
            {emptyMessage ?? "No rows match the current filter."}
          </div>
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
