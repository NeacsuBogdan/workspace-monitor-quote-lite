import pino from "pino";
import { createApp } from "./app.js";
import { getRuntimeConfig } from "./config.js";

async function start(): Promise<void> {
  const config = getRuntimeConfig();
  const logger = pino({
    level: process.env.LOG_LEVEL ?? "info"
  });
  const app = await createApp({
    logger,
    simulatorOptions: {
      symbolCount: config.symbolCount,
      tickIntervalMs: config.simulatorTickIntervalMs
    },
    wsBatchIntervalMs: config.wsBatchIntervalMs
  });

  try {
    await app.listen({ host: config.host, port: config.port });
    app.log.info({ host: config.host, port: config.port }, "backend listening");
  } catch (error) {
    app.log.error(error);
    process.exit(1);
  }
}

void start();
