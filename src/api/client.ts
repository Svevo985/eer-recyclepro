// ============================================================
// API Client — Wrapper per le chiamate al server EER RecyclePro
// Autenticazione: cookie httpOnly (credentials: 'include')
// ============================================================

const API_BASE = (import.meta as any).env?.VITE_API_URL || 'http://localhost:3000';

// ============================================================
// Fetch wrapper con gestione errori sicura
// Usa cookie httpOnly per l'autenticazione (no JWT in localStorage)
// ============================================================

async function fetchApi(url: string, options: RequestInit = {}): Promise<any> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: 'include', // Invia cookie httpOnly automaticamente
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(data?.error || `Errore API: ${response.status}`);
  }

  return data;
}

// ============================================================
// EER Codes
// ============================================================

export async function getEERCodes() {
  const data = await fetchApi(`${API_BASE}/api/eer`);
  return data.data;
}

export async function getEERByCodice(codice: string) {
  const sanitized = encodeURIComponent(codice.trim());
  if (!sanitized || sanitized.length > 20) {
    throw new Error('Codice EER non valido');
  }
  const data = await fetchApi(`${API_BASE}/api/eer/${sanitized}`);
  return data.data;
}

export async function searchEER(q: string, pericoloso?: string) {
  const sanitized = encodeURIComponent(q.trim());
  if (!sanitized || sanitized.length > 100) {
    throw new Error('Query non valida');
  }
  const params = new URLSearchParams({ q: q.trim() });
  if (pericoloso) params.set('pericoloso', pericoloso);
  const data = await fetchApi(`${API_BASE}/api/eer/search?${params}`);
  return { results: data.data, count: data.count };
}

// ============================================================
// Companies
// ============================================================

export async function getCompanies() {
  const data = await fetchApi(`${API_BASE}/api/companies`);
  return data.data;
}

export async function getCompanyById(id: string) {
  const sanitized = encodeURIComponent(id.trim());
  const data = await fetchApi(`${API_BASE}/api/companies/${sanitized}`);
  return data.data;
}

export async function getCompaniesForEER(codice: string) {
  const sanitized = encodeURIComponent(codice.trim());
  const data = await fetchApi(`${API_BASE}/api/eer/${sanitized}/companies`);
  return { companies: data.data, count: data.count };
}

// ============================================================
// Auth
// ============================================================

export async function registerUser(name: string, email: string, password: string) {
  if (!name || name.length < 2 || name.length > 100) {
    throw new Error('Nome non valido');
  }
  if (!email || !email.includes('@') || email.length > 255) {
    throw new Error('Email non valida');
  }
  if (password.length < 8) {
    throw new Error('La password deve avere almeno 8 caratteri');
  }

  const data = await fetchApi(`${API_BASE}/api/auth/register`, {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
  return data.user;
}

export async function loginUser(email: string, password: string) {
  if (!email || !email.includes('@')) {
    throw new Error('Email non valida');
  }

  const data = await fetchApi(`${API_BASE}/api/auth/login`, {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
  return data.user;
}

export async function logoutUser() {
  await fetchApi(`${API_BASE}/api/auth/logout`, { method: 'POST' }).catch(() => null);
}

export async function getCurrentUser() {
  const data = await fetchApi(`${API_BASE}/api/me`).catch(() => null);
  if (!data?.success || !data.user) return null;
  return data.user;
}

// ============================================================
// Purchases
// ============================================================

export async function createPurchase(eerId: string) {
  if (!eerId || typeof eerId !== 'string' || eerId.length > 50) {
    throw new Error('ID non valido');
  }
  const data = await fetchApi(`${API_BASE}/api/purchases`, {
    method: 'POST',
    body: JSON.stringify({ eer_id: eerId }),
  });
  return data.purchase;
}

export async function getUserPurchases() {
  const data = await fetchApi(`${API_BASE}/api/me/purchases`).catch(() => null);
  if (!data?.success) return [];
  return Array.isArray(data.purchases) ? data.purchases : [];
}

// ============================================================
// Recent Searches
// ============================================================

export async function addRecentSearch(query: string) {
  if (!query || query.length < 2 || query.length > 200) return;
  await fetchApi(`${API_BASE}/api/searches`, {
    method: 'POST',
    body: JSON.stringify({ query: query.trim() }),
  });
}

export async function getRecentSearches() {
  const data = await fetchApi(`${API_BASE}/api/searches`).catch(() => null);
  if (!data?.success) return [];
  return data.searches;
}

export async function clearRecentSearches() {
  await fetchApi(`${API_BASE}/api/searches`, { method: 'DELETE' });
}

// ============================================================
// GDPR
// ============================================================

export async function exportUserData() {
  const data = await fetchApi(`${API_BASE}/api/me/export`).catch(() => null);
  if (!data?.success) throw new Error('Esportazione fallita');
  return data.data;
}

export async function deleteAccount() {
  await fetchApi(`${API_BASE}/api/me/account`, { method: 'DELETE' }).catch(() => null);
}

// ============================================================
// Health Check
// ============================================================

export async function checkHealth() {
  try {
    const data = await fetchApi(`${API_BASE}/api/health`).catch(() => null);
    return data?.status === 'ok';
  } catch {
    return false;
  }
}
