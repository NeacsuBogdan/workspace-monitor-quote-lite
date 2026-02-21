export interface BackendRuntimeConfig {
  host: string;
  port: number;
  symbolCount: number;
  simulatorTickIntervalMs: number;
  wsBatchIntervalMs: number;
}

function getIntEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) {
    return fallback;
  }

  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }

  return parsed;
}

export function getRuntimeConfig(): BackendRuntimeConfig {
  return {
    host: process.env.HOST ?? "0.0.0.0",
    port: getIntEnv("PORT", 3001),
    symbolCount: getIntEnv("SIM_SYMBOLS", 200),
    simulatorTickIntervalMs: getIntEnv("SIM_TICK_INTERVAL_MS", 100),
    wsBatchIntervalMs: getIntEnv("WS_BATCH_INTERVAL_MS", 200)
  };
}
