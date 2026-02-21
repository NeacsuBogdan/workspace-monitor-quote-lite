import Fastify from "fastify";
import websocket from "@fastify/websocket";
import pino from "pino";

const logger = pino({
  level: process.env.LOG_LEVEL ?? "info"
});

const app = Fastify({
  loggerInstance: logger
});

await app.register(websocket);

app.get("/health", async () => {
  return { status: "ok" };
});

app.get("/ws", { websocket: true }, (connection) => {
  connection.socket.send(JSON.stringify({ type: "hello" }));

  connection.socket.on("message", () => {
    // Stage 0 skeleton: protocol handling is implemented in Stage 1.
  });
});

const host = process.env.HOST ?? "0.0.0.0";
const port = Number(process.env.PORT ?? 3001);

async function start(): Promise<void> {
  try {
    await app.listen({ host, port });
    app.log.info({ host, port }, "backend listening");
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
}

void start();