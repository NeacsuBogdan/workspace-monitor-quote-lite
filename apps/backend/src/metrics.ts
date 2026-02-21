export interface MetricsCounters {
  activeConnections: number;
  totalConnections: number;
  wsMessagesSent: number;
  wsTicksSent: number;
  wsErrorsSent: number;
  wsMessagesReceived: number;
}

export function createInitialMetrics(): MetricsCounters {
  return {
    activeConnections: 0,
    totalConnections: 0,
    wsMessagesSent: 0,
    wsTicksSent: 0,
    wsErrorsSent: 0,
    wsMessagesReceived: 0
  };
}
