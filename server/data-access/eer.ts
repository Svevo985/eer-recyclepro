// ============================================================
// EER RecyclePro — EER Code Repository
// ============================================================

import { getDbAsync, DBAdapter } from '../db/index';

export interface EERCode {
  id: string;
  codice: string;
  descrizione: string;
  pericoloso: boolean;
  categoria: string;
  istruzioni_smaltimento: string;
  normativa_riferimento: string;
  note_deposito_temporaneo: string;
  costi_medio_smaltimento: string;
  last_verified: string | null;
  data_version: string;
  created_at: string;
}

export async function getAllEERCodes(limit: number = 1000): Promise<EERCode[]> {
  const db = await getDbAsync();
  return db.query<EERCode>(
    'SELECT * FROM eer_codes ORDER BY codice LIMIT $1',
    [limit]
  );
}

export async function getEERByCodice(codice: string): Promise<EERCode | null> {
  const db = await getDbAsync();
  const result = await db.get<EERCode>(
    'SELECT * FROM eer_codes WHERE codice = $1',
    [codice]
  );
  return result || null;
}

export async function searchEER(q: string, pericoloso?: boolean, limit: number = 50): Promise<EERCode[]> {
  const safeQ = q.replace(/[%_]/g, '\\$&');
  let sql = `
    SELECT * FROM eer_codes
    WHERE (codice LIKE $1 ESCAPE '\\'
       OR descrizione LIKE $2 ESCAPE '\\'
       OR categoria LIKE $3 ESCAPE '\\')
  `;

  const params: any[] = [`%${safeQ}%`, `%${safeQ}%`, `%${safeQ}%`];

  if (pericoloso !== undefined) {
    sql += ` AND pericoloso = $4`;
    params.push(pericoloso ? true : false);
  }

  sql += ` ORDER BY codice LIMIT $${params.length + 1}`;
  params.push(limit);

  const db = await getDbAsync();
  return db.query<EERCode>(sql, params);
}

export async function getCompaniesForEER(codice: string): Promise<any[]> {
  const safeCodice = codice.replace(/[%_]/g, '\\$&');
  const db = await getDbAsync();
  return db.query(
    `SELECT c.* FROM companies c
     JOIN eer_company_map m ON c.id = m.company_id
     JOIN eer_codes e ON m.eer_id = e.id
     WHERE e.codice = $1
     ORDER BY c.rating DESC`,
    [safeCodice]
  );
}

export async function getAllCompanies(): Promise<any[]> {
  const db = await getDbAsync();
  return db.query('SELECT * FROM companies ORDER BY nome_azienda LIMIT $1', [1000]);
}

export async function getCompanyById(id: string): Promise<any | null> {
  const db = await getDbAsync();
  const result = await db.get('SELECT * FROM companies WHERE id = $1', [id]);
  return result || null;
}

// ============================================================
// ADMIN CRUD — Scrittura su PostgreSQL
// ============================================================

export async function createEERCode(input: {
  codice: string;
  descrizione: string;
  pericoloso: boolean;
  categoria: string;
  istruzioni_smaltimento: string;
  normativa_riferimento: string;
  note_deposito_temporaneo: string;
  costi_medio_smaltimento: string;
}): Promise<string> {
  const db = await getDbAsync();
  const id = `eer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  await db.run(
    `INSERT INTO eer_codes (
      id, codice, descrizione, pericoloso, categoria,
      istruzioni_smaltimento, normativa_riferimento,
      note_deposito_temporaneo, costi_medio_smaltimento,
      data_version
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [
      id,
      input.codice,
      input.descrizione,
      input.pericoloso ? true : false,
      input.categoria,
      input.istruzioni_smaltimento || 'Seguire le disposizioni della normativa regionale vigente.',
      input.normativa_riferimento || 'D.Lgs. 152/2006 (Testo Unico Ambientale)',
      input.note_deposito_temporaneo || 'Raggruppamento temporaneo in idonei recipienti etichettati.',
      input.costi_medio_smaltimento || 'Su preventivo in base al quantitativo.',
      '2026-07-31',
    ]
  );
  return id;
}

export async function updateEERCode(
  id: string,
  input: Partial<{
    codice: string;
    descrizione: string;
    pericoloso: boolean;
    categoria: string;
    istruzioni_smaltimento: string;
    normativa_riferimento: string;
    note_deposito_temporaneo: string;
    costi_medio_smaltimento: string;
  }>
): Promise<void> {
  const db = await getDbAsync();
  await db.run(
    `UPDATE eer_codes SET
      codice = COALESCE($2, codice),
      descrizione = COALESCE($3, descrizione),
      pericoloso = COALESCE($4, pericoloso),
      categoria = COALESCE($5, categoria),
      istruzioni_smaltimento = COALESCE($6, istruzioni_smaltimento),
      normativa_riferimento = COALESCE($7, normativa_riferimento),
      note_deposito_temporaneo = COALESCE($8, note_deposito_temporaneo),
      costi_medio_smaltimento = COALESCE($9, costi_medio_smaltimento)
     WHERE id = $1`,
    [
      id,
      input.codice,
      input.descrizione,
      input.pericoloso !== undefined ? (input.pericoloso ? true : false) : null,
      input.categoria,
      input.istruzioni_smaltimento,
      input.normativa_riferimento,
      input.note_deposito_temporaneo,
      input.costi_medio_smaltimento,
    ]
  );
}

export async function deleteEERCode(id: string): Promise<void> {
  const db = await getDbAsync();
  await db.run('DELETE FROM eer_company_map WHERE eer_id = $1', [id]);
  await db.run('DELETE FROM eer_codes WHERE id = $1', [id]);
}

export async function createCompany(input: {
  nome_azienda: string;
  p_iva?: string;
  indirizzo?: string;
  regione?: string;
  telefono?: string;
  email?: string;
  sito_web?: string;
  autorizzazione_albo?: string;
  rating?: number;
}): Promise<string> {
  const db = await getDbAsync();
  const id = `comp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  await db.run(
    `INSERT INTO companies (
      id, nome_azienda, p_iva, indirizzo, regione, telefono, email, sito_web, autorizzazione_albo, rating
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [
      id,
      input.nome_azienda,
      input.p_iva || 'IT' + Math.floor(Math.random() * 89999999999 + 10000000000),
      input.indirizzo || 'Via Industriale 1',
      input.regione || 'Lombardia',
      input.telefono || '+39 02 1234567',
      input.email || 'info@impiantoriciclo.it',
      input.sito_web || 'https://www.impiantoriciclo.it',
      input.autorizzazione_albo || 'MI/12345 Albo Gestori',
      input.rating || 4.8,
    ]
  );
  return id;
}

export async function linkEERCompanyMap(eerId: string, companyId: string): Promise<string> {
  const db = await getDbAsync();
  const id = `map-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  await db.run(
    'INSERT INTO eer_company_map (id, eer_id, company_id) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
    [id, eerId, companyId]
  );
  return id;
}
