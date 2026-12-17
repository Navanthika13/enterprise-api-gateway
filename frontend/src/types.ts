export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  requestId: string;
}

export interface GatewayStatus {
  status: string;
  version: string;
  database: string;
  redis: string;
  middleware: Record<string, string>;
  uptimeSeconds: number;
}

export interface RequestMetric {
  requestId: string;
  method: string;
  path: string;
  statusCode: number;
  durationMs: number;
  timestamp: string;
}

export interface Metrics {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  rateLimitedRequests: number;
  averageResponseTimeMs: number;
  slowRequests: number;
  slowRequestThresholdMs: number;
  recentRequests: RequestMetric[];
}
