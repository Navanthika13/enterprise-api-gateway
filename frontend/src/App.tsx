import { useState } from 'react';
import { NavLink, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './auth';
import ApiTester from './pages/ApiTester';
import Login from './pages/Login';
import Monitoring from './pages/Monitoring';
import Overview from './pages/Overview';
import { ProtectedRoute } from './auth';

const navigation = [
  { to: '/', label: 'Overview', icon: '▦', end: true },
  { to: '/monitoring', label: 'Monitoring', icon: '◷', end: false },
  { to: '/api-tester', label: 'API tester', icon: '⌘', end: false },
];

function Shell() {
  const { logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();
  const current = navigation.find((item) => item.to === location.pathname);
  return (
    <div className="min-h-screen bg-canvas lg:flex">
      {menuOpen && <button aria-label="Close navigation" onClick={() => setMenuOpen(false)} className="fixed inset-0 z-30 bg-slate-950/30 lg:hidden" />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white px-4 py-5 transition-transform lg:static lg:translate-x-0 ${menuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center gap-3 px-2">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-accent font-bold text-white">G</span>
          <div><p className="font-semibold text-ink">Gateway</p><p className="text-[11px] text-muted">Control plane</p></div>
        </div>
        <p className="mb-3 mt-10 px-3 text-[10px] font-bold uppercase tracking-[.16em] text-slate-400">Workspace</p>
        <nav className="space-y-1">
          {navigation.map((item) => <NavLink key={item.to} to={item.to} end={item.end} onClick={() => setMenuOpen(false)} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${isActive ? 'bg-blue-50 text-accent' : 'text-slate-600 hover:bg-slate-50'}`}>
            <span className="w-5 text-center text-base">{item.icon}</span>{item.label}
          </NavLink>)}
        </nav>
        <div className="mt-auto rounded-xl bg-slate-50 p-4">
          <p className="text-xs font-semibold text-slate-700">Live telemetry</p>
          <p className="mt-1 text-xs leading-5 text-muted">Metrics refresh from the backend API.</p>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur sm:px-7">
          <div className="flex items-center gap-3">
            <button className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Open menu" onClick={() => setMenuOpen(true)}>☰</button>
            <span className="text-sm text-muted">Gateway / <strong className="font-medium text-ink">{current?.label || 'Dashboard'}</strong></span>
          </div>
          <button onClick={() => { logout(); }} className="rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100">Sign out</button>
        </header>
        <main className="mx-auto max-w-[1500px] p-4 sm:p-7 lg:p-9"><Outlet /></main>
      </div>
    </div>
  );
}

function ProtectedLayout() {
  return <ProtectedRoute><Shell /></ProtectedRoute>;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<ProtectedLayout />}>
        <Route index element={<Overview />} />
        <Route path="monitoring" element={<Monitoring />} />
        <Route path="api-tester" element={<ApiTester />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
