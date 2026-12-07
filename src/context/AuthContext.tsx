import React, {createContext, useContext, useState, useEffect, useCallback} from 'react';
import type {Tenant, UserRole} from '../types/models';

export interface AuthUser {
  uid: string;
  email?: string;
  phone?: string;
  name: string;
  tenantId: string;
  role: UserRole;
}

interface AuthContextValue {
  token: string | null;
  user: AuthUser | null;
  tenant: Tenant | null;
  allTenants: {id: string; slug: string; brandName: string; subtitle?: string}[];
  setupRequired: boolean;
  hasDemoData: boolean;
  loading: boolean;
  setSession: (
    token: string,
    user: AuthUser,
    tenant: Tenant,
    allTenants: {id: string; slug: string; brandName: string; subtitle?: string}[]
  ) => void;
  refreshSession: () => Promise<void>;
  switchTenant: (tenantId: string) => Promise<void>;
  logout: () => Promise<void>;
  authFetch: (url: string, options?: RequestInit) => Promise<Response>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({children}: {children: React.ReactNode}) {
  // Security requirement: Keep auth session token in React memory only (never localStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [allTenants, setAllTenants] = useState<
    {id: string; slug: string; brandName: string; subtitle?: string}[]
  >([]);
  const [setupRequired, setSetupRequired] = useState<boolean>(false);
  const [hasDemoData, setHasDemoData] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  const checkAuthStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/status');
      if (res.ok) {
        const data = (await res.json()) as {setupRequired: boolean; hasDemoData: boolean};
        setSetupRequired(Boolean(data.setupRequired));
        setHasDemoData(Boolean(data.hasDemoData));
      }
    } catch {
      // Ignore network error during initial boot
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void checkAuthStatus();
  }, [checkAuthStatus]);

  const authFetch = useCallback(
    async (url: string, options: RequestInit = {}): Promise<Response> => {
      const headers = new Headers(options.headers || {});
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }
      return fetch(url, {
        ...options,
        headers,
      });
    },
    [token]
  );

  const setSession = useCallback(
    (
      newToken: string,
      newUser: AuthUser,
      newTenant: Tenant,
      tenantsList: {id: string; slug: string; brandName: string; subtitle?: string}[]
    ) => {
      setToken(newToken);
      setUser(newUser);
      setTenant(newTenant);
      setAllTenants(tenantsList);
      setSetupRequired(false);
    },
    []
  );

  const refreshSession = useCallback(async () => {
    await checkAuthStatus();
    if (!token) return;
    const res = await authFetch('/api/auth/me');
    if (res.ok) {
      const data = (await res.json()) as {
        user: AuthUser;
        tenant: Tenant;
        allTenants: {id: string; slug: string; brandName: string; subtitle?: string}[];
      };
      setUser(data.user);
      setTenant(data.tenant);
      setAllTenants(data.allTenants);
    }
  }, [authFetch, checkAuthStatus, token]);

  const switchTenant = useCallback(
    async (tenantId: string) => {
      const res = await authFetch('/api/auth/switch-tenant', {
        method: 'POST',
        body: JSON.stringify({tenantId}),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          token: string;
          tenant: Tenant;
          allTenants?: {id: string; slug: string; brandName: string; subtitle?: string}[];
        };
        setToken(data.token);
        setTenant(data.tenant);
        if (data.allTenants) setAllTenants(data.allTenants);
      }
    },
    [authFetch]
  );

  const logout = useCallback(async () => {
    setToken(null);
    setUser(null);
    setTenant(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        tenant,
        allTenants,
        setupRequired,
        hasDemoData,
        loading,
        setSession,
        refreshSession,
        switchTenant,
        logout,
        authFetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
