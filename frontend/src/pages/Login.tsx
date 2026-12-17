import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { getErrorMessage } from '../api';

export default function Login() {
  const { token, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (token) return <Navigate to="/" replace />;

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email, password);
      navigate('/', { replace: true });
    } catch (reason) {
      setError(getErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-[1.05fr_.95fr]">
      <div className="hidden flex-col justify-between bg-ink p-12 text-white lg:flex">
        <div className="flex items-center gap-3 text-lg font-semibold">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent">G</span>
          Enterprise Gateway
        </div>
        <div className="max-w-xl pb-10">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[.2em] text-blue-300">Control plane</p>
          <h1 className="text-5xl font-semibold leading-tight">Visibility and control for every API request.</h1>
          <p className="mt-6 max-w-lg leading-7 text-slate-300">Sign in to inspect live gateway health, request performance and security middleware.</p>
        </div>
        <p className="text-xs text-slate-400">Secure access · Live operational telemetry</p>
      </div>
      <div className="flex items-center justify-center px-6 py-12">
        <form onSubmit={submit} className="w-full max-w-md">
          <div className="mb-10 lg:hidden">
            <div className="mb-7 grid h-11 w-11 place-items-center rounded-xl bg-accent font-bold text-white">G</div>
            <p className="text-sm font-semibold uppercase tracking-widest text-accent">Enterprise Gateway</p>
          </div>
          <p className="text-sm font-semibold text-accent">ADMIN CONSOLE</p>
          <h2 className="mt-3 text-3xl font-semibold text-ink">Welcome back</h2>
          <p className="mt-2 text-sm text-muted">Sign in with an account provisioned in the gateway.</p>
          {error && <div role="alert" className="mt-6 rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</div>}
          <label className="mt-8 block text-sm font-medium text-slate-700" htmlFor="email">Email address</label>
          <input id="email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-accent focus:ring-4 focus:ring-blue-100" />
          <label className="mt-5 block text-sm font-medium text-slate-700" htmlFor="password">Password</label>
          <input id="password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none transition focus:border-accent focus:ring-4 focus:ring-blue-100" />
          <button disabled={busy} className="mt-7 w-full rounded-xl bg-accent px-4 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60">
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
          <p className="mt-5 text-center text-xs text-muted">Admin account is created through the backend seed command.</p>
        </form>
      </div>
    </main>
  );
}
