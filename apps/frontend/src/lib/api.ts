import type { Quote, SymbolInfo } from "@workspace/shared";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? "/api";

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`);
  if (!response.ok) {
    throw new Error(`Request failed (${response.status}) for ${path}`);
  }
  return (await response.json()) as T;
}

export async function fetchSymbols(): Promise<SymbolInfo[]> {
  return getJson<SymbolInfo[]>("/symbols");
}

export async function fetchQuotes(symbols: string[]): Promise<Quote[]> {
  if (symbols.length === 0) {
    return [];
  }

  const query = encodeURIComponent(symbols.join(","));
  return getJson<Quote[]>(`/quotes?symbols=${query}`);
}
