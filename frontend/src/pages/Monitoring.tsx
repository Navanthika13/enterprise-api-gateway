import { useCallback, useEffect, useState } from 'react';
import { api, getErrorMessage } from '../api';
import type { ApiEnvelope, GatewayStatus, Metrics } from '../types';
import { ErrorState, LoadingState, Panel, StatCard, StatusPill } from '../components/ui';

interface CacheStatus { redis: string }

export default function Monitoring() {
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [gateway, setGateway] = useState<GatewayStatus | null>(null);
  const [cache, setCache] = useState<CacheStatus | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [clearing, setClearing] = useState(false);
  const [notice, setNotice] = useState('');

  const refresh = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [metricsResponse, gatewayResponse, cacheResponse] = await Promise.all([
        api.get<ApiEnvelope<Metrics>>('/api/v1/monitoring/metrics'),
        api.get<ApiEnvelope<GatewayStatus>>('/api/v1/gateway/status'),
        api.get<ApiEnvelope<CacheStatus>>('/api/v1/cache/status'),
      ]);
      setMetrics(metricsResponse.data.data);
      setGateway(gatewayResponse.data.data);
      setCache(cacheResponse.data.data);
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function clearCache() {
    setNotice('');
    setClearing(true);
    try {
      const response = await api.post<ApiEnvelope<{ cleared: boolean }>>('/api/v1/cache/clear');
      setNotice(response.data.message);
    } catch (reason) {
      setNotice(getErrorMessage(reason));
    } finally {
      setClearing(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-sm font-semibold text-accent">ADMINISTRATION</p><h1 className="mt-1 text-3xl font-semibold text-ink">Monitoring</h1><p className="mt-2 text-sm text-muted">Privileged telemetry and cache controls from the live API.</p></div>
        <button onClick={() => void refresh()} disabled={loading} className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-50">{loading ? 'Loading…' : 'Refresh'}</button>
      </div>
      {error && <ErrorState message={error} />}
      {loading && !metrics ? <LoadingState /> : metrics && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total requests" value={metrics.totalRequests} detail="Observed in this process" icon="↗" />
            <StatCard label="Successful" value={metrics.successfulRequests} detail="2xx and 3xx responses" icon="✓" />
            <StatCard label="Failed" value={metrics.failedRequests} detail="4xx and 5xx responses" icon="!" />
            <StatCard label="Rate limited" value={metrics.rateLimitedRequests} detail="429 responses observed" icon="⏱" />
          </div>
          <div className="grid gap-6 xl:grid-cols-[1.4fr_.6fr]">
            <Panel title="Performance and activity">
              <div className="grid gap-4 sm:grid-cols-3">
                <Metric label="Average response" value={`${metrics.averageResponseTimeMs} ms`} />
                <Metric label="Slow requests" value={metrics.slowRequests} />
                <Metric label="Slow threshold" value={`${metrics.slowRequestThresholdMs} ms`} />
              </div>
              <div className="mt-6 overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="text-xs uppercase tracking-wide text-muted"><tr><th className="pb-3">Request</th><th className="pb-3">Request ID</th><th className="pb-3">Status</th><th className="pb-3 text-right">Duration</th></tr></thead>
                  <tbody>
                    {metrics.recentRequests.map((item) => <tr key={item.requestId} className="border-t border-slate-100">
                      <td className="py-3"><span className="mr-2 text-[10px] font-bold text-accent">{item.method}</span><span className="font-mono text-xs">{item.path}</span></td>
                      <td className="max-w-32 truncate py-3 font-mono text-xs text-muted" title={item.requestId}>{item.requestId}</td>
                      <td className={`py-3 ${item.statusCode < 400 ? 'text-emerald-700' : 'text-rose-700'}`}>{item.statusCode}</td>
                      <td className="py-3 text-right">{item.durationMs} ms</td>
                    </tr>)}
                  </tbody>
                </table>
                {!metrics.recentRequests.length && <p className="py-5 text-sm text-muted">No requests recorded yet.</p>}
              </div>
            </Panel>
            <div className="space-y-6">
              <Panel title="Redis connection">
                <div className="flex items-center justify-between"><span className="text-sm text-muted">Cache service</span><StatusPill value={cache?.redis} /></div>
                <p className="mt-4 text-xs leading-5 text-muted">Cache status reflects the active Redis connection. If Redis is unavailable, the backend cache uses process-local storage.</p>
              </Panel>
              <Panel title="Gateway health">
                <div className="space-y-4">
                  <div className="flex justify-between gap-3"><span className="text-sm text-muted">Gateway</span><StatusPill value={gateway?.status} /></div>
                  <div className="flex justify-between gap-3"><span className="text-sm text-muted">PostgreSQL</span><StatusPill value={gateway?.database} /></div>
                  <div className="flex justify-between gap-3"><span className="text-sm text-muted">Uptime</span><span className="text-sm font-medium">{gateway ? `${Math.floor(gateway.uptimeSeconds / 60)} min` : '—'}</span></div>
                </div>
              </Panel>
              <Panel title="Cache controls">
                {notice && <p role="status" className="mb-3 rounded-lg bg-blue-50 p-3 text-sm text-blue-700">{notice}</p>}
                <button onClick={() => void clearCache()} disabled={clearing} className="w-full rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50">{clearing ? 'Clearing…' : 'Clear cache'}</button>
              </Panel>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs uppercase tracking-wide text-muted">{label}</p><p className="mt-2 text-xl font-semibold text-ink">{value}</p></div>;
}
