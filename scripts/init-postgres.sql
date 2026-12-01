-- ============================================================
-- EER RecyclePro — PostgreSQL Initial Schema (migration target)
-- Questo file viene eseguito solo al primo avvio del container
-- ============================================================

-- Users (minimizzato: solo i campi strettamente necessari)
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    auth_provider TEXT NOT NULL DEFAULT 'email' CHECK (auth_provider IN ('email', 'google')),
    auth_provider_id TEXT,  -- Google sub ID per OAuth
    password_hash TEXT,     -- NULL se auth_provider = 'google'
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'locked', 'deleted')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_login_at TIMESTAMPTZ,
    login_attempts INTEGER NOT NULL DEFAULT 0,
    locked_until TIMESTAMPTZ
);

-- EER Codes
CREATE TABLE IF NOT EXISTS eer_codes (
    id TEXT PRIMARY KEY,
    codice TEXT NOT NULL UNIQUE CHECK (length(codice) <= 20),
    descrizione TEXT NOT NULL,
    pericoloso BOOLEAN NOT NULL DEFAULT FALSE,
    categoria TEXT NOT NULL,
    istruzioni_smaltimento TEXT NOT NULL,
    normativa_riferimento TEXT NOT NULL,
    note_deposito_temporaneo TEXT NOT NULL,
    costi_medio_smaltimento TEXT NOT NULL,
    last_verified DATE,
    data_version TEXT NOT NULL DEFAULT 'v1.0',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Companies
CREATE TABLE IF NOT EXISTS companies (
    id TEXT PRIMARY KEY,
    nome_azienda TEXT NOT NULL CHECK (length(nome_azienda) <= 255),
    regione TEXT NOT NULL,
    province_servite TEXT NOT NULL,  -- JSONB array as text
    autorizzazione_albo TEXT NOT NULL,
    indirizzo TEXT,
    telefono TEXT,
    email TEXT,
    sito_web TEXT,
    rating REAL NOT NULL DEFAULT 5.0,
    distanza_km REAL,
    last_verified DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- EER-Company Mapping
CREATE TABLE IF NOT EXISTS eer_company_map (
    eer_id TEXT NOT NULL REFERENCES eer_codes(id) ON DELETE CASCADE,
    company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    PRIMARY KEY (eer_id, company_id)
);

-- Purchases (transizioni verso Stripe)
CREATE TABLE IF NOT EXISTS purchases (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id),
    eer_id TEXT NOT NULL REFERENCES eer_codes(id),
    amount REAL NOT NULL DEFAULT 9.99,
    status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('completed', 'pending', 'failed', 'refunded')),
    stripe_payment_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Recent Searches
CREATE TABLE IF NOT EXISTS recent_searches (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id),
    query TEXT NOT NULL CHECK (length(query) <= 200),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Audit Log
CREATE TABLE IF NOT EXISTS audit_log (
    id TEXT PRIMARY KEY,
    action TEXT NOT NULL,
    user_id TEXT REFERENCES users(id),
    ip_address TEXT,
    details TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Sessions (cookie-based, sostituisce JWT)
CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    ip_address TEXT,
    user_agent TEXT,
    expires_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Roles
CREATE TABLE IF NOT EXISTS roles (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE CHECK (length(name) <= 50),
    description TEXT
);

-- User Roles
CREATE TABLE IF NOT EXISTS user_roles (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id TEXT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, role_id)
);

-- Billing Customers (Stripe)
CREATE TABLE IF NOT EXISTS billing_customers (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    stripe_customer_id TEXT NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Subscriptions (Stripe come fonte di verità, locale come proiezione)
CREATE TABLE IF NOT EXISTS subscriptions (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    stripe_subscription_id TEXT NOT NULL UNIQUE,
    stripe_price_id TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('active', 'past_due', 'canceled', 'incomplete', 'incomplete_expired', 'trialing', 'unpaid')),
    current_period_start TIMESTAMPTZ,
    current_period_end TIMESTAMPTZ,
    cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE,
    canceled_at TIMESTAMPTZ,
    trial_end TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Invoices (proiezione locale)
CREATE TABLE IF NOT EXISTS invoices (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    stripe_invoice_id TEXT NOT NULL UNIQUE,
    stripe_subscription_id TEXT NOT NULL REFERENCES subscriptions(stripe_subscription_id),
    amount_paid REAL NOT NULL,
    currency TEXT NOT NULL DEFAULT 'EUR',
    status TEXT NOT NULL CHECK (status IN ('paid', 'uncollectible', 'draft', 'pending', 'void', 'finalized')),
    billing_reason TEXT,
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Stripe Events (webhook dedup)
CREATE TABLE IF NOT EXISTS stripe_events (
    id TEXT PRIMARY KEY,
    stripe_event_id TEXT NOT NULL UNIQUE,
    type TEXT NOT NULL,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    status TEXT NOT NULL DEFAULT 'processed' CHECK (status IN ('processed', 'failed', 'pending')),
    payload_hash TEXT NOT NULL
);

-- MFA Secrets (admin TOTP)
CREATE TABLE IF NOT EXISTS mfa_secrets (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    secret TEXT NOT NULL,
    backup_codes TEXT NOT NULL,  -- JSON array of hashed codes
    enabled BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Admin Audit Logs (azioni amministrative)
CREATE TABLE IF NOT EXISTS admin_audit_logs (
    id TEXT PRIMARY KEY,
    admin_id TEXT NOT NULL REFERENCES users(id),
    action TEXT NOT NULL,
    target_type TEXT,
    target_id TEXT,
    ip_address TEXT,
    details TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- Indexes
-- ============================================================

-- EER Codes
CREATE INDEX IF NOT EXISTS idx_eer_codice ON eer_codes(codice);
CREATE INDEX IF NOT EXISTS idx_eer_descrizione ON eer_codes(descrizione);
CREATE INDEX IF NOT EXISTS idx_eer_categoria ON eer_codes(categoria);
CREATE INDEX IF NOT EXISTS idx_eer_pericoloso ON eer_codes(pericoloso);

-- Companies
CREATE INDEX IF NOT EXISTS idx_company_regione ON companies(regione);
CREATE INDEX IF NOT EXISTS idx_company_rating ON companies(rating);

-- Purchases
CREATE INDEX IF NOT EXISTS idx_purchases_user ON purchases(user_id);
CREATE INDEX IF NOT EXISTS idx_purchases_status ON purchases(status);

-- Recent Searches
CREATE INDEX IF NOT EXISTS idx_recent_searches_user ON recent_searches(user_id);
CREATE INDEX IF NOT EXISTS idx_recent_searches_created ON recent_searches(created_at);

-- Users
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_auth_provider_id ON users(auth_provider_id);
CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);

-- Audit Log
CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_log(action);
CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_log(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(created_at);

-- Sessions
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

-- Roles
CREATE INDEX IF NOT EXISTS idx_roles_name ON roles(name);

-- Billing Customers
CREATE INDEX IF NOT EXISTS idx_billing_customers_user ON billing_customers(user_id);

-- Subscriptions
CREATE INDEX IF NOT EXISTS idx_subscriptions_user ON subscriptions(user_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);
CREATE INDEX IF NOT EXISTS idx_subscriptions_period ON subscriptions(current_period_end);

-- Invoices
CREATE INDEX IF NOT EXISTS idx_invoices_user ON invoices(user_id);
CREATE INDEX IF NOT EXISTS idx_invoices_status ON invoices(status);
CREATE INDEX IF NOT EXISTS idx_invoices_paid_at ON invoices(paid_at);

-- Stripe Events
CREATE INDEX IF NOT EXISTS idx_stripe_events_type ON stripe_events(type);
CREATE INDEX IF NOT EXISTS idx_stripe_events_processed ON stripe_events(processed_at);

-- MFA
CREATE INDEX IF NOT EXISTS idx_mfa_user ON mfa_secrets(user_id);
CREATE INDEX IF NOT EXISTS idx_mfa_enabled ON mfa_secrets(enabled);

-- Admin Audit
CREATE INDEX IF NOT EXISTS idx_admin_audit_admin ON admin_audit_logs(admin_id);
CREATE INDEX IF NOT EXISTS idx_admin_audit_action ON admin_audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_admin_audit_created ON admin_audit_logs(created_at);

-- ============================================================
-- Seed roles
-- ============================================================
INSERT INTO roles (id, name, description) VALUES
    ('role-admin', 'admin', 'Amministratore completo'),
    ('role-user', 'user', 'Utente standard')
ON CONFLICT (name) DO NOTHING;
