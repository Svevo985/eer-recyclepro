// ============================================================
// Sanitizzazione input — Difese XSS/Injection
// ============================================================

/**
 * Valida se una stringa è un URL sicuro.
 * Solo http/https sono consentiti.
 */
export function isValidUrl(url: string): boolean {
  if (!url || url.length > 2048) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Sanitizza un valore per l'inserimento in HTML.
 * Previene XSS da dati utente.
 */
export function sanitizeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

/**
 * Sanitizza un nome utente per prevenire XSS nei display name.
 */
export function sanitizeName(name: string): string {
  if (!name) return '';
  // Rimuovi tag HTML potenzialmente pericolosi
  return sanitizeHtml(name);
}
