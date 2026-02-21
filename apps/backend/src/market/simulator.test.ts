import { describe, expect, it, vi } from "vitest";
import { MarketDataSimulator } from "./simulator.js";

describe("MarketDataSimulator", () => {
  it("creates a configurable symbol universe", () => {
    const simulator = new MarketDataSimulator({
      symbolCount: 5,
      seed: 1
    });

    const symbols = simulator.getSymbols();
    const quotes = simulator.getQuotes();

    expect(symbols).toHaveLength(5);
    expect(quotes).toHaveLength(5);
    expect(quotes[0]).toMatchObject({
      symbol: symbols[0]?.symbol
    });
  });

  it("produces quote updates with expected invariants", () => {
    let now = 1_700_000_000_000;
    const simulator = new MarketDataSimulator({
      symbolCount: 100,
      seed: 2,
      now: () => {
        now += 100;
        return now;
      }
    });

    const updates = simulator.step();
    expect(updates.length).toBeGreaterThan(0);

    for (const quote of updates) {
      expect(quote.ask).toBeGreaterThanOrEqual(quote.last);
      expect(quote.last).toBeGreaterThanOrEqual(quote.bid);
      expect(quote.high).toBeGreaterThanOrEqual(quote.last);
      expect(quote.low).toBeLessThanOrEqual(quote.last);
      expect(quote.ts).toBeGreaterThan(1_700_000_000_000);
    }
  });

  it("notifies listeners on updates", () => {
    const simulator = new MarketDataSimulator({
      symbolCount: 100,
      seed: 3
    });

    const listener = vi.fn();
    simulator.onTick(listener);
    simulator.step();

    expect(listener).toHaveBeenCalledTimes(1);
    const firstCall = listener.mock.calls[0];
    expect(firstCall).toBeDefined();
    const payload = firstCall?.[0] as unknown[];
    expect(Array.isArray(payload)).toBe(true);
    expect(payload.length).toBeGreaterThan(0);
  });

  it("starts and stops periodic ticks", () => {
    vi.useFakeTimers();
    try {
      const simulator = new MarketDataSimulator({
        symbolCount: 100,
        tickIntervalMs: 20,
        seed: 4
      });

      const listener = vi.fn();
      simulator.onTick(listener);
      simulator.start();

      vi.advanceTimersByTime(120);
      expect(listener).toHaveBeenCalled();

      const countAtStop = listener.mock.calls.length;
      simulator.stop();
      vi.advanceTimersByTime(120);
      expect(listener.mock.calls.length).toBe(countAtStop);
    } finally {
      vi.useRealTimers();
    }
  });
});
