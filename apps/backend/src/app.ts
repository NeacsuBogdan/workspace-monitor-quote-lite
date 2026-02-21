import websocket from "@fastify/websocket";
import type { Quote, ServerMessage } from "@workspace/shared";
import Fastify, { type FastifyBaseLogger, type FastifyRequest } from "fastify";
import { WebSocket, type RawData } from "ws";
import { createInitialMetrics } from "./metrics.js";
import { MarketDataSimulator, type MarketSimulatorOptions } from "./market/simulator.js";
import { parseClientMessage } from "./ws/protocol.js";

interface AppOptions {
  logger?: FastifyBaseLogger;
  simulator?: MarketDataSimulator;
  simulatorOptions?: MarketSimulatorOptions;
  wsBatchIntervalMs?: number;
}

interface WsClientState {
  subscriptions: Set<string>;
  pendingQuotes: Map<string, Quote>;
}

interface QuoteQuerystring {
  symbols?: string;
}

function parseSymbolsQuery(input: string | undefined): string[] | undefined {
  if (!input) {
    return undefined;
  }

  const symbols = new Set<string>();
  for (const part of input.split(",")) {
    const normalized = part.trim().toUpperCase();
    if (normalized.length > 0) {
      symbols.add(normalized);
    }
  }

  if (symbols.size === 0) {
    return undefined;
  }

  return [...symbols];
}

function isSocketOpen(socket: WebSocket): boolean {
  return socket.readyState === WebSocket.OPEN;
}

