import type { Quote } from "@workspace/shared";

export type AlertCondition = "last_gt" | "last_lt" | "change_pct_gt";

export interface AlertRule {
  id: string;
  symbol: string;
  condition: AlertCondition;
  threshold: number;
  enabled: boolean;
  cooldownMs: number;
  createdAt: number;
}

export interface AlertEvent {
  id: string;
  ruleId: string;
  symbol: string;
  condition: AlertCondition;
  threshold: number;
  actualValue: number;
  message: string;
  ts: number;
}

export interface AlertRuntime {
  active: boolean;
  lastTriggerTs: number;
}

export const DEFAULT_ALERT_COOLDOWN_MS = 3000;

export function normalizeAlertSymbol(symbol: string): string {
  return symbol.trim().toUpperCase();
}

export function getAlertActualValue(rule: AlertRule, quote: Quote): number {
  switch (rule.condition) {
    case "last_gt":
    case "last_lt":
      return quote.last;
    case "change_pct_gt":
      return quote.changePct;
    default:
      return quote.last;
  }
}

export function doesRuleMatchQuote(rule: AlertRule, quote: Quote): boolean {
  if (normalizeAlertSymbol(rule.symbol) !== normalizeAlertSymbol(quote.symbol)) {
    return false;
  }

  const actual = getAlertActualValue(rule, quote);
  switch (rule.condition) {
    case "last_gt":
      return actual > rule.threshold;
    case "last_lt":
      return actual < rule.threshold;
    case "change_pct_gt":
      return actual > rule.threshold;
    default:
      return false;
  }
}

function getConditionText(condition: AlertCondition): string {
  switch (condition) {
    case "last_gt":
      return "last >";
    case "last_lt":
      return "last <";
    case "change_pct_gt":
      return "changePct >";
    default:
      return "condition";
  }
}

export function formatAlertMessage(rule: AlertRule, quote: Quote): string {
  const actualValue = getAlertActualValue(rule, quote);
  return `${quote.symbol} ${getConditionText(rule.condition)} ${rule.threshold.toFixed(
    2
  )} triggered (${actualValue.toFixed(2)})`;
}

export function createAlertEvent(rule: AlertRule, quote: Quote, nowTs: number): AlertEvent {
  return {
    id: `${rule.id}-${nowTs}-${Math.random().toString(36).slice(2, 8)}`,
    ruleId: rule.id,
    symbol: quote.symbol,
    condition: rule.condition,
    threshold: rule.threshold,
    actualValue: getAlertActualValue(rule, quote),
    message: formatAlertMessage(rule, quote),
    ts: nowTs
  };
}
