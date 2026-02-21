import { beforeEach, describe, expect, it } from "vitest";
import { useQuoteStore } from "./quoteStore";

describe("quoteStore", () => {
  beforeEach(() => {
    useQuoteStore.setState({
      quotesBySymbol: new Map(),
      priceHistoryBySymbol: new Map(),
      connectionState: "disconnected",
      connectionError: null,
      lastMessageTs: null
    });
  });

  it("sets snapshot quotes", () => {
    useQuoteStore.getState().setSnapshot([
      {
        symbol: "AAPL",
        ts: 1,
        last: 100,
        bid: 99.5,
        ask: 100.5,
        open: 98,
        high: 101,
        low: 97,
        volume: 1000,
        change: 2,
        changePct: 2.04
      }
    ]);

    const map = useQuoteStore.getState().quotesBySymbol;
    const history = useQuoteStore.getState().priceHistoryBySymbol;
    expect(map.get("AAPL")?.last).toBe(100);
    expect(history.get("AAPL")).toEqual([100]);
  });

  it("merges incoming ticks", () => {
    useQuoteStore.getState().setSnapshot([
      {
        symbol: "AAPL",
        ts: 1,
        last: 100,
        bid: 99.5,
        ask: 100.5,
        open: 98,
        high: 101,
        low: 97,
        volume: 1000,
        change: 2,
        changePct: 2.04
      }
    ]);

    useQuoteStore.getState().applyTickBatch([
      {
        symbol: "AAPL",
        ts: 2,
        last: 101,
        bid: 100.5,
        ask: 101.5,
        open: 98,
        high: 102,
        low: 97,
        volume: 1200,
        change: 3,
        changePct: 3.06
      },
      {
        symbol: "MSFT",
        ts: 2,
        last: 200,
        bid: 199.5,
        ask: 200.5,
        open: 198,
        high: 201,
        low: 197,
        volume: 1300,
        change: 2,
        changePct: 1.01
      }
    ]);

    const map = useQuoteStore.getState().quotesBySymbol;
    const history = useQuoteStore.getState().priceHistoryBySymbol;
    expect(map.get("AAPL")?.last).toBe(101);
    expect(map.get("MSFT")?.last).toBe(200);
    expect(history.get("AAPL")).toEqual([100, 101]);
    expect(history.get("MSFT")).toEqual([200]);
    expect(useQuoteStore.getState().lastMessageTs).not.toBeNull();
  });

  it("tracks connection state and errors", () => {
    useQuoteStore.getState().setConnectionState("reconnecting", "Connection dropped");
    expect(useQuoteStore.getState().connectionState).toBe("reconnecting");
    expect(useQuoteStore.getState().connectionError).toBe("Connection dropped");

    useQuoteStore.getState().setConnectionState("connected");
    expect(useQuoteStore.getState().connectionState).toBe("connected");
    expect(useQuoteStore.getState().connectionError).toBeNull();
  });
});
