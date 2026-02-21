import { describe, expect, it } from "vitest";
import { parseClientMessage } from "./protocol.js";

describe("parseClientMessage", () => {
  it("parses subscribe payload and normalizes symbols", () => {
    const parsed = parseClientMessage(
      JSON.stringify({
        type: "subscribe",
        symbols: [" aapl ", "AAPL", "msft"]
      })
    );

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value).toEqual({
        type: "subscribe",
        symbols: ["AAPL", "MSFT"]
      });
    }
  });

  it("parses unsubscribe payload", () => {
    const parsed = parseClientMessage(
      JSON.stringify({
        type: "unsubscribe",
        symbols: ["tsla"]
      })
    );

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value).toEqual({
        type: "unsubscribe",
        symbols: ["TSLA"]
      });
    }
  });

  it("rejects invalid json", () => {
    const parsed = parseClientMessage("{");
    expect(parsed).toEqual({
      ok: false,
      error: "invalid JSON"
    });
  });

  it("rejects unsupported payload shape", () => {
    const parsed = parseClientMessage(
      JSON.stringify({
        type: "replace",
        symbols: ["AAPL"]
      })
    );

    expect(parsed).toEqual({
      ok: false,
      error: "unsupported message type"
    });
  });

  it("rejects empty symbols", () => {
    const parsed = parseClientMessage(
      JSON.stringify({
        type: "subscribe",
        symbols: []
      })
    );

    expect(parsed).toEqual({
      ok: false,
      error: "symbols must contain at least one string symbol"
    });
  });
});
