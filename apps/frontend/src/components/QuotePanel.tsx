import type { Quote, SymbolInfo } from "@workspace/shared";
import { useEffect, useMemo, useState } from "react";

interface QuotePanelProps {
  symbolInfo: SymbolInfo | undefined;
  quote: Quote | undefined;
  history: number[];
}

const STALE_THRESHOLD_MS = 8000;

function formatTime(timestamp: number | undefined): string {
  if (!timestamp) {
    return "--";
  }
  return new Date(timestamp).toLocaleTimeString();
}

function formatPrice(price: number | undefined): string {
  if (price === undefined) {
    return "--";
  }
  return price.toFixed(2);
}

function formatAge(timestamp: number | undefined, nowTs: number): string {
  if (!timestamp) {
    return "--";
  }
  const ageSeconds = Math.max(0, Math.floor((nowTs - timestamp) / 1000));
  return `${ageSeconds}s ago`;
}

function Sparkline({ values }: { values: number[] }): JSX.Element {
  if (values.length < 2) {
    return <div className="sparkline-empty">Waiting for enough ticks to draw sparkline.</div>;
  }

  const width = 280;
  const height = 84;
  const padding = 8;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = Math.max(0.0001, max - min);
  const last = values[values.length - 1] ?? values[0] ?? 0;
  const first = values[0] ?? last;
  const directionClass = last >= first ? "up" : "down";

  const points = values
    .map((value, index) => {
      const x = padding + (index / (values.length - 1)) * (width - padding * 2);
      const y = padding + ((max - value) / range) * (height - padding * 2);
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <svg className={`sparkline ${directionClass}`} viewBox={`0 0 ${width} ${height}`} role="img">
      <polyline className="sparkline-line" points={points} />
    </svg>
  );
}

function QuotePanel({ symbolInfo, quote, history }: QuotePanelProps): JSX.Element {
  const [nowTs, setNowTs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowTs(Date.now());
    }, 1000);
    return () => {
      window.clearInterval(timer);
    };
  }, []);

  const isStale = useMemo(() => {
    if (!quote?.ts) {
      return true;
    }
    return nowTs - quote.ts > STALE_THRESHOLD_MS;
  }, [nowTs, quote?.ts]);

  if (!symbolInfo) {
    return (
      <aside className="quote-panel empty" data-testid="quote-panel-empty">
        <h2>Quote Panel</h2>
        <p>Select a symbol in the monitor to view details.</p>
      </aside>
    );
  }

  return (
    <aside className="quote-panel" data-testid="quote-panel">
      <div className="quote-header">
        <div>
          <h2 data-testid="quote-symbol">{symbolInfo.symbol}</h2>
          <p className="subtitle">{symbolInfo.name}</p>
        </div>
        <span className={`quote-freshness ${isStale ? "stale" : "fresh"}`} data-testid="quote-freshness">
          {isStale ? "Stale" : "Fresh"}
        </span>
      </div>

      <div className="sparkline-shell">
        <Sparkline values={history} />
      </div>

      <dl className="quote-metrics">
        <div>
          <dt>Last</dt>
          <dd>{formatPrice(quote?.last)}</dd>
        </div>
        <div>
          <dt>Bid</dt>
          <dd>{formatPrice(quote?.bid)}</dd>
        </div>
        <div>
          <dt>Ask</dt>
          <dd>{formatPrice(quote?.ask)}</dd>
        </div>
        <div>
          <dt>Open</dt>
          <dd>{formatPrice(quote?.open)}</dd>
        </div>
        <div>
          <dt>High</dt>
          <dd>{formatPrice(quote?.high)}</dd>
        </div>
        <div>
          <dt>Low</dt>
          <dd>{formatPrice(quote?.low)}</dd>
        </div>
      </dl>
      <p className="placeholder-note">Streaming updates active. Panel values follow live monitor ticks.</p>
      <p className="updated-time" data-testid="quote-updated-time">
        Last updated: {formatTime(quote?.ts)} ({formatAge(quote?.ts, nowTs)})
      </p>
    </aside>
  );
}

export default QuotePanel;
