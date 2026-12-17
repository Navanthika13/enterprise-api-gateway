import { useCallback, useEffect, useState } from 'react';
import { api, getErrorMessage } from '../api';
import type { ApiEnvelope, GatewayStatus, Metrics } from '../types';
import { ErrorState, LoadingState, Panel, StatCard, StatusPill } from '../components/ui';

interface Health {
  status: string;
  database: string;
  redis: string;
}

export default function Overview() {
  const [gateway, setGateway] = useState<GatewayStatus | null>(null);
  const [health, setHealth] = useState<Health | null>(null);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [gatewayError, setGatewayError] = useState('');
  const [metricsError, setMetricsError] = useState('');
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    const [statusResult, healthResult, metricsResult] = await Promise.allSettled([
      api.get<ApiEnvelope<GatewayStatus>>('/api/v1/gateway/status'),
      api.get<ApiEnvelope<Health>>('/health'),
      api.get<ApiEnvelope<Metrics>>('/api/v1/monitoring/metrics'),
    ]);
    if (statusResult.status === 'fulfilled') {
      setGateway(statusResult.value.data.data);
      setGatewayError('');
    } else setGatewayError(getErrorMessage(statusResult.reason));
    if (healthResult.status === 'fulfilled') setHealth(healthResult.value.data.data);
    if (metricsResult.status === 'fulfilled') {
      setMetrics(metricsResult.value.data.data);
      setMetricsError('');
    } else setMetricsError(getErrorMessage(metricsResult.reason));
    setLoading(false);
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-accent">OVERVIEW</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Gateway at a glance</h1>
          <p className="mt-2 text-sm text-muted">Operational data reported directly by your API.</p>
        </div>
        <button onClick={() => void refresh()} disabled={loading} className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
          {loading ? 'Refreshing…' : 'Refresh data'}
        </button>
      </div>

      {gatewayError && <ErrorState message={gatewayError} />}
      {loading && !gateway ? <LoadingState /> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Total requests" value={metrics?.totalRequests ?? '—'} detail="Since this API process started" icon="↗" />
          <StatCard label="Successful requests" value={metrics?.successfulRequests ?? '—'} detail="HTTP responses from 200 to 399" icon="✓" />
          <StatCard label="Failed requests" value={metrics?.failedRequests ?? '—'} detail="HTTP errors and rejected requests" icon="!" />
          <StatCard label="Avg. response time" value={metrics ? `${metrics.averageResponseTimeMs} ms` : '—'} detail="Measured at response completion" icon="◷" />
        </div>
      )}

      {metricsError && <ErrorState message={`Admin metrics unavailable: ${metricsError}`} />}

      <div className="grid gap-6 xl:grid-cols-[1.2fr_.8fr]">
        <Panel title="Service health" action={gateway && <StatusPill value={gateway.status} />}>
          {gateway ? (
            <div className="grid gap-3 sm:grid-cols-3">
              <HealthItem label="API gateway" value={gateway.status} />
              <HealthItem label="PostgreSQL" value={health?.database || gateway.database} />
              <HealthItem label="Redis" value={health?.redis || gateway.redis} />
            </div>
          ) : loading ? <LoadingState /> : <p className="text-sm text-muted">Gateway status is not available.</p>}
        </Panel>
        <Panel title="Request controls">
          <div className="space-y-4">
            <Detail label="Rate-limited requests" value={metrics?.rateLimitedRequests} />
            <Detail label="Slow requests" value={metrics?.slowRequests} />
            <Detail label="Slow threshold" value={metrics ? `${metrics.slowRequestThresholdMs} ms` : undefined} />
            <Detail label="Uptime" value={gateway ? `${Math.floor(gateway.uptimeSeconds / 60)} min` : undefined} />
          </div>
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Middleware status">
          {gateway ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {Object.entries(gateway.middleware).map(([name, value]) => (
                <div key={name} className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-3">
                  <span className="text-sm capitalize text-slate-700">{name.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`)}</span>
                  <StatusPill value={value} />
                </div>
              ))}
            </div>
          ) : <p className="text-sm text-muted">Middleware data is unavailable.</p>}
        </Panel>
        <RecentRequests metrics={metrics} loading={loading} />
      </div>
    </div>
  );
}

function HealthItem({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-slate-50 p-4"><p className="mb-3 text-xs font-medium uppercase tracking-wide text-muted">{label}</p><StatusPill value={value} /></div>;
}

function Detail({ label, value }: { label: string; value?: string | number }) {
  return <div className="flex items-center justify-between border-b border-slate-100 pb-3 last:border-0 last:pb-0"><span className="text-sm text-muted">{label}</span><strong className="text-sm font-semibold text-ink">{value ?? '—'}</strong></div>;
}

function RecentRequests({ metrics, loading }: { metrics: Metrics | null; loading: boolean }) {
  return (
    <Panel title="Recent API requests" action={<span className="text-xs text-muted">Latest 100 tracked</span>}>
      {loading && !metrics ? <LoadingState /> : metrics?.recentRequests.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[470px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-muted"><tr><th className="pb-3 font-medium">Route</th><th className="pb-3 font-medium">Status</th><th className="pb-3 text-right font-medium">Time</th></tr></thead>
            <tbody>
              {metrics.recentRequests.slice(0, 8).map((item) => (
                <tr key={item.requestId} className="border-t border-slate-100">
                  <td className="py-3"><span className="mr-2 rounded bg-blue-50 px-1.5 py-1 text-[10px] font-bold text-accent">{item.method}</span><span className="font-mono text-xs text-slate-700">{item.path}</span></td>
                  <td className="py-3"><span className={item.statusCode < 400 ? 'text-emerald-700' : 'text-rose-700'}>{item.statusCode}</span></td>
                  <td className="py-3 text-right text-muted">{item.durationMs} ms</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <p className="py-4 text-sm text-muted">No request records have been reported yet.</p>}
    </Panel>
  );
}
