import { useState, type FormEvent } from 'react';
import { api, getErrorMessage } from '../api';
import { ErrorState, Panel } from '../components/ui';

const examples = [
  { label: 'Protected endpoint (GET)', method: 'GET', path: '/api/v1/security/protected' },
  { label: 'Admin endpoint (GET)', method: 'GET', path: '/api/v1/security/admin' },
  { label: 'Validate payload (POST)', method: 'POST', path: '/api/v1/security/validate' },
  { label: 'Gateway health (GET)', method: 'GET', path: '/api/v1/gateway/status' },
] as const;

export default function ApiTester() {
  const [selected, setSelected] = useState(0);
  const [body, setBody] = useState('{\n  "name": "Sample request",\n  "message": "Hello gateway"\n}');
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const example = examples[selected];

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setResult('');
    try {
      const response = await api.request({
        method: example.method,
        url: example.path,
        ...(example.method === 'POST' ? { data: JSON.parse(body) } : {}),
      });
      setResult(JSON.stringify(response.data, null, 2));
    } catch (reason) {
      setError(getErrorMessage(reason));
      const response = (reason as { response?: { data?: unknown } }).response?.data;
      if (response) setResult(JSON.stringify(response, null, 2));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div><p className="text-sm font-semibold text-accent">DEVELOPER TOOLS</p><h1 className="mt-1 text-3xl font-semibold text-ink">API tester</h1><p className="mt-2 text-sm text-muted">Send requests through the configured gateway using your current session token.</p></div>
      <div className="grid gap-6 xl:grid-cols-[.8fr_1.2fr]">
        <Panel title="Request">
          <form onSubmit={submit} className="space-y-5">
            <label className="block text-sm font-medium text-slate-700" htmlFor="example">Example endpoint
              <select id="example" value={selected} onChange={(event) => setSelected(Number(event.target.value))} className="mt-2 block w-full rounded-xl border border-slate-200 bg-white px-3 py-3 outline-none focus:border-accent">
                {examples.map((item, index) => <option key={item.path} value={index}>{item.label} · {item.path}</option>)}
              </select>
            </label>
            <div className="flex items-center gap-2 rounded-xl bg-slate-50 p-3"><span className="rounded bg-blue-100 px-2 py-1 text-xs font-bold text-accent">{example.method}</span><code className="break-all text-sm text-slate-700">{example.path}</code></div>
            {example.method === 'POST' && <label className="block text-sm font-medium text-slate-700" htmlFor="body">JSON body<textarea id="body" value={body} onChange={(event) => setBody(event.target.value)} rows={7} className="mt-2 block w-full rounded-xl border border-slate-200 p-3 font-mono text-xs outline-none focus:border-accent" /></label>}
            <button disabled={busy} className="w-full rounded-xl bg-accent px-4 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{busy ? 'Sending request…' : 'Send request'}</button>
          </form>
        </Panel>
        <Panel title="Response">
          {error && <ErrorState message={error} />}
          {result ? <pre className="max-h-[560px] overflow-auto rounded-xl bg-slate-950 p-4 text-xs leading-6 text-emerald-200">{result}</pre> : <div className="grid min-h-48 place-items-center rounded-xl bg-slate-50 text-sm text-muted">Response data will appear here.</div>}
        </Panel>
      </div>
    </div>
  );
}
