import { beforeEach, describe, expect, it } from "vitest";
import { useAlertStore } from "./alertStore";

function resetAlertStore(): void {
  useAlertStore.setState({
    rules: [],
    history: [],
    toasts: [],
    ruleRuntime: {},
    nextRuleSeq: 1
  });
}

describe("alertStore", () => {
  beforeEach(() => {
    localStorage.removeItem("workspace-alert-rules-v1");
    resetAlertStore();
  });

  it("adds rules with normalized symbols", () => {
    useAlertStore.getState().addRule({
      symbol: " aapl ",
      condition: "last_gt",
      threshold: 100
    });

    const rules = useAlertStore.getState().rules;
    expect(rules).toHaveLength(1);
    expect(rules[0]?.symbol).toBe("AAPL");
  });

  it("triggers on false->true transitions and dedupes while active", () => {
    useAlertStore.getState().addRule({
      symbol: "AAPL",
      condition: "last_gt",
      threshold: 100
    });

    const quoteUp = {
      symbol: "AAPL",
      ts: 1,
      last: 101,
      bid: 100.5,
      ask: 101.5,
      open: 99,
      high: 102,
      low: 98,
      volume: 1000,
      change: 2,
      changePct: 2.02
    };

    const quoteStillUp = {
      ...quoteUp,
      ts: 2,
      last: 102
    };

    const quoteDown = {
      ...quoteUp,
      ts: 3,
      last: 99
    };

    useAlertStore.getState().evaluateBatch([quoteUp], 1000);
    expect(useAlertStore.getState().history).toHaveLength(1);

    useAlertStore.getState().evaluateBatch([quoteStillUp], 2000);
    expect(useAlertStore.getState().history).toHaveLength(1);

    useAlertStore.getState().evaluateBatch([quoteDown], 3000);
    expect(useAlertStore.getState().history).toHaveLength(1);

    useAlertStore.getState().evaluateBatch([quoteUp], 7000);
    expect(useAlertStore.getState().history).toHaveLength(2);
  });

  it("supports removing and toggling rules", () => {
    useAlertStore.getState().addRule({
      symbol: "MSFT",
      condition: "last_lt",
      threshold: 200
    });
    const ruleId = useAlertStore.getState().rules[0]?.id;
    expect(ruleId).toBeDefined();

    if (!ruleId) {
      return;
    }

    useAlertStore.getState().toggleRule(ruleId);
    expect(useAlertStore.getState().rules[0]?.enabled).toBe(false);

    useAlertStore.getState().removeRule(ruleId);
    expect(useAlertStore.getState().rules).toHaveLength(0);
  });
});
