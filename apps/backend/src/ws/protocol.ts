import type { ClientMessage } from "@workspace/shared";
import type { RawData } from "ws";

export type ParsedClientMessageResult =
  | { ok: true; value: ClientMessage }
  | { ok: false; error: string };

type ClientRawMessage = RawData | string;

function normalizeSymbols(input: unknown): string[] {
  if (!Array.isArray(input)) {
    return [];
  }

  const unique = new Set<string>();
  for (const value of input) {
    if (typeof value !== "string") {
      continue;
    }

    const normalized = value.trim().toUpperCase();
    if (normalized.length > 0) {
      unique.add(normalized);
    }
  }

  return [...unique];
}

function decodeRawMessage(raw: ClientRawMessage): string {
  if (typeof raw === "string") {
    return raw;
  }
  if (raw instanceof ArrayBuffer) {
    return Buffer.from(raw).toString("utf8");
  }
  if (Array.isArray(raw)) {
    return Buffer.concat(raw).toString("utf8");
  }
  return raw.toString("utf8");
}

export function parseClientMessage(raw: ClientRawMessage): ParsedClientMessageResult {
  const rawText = decodeRawMessage(raw);
  let payload: unknown;

  try {
    payload = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: "invalid JSON"
    };
  }

  if (!payload || typeof payload !== "object") {
    return {
      ok: false,
      error: "message must be an object"
    };
  }

  const candidate = payload as { type?: unknown; symbols?: unknown };
  if (candidate.type !== "subscribe" && candidate.type !== "unsubscribe") {
    return {
      ok: false,
      error: "unsupported message type"
    };
  }

  const symbols = normalizeSymbols(candidate.symbols);
  if (symbols.length === 0) {
    return {
      ok: false,
      error: "symbols must contain at least one string symbol"
    };
  }

  return {
    ok: true,
    value: {
      type: candidate.type,
      symbols
    }
  };
}
