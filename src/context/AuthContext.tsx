import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import type { User, Purchase, CheckoutSession, PaymentIntent } from '../types';
import { loginUser as apiLogin, registerUser as apiRegister, getCurrentUser, getUserPurchases } from '../api/client';

// ============================================================
// Context di Autenticazione
// NOTA: In produzione, l'autenticazione è basata su cookie
// httpOnly. Il frontend verifica l'auth chiamando /api/me.
// ============================================================

const API_BASE = (import.meta as any).env?.VITE_API_URL || 'http://localhost:3000';

const AuthContext = createContext<ReturnType<typeof useAuthProvider> | null>(null);

function useAuthProvider() {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [activeRole, setActiveRole] = useState<'admin' | 'user'>(() => {
    return (localStorage.getItem('eer_demo_role') as 'admin' | 'user') || 'user';
  });

  const switchRole = useCallback((role: 'admin' | 'user') => {
    setActiveRole(role);
    localStorage.setItem('eer_demo_role', role);
    if (user) {
      setUser({ ...user, role });
    }
  }, [user]);

  // Carica stato auth al mount (legge cookie httpOnly via /api/me)
  useEffect(() => {
    let cancelled = false;
    const loadAuth = async () => {
      try {
        const me = await getCurrentUser();
        if (!cancelled && me) {
          const userWithRole = { ...me, role: me.role || activeRole };
          setUser(userWithRole);
          setIsAuthenticated(true);
          // Carica anche gli acquisti
          const purchases = await getUserPurchases();
          if (!cancelled) setPurchases(purchases || []);
        }
      } catch {
        // Non autenticato
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    loadAuth();
    return () => { cancelled = true; };
  }, [activeRole]);

  const register = useCallback(async (name: string, email: string, password: string): Promise<User> => {
    setLoading(true);
    try {
      const user = await apiRegister(name, email, password);
      setUser(user);
      setIsAuthenticated(true);
      return user;
    } finally {
      setLoading(false);
    }
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<User> => {
    setLoading(true);
    try {
      const user = await apiLogin(email, password);
      setUser(user);
      setIsAuthenticated(true);
      return user;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      // Chiama logout API per revocare cookie httpOnly
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    } catch { /* ignora errori logout */ }
    setUser(null);
    setIsAuthenticated(false);
    setPurchases([]);
  }, []);

  const checkUnlock = useCallback((eerCodeId: string): boolean => {
    if (user?.role === 'admin' || activeRole === 'admin') return true;
    return purchases.some(p => (p.eer_code_id === eerCodeId || (p as any).eer_id === eerCodeId) && (p.status === 'completed' || !p.status));
  }, [purchases, user, activeRole]);

  const createCheckoutSession = useCallback(async (eerCodeId: string): Promise<CheckoutSession> => {
    if (!user) throw new Error('Devi essere autenticato');
    const res = await fetch(`${API_BASE}/api/purchases`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eer_id: eerCodeId }),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Errore checkout');
    return { session_id: data.session_id || '', url: data.url || '#', eer_code_id: eerCodeId, amount: 9.99 };
  }, [user]);

  const completePurchase = useCallback((session: CheckoutSession): Purchase | null => {
    if (!user) return null;
    const purchase: Purchase = {
      id: `purch-${Date.now()}`,
      user_id: user.id,
      eer_code_id: session.eer_code_id,
      stripe_payment_id: session.session_id,
      status: 'completed',
      data_acquisto: new Date().toISOString(),
      amount: session.amount,
      eer_codice: '',
    };
    setPurchases(prev => [...prev, purchase]);
    return purchase;
  }, [user]);

  const createPaymentIntent = useCallback(async (eerCodeId: string): Promise<PaymentIntent> => {
    if (!user) throw new Error('Devi essere autenticato');
    const res = await fetch(`${API_BASE}/api/payment/create-intent`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eer_id: eerCodeId, amount_cents: 999 }),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Errore creazione pagamento');
    return { client_secret: data.client_secret, payment_intent_id: data.payment_intent_id, amount: 9.99, eer_code_id: eerCodeId };
  }, [user]);

  return {
    user,
    isAuthenticated,
    loading,
    purchases,
    activeRole,
    switchRole,
    register,
    login,
    logout,
    checkUnlock,
    createCheckoutSession,
    createPaymentIntent,
    completePurchase,
  };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const value = useAuthProvider();
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
