import type { Quote, SymbolInfo } from "@workspace/shared";

interface QuotePanelProps {
  symbolInfo: SymbolInfo | undefined;
  quote: Quote | undefined;
}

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

function QuotePanel({ symbolInfo, quote }: QuotePanelProps): JSX.Element {
  if (!symbolInfo) {
    return (
      <aside className="quote-panel empty">
        <h2>Quote Panel</h2>
        <p>Select a symbol in the monitor to view details.</p>
      </aside>
    );
  }

  return (
    <aside className="quote-panel">
      <h2>{symbolInfo.symbol}</h2>
      <p className="subtitle">{symbolInfo.name}</p>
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
      <p className="updated-time">Last updated: {formatTime(quote?.ts)}</p>
    </aside>
  );
}

export default QuotePanel;