export async function createApp(options: AppOptions = {}) {
  const metrics = createInitialMetrics();
  const simulator =
    options.simulator ??
    new MarketDataSimulator({
      symbolCount: options.simulatorOptions?.symbolCount ?? 200,
      tickIntervalMs: options.simulatorOptions?.tickIntervalMs ?? 100
    });
  const wsBatchIntervalMs = Math.max(50, options.wsBatchIntervalMs ?? 200);
  const symbolSet = new Set(simulator.getSymbols().map((item) => item.symbol));
  const clients = new Map<WebSocket, WsClientState>();
  const startedAt = Date.now();

  const fastifyOptions: { loggerInstance?: FastifyBaseLogger } = {};
  if (options.logger) {
    fastifyOptions.loggerInstance = options.logger;
  }
  const app = Fastify(fastifyOptions);

  await app.register(websocket);

  const sendMessage = (socket: WebSocket, message: ServerMessage): boolean => {
    if (!isSocketOpen(socket)) {
      return false;
    }

    socket.send(JSON.stringify(message));
    metrics.wsMessagesSent += 1;
    if (message.type === "tick") {
      metrics.wsTicksSent += message.quotes.length;
    }
    if (message.type === "error") {
      metrics.wsErrorsSent += 1;
    }
    return true;
  };

  const queueQuotesForClient = (client: WsClientState, quotes: Quote[]): void => {
    for (const quote of quotes) {
      if (client.subscriptions.has(quote.symbol)) {
        client.pendingQuotes.set(quote.symbol, quote);
      }
    }
  };

  const unsubscribeTick = simulator.onTick((quotes) => {
    for (const client of clients.values()) {
      queueQuotesForClient(client, quotes);
    }
  });

  simulator.start();

  const flushInterval = setInterval(() => {
    for (const [socket, client] of clients.entries()) {
      if (!isSocketOpen(socket)) {
        continue;
      }

      if (client.pendingQuotes.size === 0) {
        continue;
      }

      const payload: ServerMessage = {
        type: "tick",
        quotes: [...client.pendingQuotes.values()]
      };
      client.pendingQuotes.clear();
      sendMessage(socket, payload);
    }
  }, wsBatchIntervalMs);

  app.get(
    "/health",
    {
      schema: {
        response: {
          200: {
            type: "object",
            required: ["status", "uptimeMs", "timestamp"],
            properties: {
              status: { type: "string" },
              uptimeMs: { type: "number" },
              timestamp: { type: "number" }
            }
          }
        }
      }
    },
    async () => {
      return {
        status: "ok",
        uptimeMs: Date.now() - startedAt,
        timestamp: Date.now()
      };
    }
  );

  app.get(
    "/metrics",
    {
      schema: {
        response: {
          200: {
            type: "object",
            additionalProperties: false,
            required: [
              "activeConnections",
              "totalConnections",
              "wsMessagesSent",
              "wsTicksSent",
              "wsErrorsSent",
              "wsMessagesReceived"
            ],
            properties: {
              activeConnections: { type: "number" },
              totalConnections: { type: "number" },
              wsMessagesSent: { type: "number" },
              wsTicksSent: { type: "number" },
              wsErrorsSent: { type: "number" },
              wsMessagesReceived: { type: "number" }
            }
          }
        }
      }
    },
    async () => metrics
  );

  app.get(
    "/symbols",
    {
      schema: {
        response: {
          200: {
            type: "array",
            items: {
              type: "object",
              required: ["symbol", "name", "exchange", "currency"],
              properties: {
                symbol: { type: "string" },
                name: { type: "string" },
                exchange: { type: "string" },
                currency: { type: "string" }
              }
            }
          }
        }
      }
    },
    async () => simulator.getSymbols()
  );

  app.get<{ Querystring: QuoteQuerystring }>(
    "/quotes",
    {
      schema: {
        querystring: {
          type: "object",
          properties: {
            symbols: { type: "string" }
          }
        },
        response: {
          200: {
            type: "array",
            items: {
              type: "object",
              required: [
                "symbol",
                "ts",
                "last",
                "bid",
                "ask",
                "open",
                "high",
                "low",
                "volume",
                "change",
                "changePct"
              ],
              properties: {
                symbol: { type: "string" },
                ts: { type: "number" },
                last: { type: "number" },
                bid: { type: "number" },
                ask: { type: "number" },
                open: { type: "number" },
                high: { type: "number" },
                low: { type: "number" },
                volume: { type: "number" },
                change: { type: "number" },
                changePct: { type: "number" }
              }
            }
          }
        }
      }
    },
    async (request) => {
      const symbols = parseSymbolsQuery(request.query.symbols);
      return simulator.getQuotes(symbols);
    }
  );

  app.get("/ws", { websocket: true }, (socket: WebSocket, req: FastifyRequest) => {
    const client: WsClientState = {
      subscriptions: new Set<string>(),
      pendingQuotes: new Map<string, Quote>()
    };

    clients.set(socket, client);
    metrics.activeConnections += 1;
    metrics.totalConnections += 1;
    app.log.info(
      {
        remoteAddress: req.ip,
        activeConnections: metrics.activeConnections
      },
      "websocket client connected"
    );

    sendMessage(socket, { type: "hello" });

    socket.on("message", (raw: RawData) => {
      metrics.wsMessagesReceived += 1;
      const parsed = parseClientMessage(raw);

      if (!parsed.ok) {
        sendMessage(socket, {
          type: "error",
          message: parsed.error
        });
        return;
      }

      const { type, symbols } = parsed.value;
      const invalidSymbols = symbols.filter((symbol: string) => !symbolSet.has(symbol));
      const validSymbols = symbols.filter((symbol: string) => symbolSet.has(symbol));

      if (type === "subscribe") {
        for (const symbol of validSymbols) {
          client.subscriptions.add(symbol);
        }

        queueQuotesForClient(client, simulator.getQuotes(validSymbols));
        app.log.info(
          {
            action: "subscribe",
            remoteAddress: req.ip,
            requested: symbols.length,
            accepted: validSymbols.length
          },
          "subscription update"
        );
      } else if (type === "unsubscribe") {
        for (const symbol of validSymbols) {
          client.subscriptions.delete(symbol);
          client.pendingQuotes.delete(symbol);
        }

        app.log.info(
          {
            action: "unsubscribe",
            remoteAddress: req.ip,
            requested: symbols.length,
            accepted: validSymbols.length
          },
          "subscription update"
        );
      }

      if (invalidSymbols.length > 0) {
        sendMessage(socket, {
          type: "error",
          message: `unknown symbols: ${invalidSymbols.join(",")}`
        });
      }
    });

    socket.on("close", () => {
      const removed = clients.delete(socket);
      if (removed) {
        metrics.activeConnections = Math.max(0, metrics.activeConnections - 1);
      }
      app.log.info(
        {
          remoteAddress: req.ip,
          activeConnections: metrics.activeConnections
        },
        "websocket client disconnected"
      );
    });

    socket.on("error", (error: Error) => {
      app.log.warn({ err: error }, "websocket error");
    });
  });

  app.addHook("onClose", async () => {
    clearInterval(flushInterval);
    unsubscribeTick();
    simulator.stop();

    for (const socket of clients.keys()) {
      if (isSocketOpen(socket)) {
        socket.close();
      }
    }
    clients.clear();
    metrics.activeConnections = 0;
  });

  return app;
}
