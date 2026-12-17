export interface RequestMetric {
  requestId: string;
  method: string;
  path: string;
  statusCode: number;
  durationMs: number;
  timestamp: string;
}

export class MetricsService {
  private readonly recent: RequestMetric[] = [];
  private total = 0;
  private successes = 0;
  private failures = 0;
  private rateLimited = 0;
  private totalDurationMs = 0;
  private slowRequests = 0;

  constructor(private readonly recentLimit = 100, private readonly slowThresholdMs = 1000) {}

  record(metric: RequestMetric): void {
    this.total += 1;
    this.totalDurationMs += metric.durationMs;
    if (metric.statusCode >= 200 && metric.statusCode < 400) this.successes += 1;
    else this.failures += 1;
    if (metric.statusCode === 429) this.rateLimited += 1;
    if (metric.durationMs >= this.slowThresholdMs) this.slowRequests += 1;
    this.recent.unshift(metric);
    if (this.recent.length > this.recentLimit) this.recent.length = this.recentLimit;
  }

  snapshot() {
    return {
      totalRequests: this.total,
      successfulRequests: this.successes,
      failedRequests: this.failures,
      rateLimitedRequests: this.rateLimited,
      averageResponseTimeMs: this.total === 0 ? 0 : Number((this.totalDurationMs / this.total).toFixed(2)),
      slowRequests: this.slowRequests,
      slowRequestThresholdMs: this.slowThresholdMs,
      recentRequests: [...this.recent],
    };
  }
}

export const metricsService = new MetricsService();
