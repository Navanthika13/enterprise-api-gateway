import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { api } from './api';

interface AuthContextValue {
  token: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState(() => sessionStorage.getItem('gateway-token'));
  const value = useMemo<AuthContextValue>(() => ({
    token,
    async login(email, password) {
      const { data } = await api.post('/api/v1/auth/login', { email, password });
      const accessToken = data.data.accessToken as string;
      sessionStorage.setItem('gateway-token', accessToken);
      setToken(accessToken);
    },
    logout() {
      sessionStorage.removeItem('gateway-token');
      setToken(null);
    },
  }), [token]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { token } = useAuth();
  if (!token) return <Navigate to="/login" replace />;
  return children;
}
