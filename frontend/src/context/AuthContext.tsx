import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import type { AuthResponse, User } from '../api/types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<void>;
  googleLogin: (credential: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function saveAuth(response: AuthResponse): User {
  localStorage.setItem('snaplink_token', response.token);
  return response.user;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const handleUnauthorized = () => {
      setUser(null);
      setLoading(false);
      navigate('/login', { replace: true });
    };

    window.addEventListener('snaplink:unauthorized', handleUnauthorized);

    const token = localStorage.getItem('snaplink_token');
    if (!token) {
      setLoading(false);
    } else {
      api
        .get<{ user: User }>('/api/auth/me')
        .then(({ data }) => {
          if (active) setUser(data.user);
        })
        .catch(() => {
          if (active) {
            localStorage.removeItem('snaplink_token');
            setUser(null);
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }

    return () => {
      active = false;
      window.removeEventListener('snaplink:unauthorized', handleUnauthorized);
    };
  }, [navigate]);

  const login = useCallback(async (email: string, password: string) => {
    const { data } = await api.post<AuthResponse>('/api/auth/login', { email, password });
    setUser(saveAuth(data));
  }, []);

  const signup = useCallback(async (name: string, email: string, password: string) => {
    const { data } = await api.post<AuthResponse>('/api/auth/register', { name, email, password });
    setUser(saveAuth(data));
  }, []);

  const googleLogin = useCallback(async (credential: string) => {
    const { data } = await api.post<AuthResponse>('/api/auth/google', { credential });
    setUser(saveAuth(data));
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('snaplink_token');
    setUser(null);
    navigate('/login', { replace: true });
  }, [navigate]);

  const value = useMemo(
    () => ({ user, loading, login, signup, googleLogin, logout }),
    [user, loading, login, signup, googleLogin, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider.');
  }
  return context;
}
