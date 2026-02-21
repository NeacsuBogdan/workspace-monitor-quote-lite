import type { Quote, ServerMessage } from "@workspace/shared";
import { useEffect, useMemo, useRef } from "react";
import { useAlertStore } from "../store/alertStore";
import { useQuoteStore } from "../store/quoteStore";

const UI_THROTTLE_MS = 120;
const HEARTBEAT_CHECK_MS = 5000;
const STALE_STREAM_TIMEOUT_MS = 15000;
const MAX_RECONNECT_DELAY_MS = 8000;

function getWsUrl(): string {
  if (import.meta.env.VITE_WS_URL) {
    return import.meta.env.VITE_WS_URL;
  }

  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/ws`;
}

function normalizeSymbols(symbols: string[]): string[] {
  const unique = new Set<string>();
  for (const symbol of symbols) {
    const normalized = symbol.trim().toUpperCase();
    if (normalized.length > 0) {
      unique.add(normalized);
    }
  }
  return [...unique];
}

function isSocketOpen(socket: WebSocket | null): socket is WebSocket {
  return socket !== null && socket.readyState === WebSocket.OPEN;
}

export function useQuoteStream(symbols: string[]): void {
  const applyTickBatch = useQuoteStore((state) => state.applyTickBatch);
  const setConnectionState = useQuoteStore((state) => state.setConnectionState);
  const markMessageActivity = useQuoteStore((state) => state.markMessageActivity);
  const evaluateBatch = useAlertStore((state) => state.evaluateBatch);

  const wsUrl = useMemo(() => getWsUrl(), []);
  const desiredSymbolsRef = useRef<string[]>([]);
  const subscribedSymbolsRef = useRef<Set<string>>(new Set());
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const heartbeatTimerRef = useRef<number | null>(null);
  const flushTimerRef = useRef<number | null>(null);
  const reconnectAttemptsRef = useRef<number>(0);
  const stoppedRef = useRef<boolean>(false);
  const lastActivityRef = useRef<number>(Date.now());
  const pendingQuotesRef = useRef<Map<string, Quote>>(new Map());
  const lastPerfLogRef = useRef<number>(0);

  useEffect(() => {
    desiredSymbolsRef.current = normalizeSymbols(symbols);

    const socket = wsRef.current;
    if (!isSocketOpen(socket)) {
      return;
    }

    const nextDesired = new Set(desiredSymbolsRef.current);
    const toSubscribe: string[] = [];
    const toUnsubscribe: string[] = [];

    for (const symbol of nextDesired.values()) {
      if (!subscribedSymbolsRef.current.has(symbol)) {
        toSubscribe.push(symbol);
      }
    }

    for (const symbol of subscribedSymbolsRef.current.values()) {
      if (!nextDesired.has(symbol)) {
        toUnsubscribe.push(symbol);
      }
    }

    if (toSubscribe.length > 0) {
      socket.send(JSON.stringify({ type: "subscribe", symbols: toSubscribe }));
      for (const symbol of toSubscribe) {
        subscribedSymbolsRef.current.add(symbol);
      }
    }

    if (toUnsubscribe.length > 0) {
      socket.send(JSON.stringify({ type: "unsubscribe", symbols: toUnsubscribe }));
      for (const symbol of toUnsubscribe) {
        subscribedSymbolsRef.current.delete(symbol);
      }
    }
  }, [symbols]);

  useEffect(() => {
    stoppedRef.current = false;

    function clearReconnectTimer(): void {
      if (reconnectTimerRef.current !== null) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
    }

    function clearHeartbeatTimer(): void {
      if (heartbeatTimerRef.current !== null) {
        window.clearInterval(heartbeatTimerRef.current);
        heartbeatTimerRef.current = null;
      }
    }

    function clearFlushTimer(): void {
      if (flushTimerRef.current !== null) {
        window.clearTimeout(flushTimerRef.current);
        flushTimerRef.current = null;
      }
    }

    function flushPendingQuotes(): void {
      clearFlushTimer();
      if (pendingQuotesRef.current.size === 0) {
        return;
      }

      const startedAt = import.meta.env.DEV && typeof performance !== "undefined" ? performance.now() : 0;
      const queuedCount = pendingQuotesRef.current.size;
      const batch = [...pendingQuotesRef.current.values()];
      evaluateBatch(batch);
      applyTickBatch(batch);
      pendingQuotesRef.current.clear();

      if (import.meta.env.DEV && typeof performance !== "undefined") {
        const elapsed = performance.now() - startedAt;
        const now = Date.now();
        if (now - lastPerfLogRef.current > 2000) {
          console.debug(`[perf][stream] flushed ${queuedCount} quotes in ${elapsed.toFixed(2)}ms`);
          lastPerfLogRef.current = now;
        }
      }
    }

    function queueTickQuotes(quotes: Quote[]): void {
      for (const quote of quotes) {
        pendingQuotesRef.current.set(quote.symbol, quote);
      }

      if (flushTimerRef.current === null) {
        flushTimerRef.current = window.setTimeout(() => {
          flushPendingQuotes();
        }, UI_THROTTLE_MS);
      }
    }

    function syncSubscriptions(socket: WebSocket): void {
      const desiredSymbols = new Set(desiredSymbolsRef.current);
      const toSubscribe: string[] = [];
      const toUnsubscribe: string[] = [];

      for (const symbol of desiredSymbols.values()) {
        if (!subscribedSymbolsRef.current.has(symbol)) {
          toSubscribe.push(symbol);
        }
      }

      for (const symbol of subscribedSymbolsRef.current.values()) {
        if (!desiredSymbols.has(symbol)) {
          toUnsubscribe.push(symbol);
        }
      }

      if (toSubscribe.length > 0) {
        socket.send(JSON.stringify({ type: "subscribe", symbols: toSubscribe }));
        for (const symbol of toSubscribe) {
          subscribedSymbolsRef.current.add(symbol);
        }
      }

      if (toUnsubscribe.length > 0) {
        socket.send(JSON.stringify({ type: "unsubscribe", symbols: toUnsubscribe }));
        for (const symbol of toUnsubscribe) {
          subscribedSymbolsRef.current.delete(symbol);
        }
      }
    }

    function scheduleReconnect(reason: string): void {
      if (stoppedRef.current) {
        return;
      }

      clearReconnectTimer();
      const nextAttempt = reconnectAttemptsRef.current + 1;
      reconnectAttemptsRef.current = nextAttempt;

      const delay = Math.min(1000 * 2 ** Math.max(0, nextAttempt - 1), MAX_RECONNECT_DELAY_MS);
      setConnectionState("reconnecting", reason);

      reconnectTimerRef.current = window.setTimeout(() => {
        connect();
      }, delay);
    }

    function handleServerMessage(message: ServerMessage): void {
      markMessageActivity(Date.now());
      lastActivityRef.current = Date.now();

      if (message.type === "hello") {
        setConnectionState("connected", null);
        return;
      }

      if (message.type === "tick") {
        queueTickQuotes(message.quotes);
        return;
      }

      if (message.type === "error") {
        setConnectionState("error", message.message);
      }
    }

    function connect(): void {
      if (stoppedRef.current) {
        return;
      }

      const existingSocket = wsRef.current;
      if (existingSocket) {
        existingSocket.close();
      }

      setConnectionState(
        reconnectAttemptsRef.current > 0 ? "reconnecting" : "connecting",
        reconnectAttemptsRef.current > 0 ? "Reconnecting to stream..." : null
      );

      const socket = new WebSocket(wsUrl);
      wsRef.current = socket;
      subscribedSymbolsRef.current = new Set();

      socket.onopen = () => {
        reconnectAttemptsRef.current = 0;
        setConnectionState("connected", null);
        lastActivityRef.current = Date.now();
        markMessageActivity(lastActivityRef.current);
        syncSubscriptions(socket);
      };

      socket.onmessage = (event) => {
        try {
          const parsed = JSON.parse(String(event.data)) as ServerMessage;
          handleServerMessage(parsed);
        } catch {
          setConnectionState("error", "Failed to parse websocket message");
        }
      };

      socket.onerror = () => {
        setConnectionState("error", "WebSocket error");
      };

      socket.onclose = () => {
        if (wsRef.current === socket) {
          wsRef.current = null;
        }
        subscribedSymbolsRef.current.clear();

        if (!stoppedRef.current) {
          scheduleReconnect("Connection closed");
        }
      };
    }

    connect();

    heartbeatTimerRef.current = window.setInterval(() => {
      const socket = wsRef.current;
      if (!isSocketOpen(socket)) {
        return;
      }

      const staleForMs = Date.now() - lastActivityRef.current;
      if (staleForMs > STALE_STREAM_TIMEOUT_MS) {
        setConnectionState("reconnecting", "Stream heartbeat timeout");
        socket.close();
      }
    }, HEARTBEAT_CHECK_MS);

    return () => {
      stoppedRef.current = true;
      clearReconnectTimer();
      clearHeartbeatTimer();
      flushPendingQuotes();
      clearFlushTimer();

      const socket = wsRef.current;
      if (socket) {
        socket.close();
        wsRef.current = null;
      }

      subscribedSymbolsRef.current.clear();
      setConnectionState("disconnected", null);
    };
  }, [applyTickBatch, evaluateBatch, markMessageActivity, setConnectionState, wsUrl]);
}
