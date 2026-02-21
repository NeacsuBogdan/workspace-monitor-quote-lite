import { describe, expect, it } from "vitest";
import {
  createAlertEvent,
  doesRuleMatchQuote,
  formatAlertMessage,
  type AlertRule
} from "./alertEngine";

const quote = {
  symbol: "AAPL",
  ts: 1,
  last: 101,
  bid: 100.5,
  ask: 101.5,
  open: 98,
  high: 102,
  low: 97,
  volume: 1200,
  change: 3,
  changePct: 3.06
};

describe("alertEngine", () => {
  it("matches last_gt and last_lt rules", () => {
    const highRule: AlertRule = {
      id: "r1",
      symbol: "AAPL",
      condition: "last_gt",
      threshold: 100,
      enabled: true,
      cooldownMs: 3000,
      createdAt: 1
    };
    const lowRule: AlertRule = {
      ...highRule,
      id: "r2",
      condition: "last_lt",
      threshold: 102
    };

    expect(doesRuleMatchQuote(highRule, quote)).toBe(true);
    expect(doesRuleMatchQuote(lowRule, quote)).toBe(true);
  });

  it("matches change_pct_gt rule", () => {
    const changeRule: AlertRule = {
      id: "r3",
      symbol: "AAPL",
      condition: "change_pct_gt",
      threshold: 2.5,
      enabled: true,
      cooldownMs: 3000,
      createdAt: 1
    };

    expect(doesRuleMatchQuote(changeRule, quote)).toBe(true);
  });

  it("formats event message and values", () => {
    const rule: AlertRule = {
      id: "r4",
      symbol: "AAPL",
      condition: "last_gt",
      threshold: 100,
      enabled: true,
      cooldownMs: 3000,
      createdAt: 1
    };

    const message = formatAlertMessage(rule, quote);
    expect(message).toContain("AAPL");
    expect(message).toContain("last >");

    const event = createAlertEvent(rule, quote, 1000);
    expect(event.ruleId).toBe("r4");
    expect(event.actualValue).toBe(101);
    expect(event.ts).toBe(1000);
  });
});
