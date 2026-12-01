// ============================================================
// exportCSV — Utility per esportare dati in formato CSV
// ============================================================

import type { DisposalCompany } from '../types';

// Sicurezza: sanitizza i valori CSV per prevenire CSV injection
// (es. "=SUM(A1)" o "cmd|' /C calc'!A1" che Excel esegue come formula)
function sanitizeCSV(value: string | number | boolean): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  // Se il valore inizia con =, +, -, @, o tab, precedi con ' per evitare formula injection
  if (/^[\=\+\-\@\t]/.test(str) || str.includes('\n') || str.includes('\r')) {
    return `'${str.replace(/'/g, "''")}`; // escape ' come ''
  }
  return str;
}

// Esporta le aziende autorizzate per un codice EER
export function exportCompaniesToCSV(
  companies: DisposalCompany[],
  eerCode: string
): void {
  // Header CSV
  const headers = [
    'Nome Azienda',
    'Regione',
    'Province Servite',
    'Autorizzazione Albo',
    'Indirizzo',
    'Telefono',
    'Email',
    'Sito Web',
    'Rating',
  ];

  // Righe dati con sanitizzazione
  const rows = companies.map(c => [
    sanitizeCSV(c.nome_azienda),
    sanitizeCSV(c.regione),
    sanitizeCSV(c.province_servite.join('; ')),
    sanitizeCSV(c.autorizzazione_albo),
    sanitizeCSV(c.indirizzo || ''),
    sanitizeCSV(c.telefono || ''),
    sanitizeCSV(c.email || ''),
    sanitizeCSV(c.sito_web || ''),
    sanitizeCSV(c.rating.toFixed(1)),
  ]);

  // Costruisci il contenuto CSV con BOM UTF-8
  const bom = '\uFEFF';
  const csvContent = bom + [headers.join(';'), ...rows.map(r => r.join(';'))].join('\n');

  // Crea e scarica il file
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', `eer_${eerCode.replace(/\s+/g, '_')}_aziende.csv`);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
