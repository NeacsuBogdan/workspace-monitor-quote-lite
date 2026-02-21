import type { Quote } from "@workspace/shared";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  DEFAULT_ALERT_COOLDOWN_MS,
  createAlertEvent,
  doesRuleMatchQuote,
  normalizeAlertSymbol,
  type AlertCondition,
  type AlertEvent,
  type AlertRule,
  type AlertRuntime
} from "../alerts/alertEngine";

const ALERT_STORAGE_KEY = "workspace-alert-rules-v1";
const ALERT_HISTORY_LIMIT = 100;
const ALERT_TOAST_LIMIT = 8;

interface AddRuleInput {
  symbol: string;
  condition: AlertCondition;
  threshold: number;
}

interface AlertStoreState {
  rules: AlertRule[];
  history: AlertEvent[];
  toasts: AlertEvent[];
  ruleRuntime: Record<string, AlertRuntime>;
  nextRuleSeq: number;
  addRule: (input: AddRuleInput) => void;
  removeRule: (ruleId: string) => void;
  toggleRule: (ruleId: string) => void;
  evaluateBatch: (quotes: Quote[], nowTs?: number) => void;
  dismissToast: (toastId: string) => void;
  clearHistory: () => void;
}

function nextRuleId(sequence: number): string {
  return `alert-${sequence}`;
}

export const useAlertStore = create<AlertStoreState>()(
  persist(
    (set, get) => ({
      rules: [],
      history: [],
      toasts: [],
      ruleRuntime: {},
      nextRuleSeq: 1,
      addRule: ({ symbol, condition, threshold }) =>
        set((state) => {
          const normalizedSymbol = normalizeAlertSymbol(symbol);
          const safeThreshold = Number.isFinite(threshold) ? threshold : 0;
          if (normalizedSymbol.length === 0) {
            return state;
          }

          const id = nextRuleId(state.nextRuleSeq);
          const rule: AlertRule = {
            id,
            symbol: normalizedSymbol,
            condition,
            threshold: safeThreshold,
            enabled: true,
            cooldownMs: DEFAULT_ALERT_COOLDOWN_MS,
            createdAt: Date.now()
          };

          return {
            rules: [rule, ...state.rules],
            nextRuleSeq: state.nextRuleSeq + 1
          };
        }),
      removeRule: (ruleId) =>
        set((state) => {
          const restRuntime = Object.fromEntries(
            Object.entries(state.ruleRuntime).filter(([runtimeRuleId]) => runtimeRuleId !== ruleId)
          );
          return {
            rules: state.rules.filter((rule) => rule.id !== ruleId),
            ruleRuntime: restRuntime
          };
        }),
      toggleRule: (ruleId) =>
        set((state) => ({
          rules: state.rules.map((rule) =>
            rule.id === ruleId ? { ...rule, enabled: !rule.enabled } : rule
          )
        })),
      evaluateBatch: (quotes, nowTs = Date.now()) => {
        if (quotes.length === 0) {
          return;
        }

        const state = get();
        const enabledRules = state.rules.filter((rule) => rule.enabled);
        if (enabledRules.length === 0) {
          return;
        }

        const nextRuntime: Record<string, AlertRuntime> = { ...state.ruleRuntime };
        const generatedEvents: AlertEvent[] = [];

        for (const quote of quotes) {
          for (const rule of enabledRules) {
            if (normalizeAlertSymbol(rule.symbol) !== normalizeAlertSymbol(quote.symbol)) {
              continue;
            }

            const runtime = nextRuntime[rule.id] ?? {
              active: false,
              lastTriggerTs: 0
            };

            const isMatch = doesRuleMatchQuote(rule, quote);
            if (isMatch) {
              const coolingDown =
                runtime.lastTriggerTs > 0 && nowTs - runtime.lastTriggerTs < rule.cooldownMs;
              if (!runtime.active && !coolingDown) {
                generatedEvents.push(createAlertEvent(rule, quote, nowTs));
                runtime.lastTriggerTs = nowTs;
              }
              runtime.active = true;
            } else {
              runtime.active = false;
            }

            nextRuntime[rule.id] = runtime;
          }
        }

        if (generatedEvents.length === 0) {
          set(() => ({
            ruleRuntime: nextRuntime
          }));
          return;
        }

        set((prev) => {
          const nextHistory = [...generatedEvents, ...prev.history].slice(0, ALERT_HISTORY_LIMIT);
          const nextToasts = [...generatedEvents, ...prev.toasts].slice(0, ALERT_TOAST_LIMIT);
          return {
            history: nextHistory,
            toasts: nextToasts,
            ruleRuntime: nextRuntime
          };
        });
      },
      dismissToast: (toastId) =>
        set((state) => ({
          toasts: state.toasts.filter((toast) => toast.id !== toastId)
        })),
      clearHistory: () =>
        set(() => ({
          history: []
        }))
    }),
    {
      name: ALERT_STORAGE_KEY,
      partialize: (state) => ({
        rules: state.rules,
        nextRuleSeq: state.nextRuleSeq
      })
    }
  )
);
