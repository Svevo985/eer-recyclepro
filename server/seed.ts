// ============================================================
// EER RecyclePro — Database Seed
// PostgreSQL (SOLO per ambiente di sviluppo. NON in produzione.)
// ============================================================

import 'dotenv/config';
import { Pool } from 'pg';
import bcrypt from 'bcryptjs';
import { v4 as uuid } from 'uuid';

const NODE_ENV = process.env.NODE_ENV || 'development';
const isProduction = NODE_ENV === 'production';

if (isProduction) {
  console.log('🔒 Seed disabilitato in produzione');
  process.exit(0);
}

console.log('🌱 Seed in esecuzione (SOLO DEV — PostgreSQL)');

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'eer_recyclepro',
  user: process.env.DB_USER || 'eer_user',
  password: process.env.DB_PASSWORD || '',
  connectionTimeoutMillis: 10000,
  query_timeout: 10000,
});

async function run(sql: string, params?: any[]): Promise<void> {
  await pool.query(sql, params || []);
}

async function exists(sql: string, params: any[]): Promise<boolean> {
  const result = await pool.query(sql, params);
  return (result.rows.length > 0) as boolean;
}

// --- Schemi tabelle ---
await run(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, name TEXT, email TEXT NOT NULL UNIQUE,
    password_hash TEXT, auth_provider TEXT DEFAULT 'email',
    auth_provider_id TEXT, status TEXT DEFAULT 'active',
    is_premium BOOLEAN DEFAULT FALSE,
    login_attempts INTEGER DEFAULT 0, locked_until TIMESTAMP,
    last_login_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS eer_codes (
    id TEXT PRIMARY KEY, codice TEXT NOT NULL UNIQUE, descrizione TEXT NOT NULL,
    pericoloso BOOLEAN DEFAULT FALSE, categoria TEXT NOT NULL,
    istruzioni_smaltimento TEXT NOT NULL, normativa_riferimento TEXT NOT NULL,
    note_deposito_temporaneo TEXT NOT NULL, costi_medio_smaltimento TEXT NOT NULL,
    last_verified TIMESTAMP, data_version TEXT DEFAULT 'v1.0',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS companies (
    id TEXT PRIMARY KEY, nome_azienda TEXT NOT NULL, regione TEXT NOT NULL,
    province_servite TEXT NOT NULL, autorizzazione_albo TEXT NOT NULL,
    indirizzo TEXT, telefono TEXT, email TEXT, sito_web TEXT,
    rating REAL DEFAULT 5.0, distanza_km REAL, last_verified TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS eer_company_map (
    eer_id TEXT NOT NULL, company_id TEXT NOT NULL,
    PRIMARY KEY (eer_id, company_id),
    FOREIGN KEY (eer_id) REFERENCES eer_codes(id),
    FOREIGN KEY (company_id) REFERENCES companies(id)
  );
  CREATE TABLE IF NOT EXISTS purchases (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, eer_id TEXT NOT NULL,
    amount REAL NOT NULL DEFAULT 9.99, status TEXT DEFAULT 'completed',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS recent_searches (
    id TEXT PRIMARY KEY, user_id TEXT, query TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS audit_log (
    id TEXT PRIMARY KEY, action TEXT NOT NULL, user_id TEXT,
    ip_address TEXT, details TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, ip_address TEXT,
    user_agent TEXT, expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL, updated_at TIMESTAMP NOT NULL
  );
  CREATE TABLE IF NOT EXISTS roles (
    id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, description TEXT
  );
  CREATE TABLE IF NOT EXISTS user_roles (
    user_id TEXT NOT NULL, role_id TEXT NOT NULL,
    PRIMARY KEY (user_id, role_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE
  );
  CREATE TABLE IF NOT EXISTS billing_customers (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL UNIQUE,
    stripe_customer_id TEXT NOT NULL UNIQUE,
    created_at TIMESTAMP NOT NULL, updated_at TIMESTAMP NOT NULL
  );
  CREATE TABLE IF NOT EXISTS subscriptions (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, stripe_subscription_id TEXT NOT NULL UNIQUE,
    stripe_price_id TEXT NOT NULL, status TEXT NOT NULL,
    current_period_start TIMESTAMP, current_period_end TIMESTAMP,
    cancel_at_period_end BOOLEAN DEFAULT FALSE, canceled_at TIMESTAMP,
    trial_end TIMESTAMP, updated_at TIMESTAMP NOT NULL
  );
  CREATE TABLE IF NOT EXISTS invoices (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, stripe_invoice_id TEXT NOT NULL UNIQUE,
    stripe_subscription_id TEXT NOT NULL, amount_paid REAL NOT NULL,
    currency TEXT NOT NULL DEFAULT 'EUR', status TEXT NOT NULL,
    billing_reason TEXT, paid_at TIMESTAMP, created_at TIMESTAMP NOT NULL
  );
  CREATE TABLE IF NOT EXISTS stripe_events (
    id TEXT PRIMARY KEY, stripe_event_id TEXT NOT NULL UNIQUE,
    type TEXT NOT NULL, processed_at TIMESTAMP NOT NULL,
    status TEXT NOT NULL DEFAULT 'processed', payload_hash TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS mfa_secrets (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL UNIQUE,
    secret TEXT NOT NULL, backup_codes TEXT NOT NULL,
    enabled BOOLEAN DEFAULT FALSE, created_at TIMESTAMP NOT NULL, updated_at TIMESTAMP NOT NULL
  );
  CREATE TABLE IF NOT EXISTS admin_audit_logs (
    id TEXT PRIMARY KEY, admin_id TEXT NOT NULL, action TEXT NOT NULL,
    target_type TEXT, target_id TEXT, ip_address TEXT,
    details TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );
`);
console.log('✅ Schemi tabelle verificati');

// --- EER Codes ---
const eerCodes = [
  { id: 'eer-001', codice: '01 03 02*', pericoloso: true, categoria: 'Rifiuti minerari' },
  { id: 'eer-002', codice: '12 01 12', pericoloso: false, categoria: 'Rifiuti di scavo' },
  { id: 'eer-003', codice: '16 01 07*', pericoloso: true, categoria: 'Rifiuti elettrici' },
  { id: 'eer-004', codice: '16 02 13*', pericoloso: true, categoria: 'Schede elettroniche' },
  { id: 'eer-005', codice: '17 05 04*', pericoloso: true, categoria: 'Rifiuti da costruzione' },
  { id: 'eer-006', codice: '08 03 19*', pericoloso: true, categoria: 'Solventi clorurati' },
  { id: 'eer-007', codice: '13 02 04', pericoloso: false, categoria: 'Oli minerali' },
  { id: 'eer-008', codice: '15 01 06', pericoloso: false, categoria: 'Carta e cartone' },
  { id: 'eer-009', codice: '200101', pericoloso: false, categoria: 'Carta e cartone (E2E)' },
];

let eerCount = 0;
for (const eer of eerCodes) {
  const existsResult = await pool.query('SELECT 1 FROM eer_codes WHERE id = $1', [eer.id]);
  if (existsResult.rows.length === 0) {
    await pool.query(
      `INSERT INTO eer_codes (id, codice, descrizione, pericoloso, categoria,
        istruzioni_smaltimento, normativa_riferimento, note_deposito_temporaneo,
        costi_medio_smaltimento, last_verified, data_version)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        eer.id, eer.codice,
        `Rifiuto EER ${eer.codice} - ${eer.categoria}`,
        eer.pericoloso ? true : false, eer.categoria,
        'Smaltire secondo le normative vigenti in un impianto autorizzato.',
        'D.Lgs. 152/2006 - Codice Ambientale',
        'Deporre in area coperta, asciutta e recintata.',
        '€500 - €2000 per tonnellata (variabile)',
        '2025-06-15', 'v1.0',
      ]
    );
    eerCount++;
  }
}
console.log(`✅ ${eerCodes.length} codici EER (nuovi: ${eerCount})`);

// --- Companies ---
const companies = [
  { id: 'comp-001', nome_azienda: 'EcoVerde S.r.l.', regione: 'Lombardia', autorizzazione_albo: 'A001', rating: 4.8 },
  { id: 'comp-002', nome_azienda: 'RicicloPlus S.p.A.', regione: 'Lombardia', autorizzazione_albo: 'A015', rating: 4.5 },
  { id: 'comp-003', nome_azienda: 'GreenTech S.r.l.', regione: 'Piemonte', autorizzazione_albo: 'A007', rating: 4.9 },
  { id: 'comp-004', nome_azienda: 'EcoAmbiente S.p.A.', regione: 'Toscana', autorizzazione_albo: 'A022', rating: 4.3 },
  { id: 'comp-005', nome_azienda: 'ReTeRiciclo S.r.l.', regione: 'Lazio', autorizzazione_albo: 'A033', rating: 4.6 },
];

let companyCount = 0;
for (const c of companies) {
  const existsResult = await pool.query('SELECT 1 FROM companies WHERE id = $1', [c.id]);
  if (existsResult.rows.length === 0) {
    await pool.query(
      `INSERT INTO companies (id, nome_azienda, regione, province_servite,
        autorizzazione_albo, indirizzo, telefono, email, sito_web, rating, distanza_km, last_verified)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
      [
        c.id, c.nome_azienda, c.regione,
        JSON.stringify(['Milano', 'Roma']),
        c.autorizzazione_albo, 'Via Roma 1', '+39 02 123456',
        `${c.nome_azienda.toLowerCase().replace(/[^a-z]/g, '')}@email.it`,
        `https://${c.nome_azienda.toLowerCase().replace(/[^a-z]/g, '')}.it`,
        c.rating, Math.random() * 50 + 5, '2025-06-15',
      ]
    );
    companyCount++;
  }
}
console.log(`✅ ${companies.length} aziende (nuove: ${companyCount})`);

// --- Mappings ---
const mappings = [
  { eer_id: 'eer-001', company_id: 'comp-001' },
  { eer_id: 'eer-001', company_id: 'comp-002' },
  { eer_id: 'eer-004', company_id: 'comp-001' },
  { eer_id: 'eer-004', company_id: 'comp-003' },
  { eer_id: 'eer-006', company_id: 'comp-002' },
  { eer_id: 'eer-006', company_id: 'comp-004' },
  { eer_id: 'eer-007', company_id: 'comp-003' },
  { eer_id: 'eer-007', company_id: 'comp-005' },
];

let mapCount = 0;
for (const m of mappings) {
  const existsResult = await pool.query(
    'SELECT 1 FROM eer_company_map WHERE eer_id = $1 AND company_id = $2',
    [m.eer_id, m.company_id]
  );
  if (existsResult.rows.length === 0) {
    await pool.query(
      'INSERT INTO eer_company_map (eer_id, company_id) VALUES ($1, $2)',
      [m.eer_id, m.company_id]
    );
    mapCount++;
  }
}
console.log(`✅ ${mappings.length} associazioni (${mapCount} nuove)`);

// --- Demo User (SOLO DEV) ---
const demoPasswordHash = bcrypt.hashSync('demo123', 10);
const demoUser = await pool.query('SELECT id FROM users WHERE email = $1', ['demo@eer-recyclepro.it']);
if (demoUser.rows.length === 0) {
  const userId = uuid();
  await pool.query(
    'INSERT INTO users (id, name, email, password_hash, is_premium) VALUES ($1, $2, $3, $4, $5)',
    [userId, 'Demo User', 'demo@eer-recyclepro.it', demoPasswordHash, false]
  );
  console.log('✅ Demo user creato');
} else {
  console.log('ℹ️  Demo user esistente');
}

// --- Roles ---
const rolesResult = await pool.query("SELECT id FROM roles WHERE name = 'admin'");
if (rolesResult.rows.length === 0) {
  await pool.query(
    "INSERT INTO roles (id, name, description) VALUES ('role-admin', 'admin', 'Amministratore completo'), ('role-user', 'user', 'Utente standard')"
  );
  console.log('✅ Roles inseriti');
} else {
  console.log('ℹ️  Roles esistenti');
}

// --- Indexes ---
const indexes = [
  'idx_eer_codice ON eer_codes(codice)',
  'idx_eer_descrizione ON eer_codes(descrizione)',
  'idx_eer_categoria ON eer_codes(categoria)',
  'idx_eer_pericoloso ON eer_codes(pericoloso)',
  'idx_company_regione ON companies(regione)',
  'idx_company_rating ON companies(rating)',
  'idx_purchases_user ON purchases(user_id)',
  'idx_recent_searches_user ON recent_searches(user_id)',
  'idx_users_email ON users(email)',
  'idx_audit_action ON audit_log(action)',
  'idx_audit_user ON audit_log(user_id)',
  'idx_sessions_user ON sessions(user_id)',
  'idx_sessions_expires ON sessions(expires_at)',
  'idx_billing_customers_user ON billing_customers(user_id)',
  'idx_subscriptions_user ON subscriptions(user_id)',
  'idx_subscriptions_status ON subscriptions(status)',
  'idx_mfa_user ON mfa_secrets(user_id)',
];

let idxCount = 0;
for (const idx of indexes) {
  try {
    await pool.query(`CREATE INDEX IF NOT EXISTS ${idx}`);
    idxCount++;
  } catch {
    // Index might already exist or have conflict — skip silently
  }
}
console.log(`✅ ${indexes.length} indici verificati`);

await pool.end();
console.log('\n✅ Seed completato!');
console.log('⚠️  SOLO per sviluppo — NON eseguire in produzione');
