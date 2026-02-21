import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "./app.js";

describe("backend REST integration", () => {
  let app: Awaited<ReturnType<typeof createApp>>;

  beforeAll(async () => {
    app = await createApp({
      simulatorOptions: {
        symbolCount: 25,
        tickIntervalMs: 500
      },
      wsBatchIntervalMs: 200
    });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it("returns health status", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/health"
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      status: "ok"
    });
    expect(response.json().uptimeMs).toEqual(expect.any(Number));
    expect(response.json().timestamp).toEqual(expect.any(Number));
  });

  it("returns configured symbol universe", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/symbols"
    });

    expect(response.statusCode).toBe(200);
    const payload = response.json();
    expect(payload).toHaveLength(25);
    expect(payload[0]).toMatchObject({
      symbol: expect.any(String),
      name: expect.any(String),
      exchange: expect.any(String),
      currency: "USD"
    });
  });

  it("returns quote snapshot for requested symbols", async () => {
    const symbolsResponse = await app.inject({
      method: "GET",
      url: "/symbols"
    });
    const symbols = symbolsResponse.json();
    const requested = [symbols[0].symbol, symbols[1].symbol];

    const response = await app.inject({
      method: "GET",
      url: `/quotes?symbols=${requested.join(",")}`
    });

    expect(response.statusCode).toBe(200);
    const quotes = response.json();
    expect(quotes).toHaveLength(2);
    for (const quote of quotes) {
      expect(quote).toMatchObject({
        symbol: expect.any(String),
        ts: expect.any(Number),
        last: expect.any(Number),
        bid: expect.any(Number),
        ask: expect.any(Number),
        open: expect.any(Number),
        high: expect.any(Number),
        low: expect.any(Number),
        volume: expect.any(Number),
        change: expect.any(Number),
        changePct: expect.any(Number)
      });
    }
  });

  it("returns metrics counters", async () => {
    const response = await app.inject({
      method: "GET",
      url: "/metrics"
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      activeConnections: 0,
      totalConnections: 0,
      wsMessagesSent: 0,
      wsTicksSent: 0,
      wsErrorsSent: 0,
      wsMessagesReceived: 0
    });
  });
});
