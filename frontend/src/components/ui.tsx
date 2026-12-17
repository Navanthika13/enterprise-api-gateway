import type { ReactNode } from 'react';

export function Panel({ title, action, children, className = '' }: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-2xl border border-slate-200/80 bg-white p-5 shadow-panel sm:p-6 ${className}`}>
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="font-semibold text-ink">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function StatusPill({ value }: { value?: string }) {
  const good = value === 'connected' || value === 'ok' || value === 'operational' || value === 'active';
  return (
    <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${good ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${good ? 'bg-emerald-500' : 'bg-amber-500'}`} />
      {value || 'unknown'}
    </span>
  );
}

export function StatCard({ label, value, detail, icon }: {
  label: string;
  value: string | number;
  detail: string;
  icon: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-panel">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-muted">{label}</p>
          <p className="mt-3 text-3xl font-semibold tracking-tight text-ink">{value}</p>
        </div>
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-lg text-accent">{icon}</span>
      </div>
      <p className="mt-3 text-xs text-muted">{detail}</p>
    </div>
  );
}

export function LoadingState({ label = 'Loading live gateway data…' }: { label?: string }) {
  return <div className="rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-muted">{label}</div>;
}

export function ErrorState({ message }: { message: string }) {
  return <div role="alert" className="rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm text-rose-700">{message}</div>;
}
