// ============================================================
// Codice Backend per documentazione — non viene eseguito
// ============================================================
export const backendApiCode = `// ============================================================
// BACKEND — Node.js + Fastify (performance ottimizzate)
// ============================================================
// npm install fastify @fastify/jwt @fastify/cors stripe pg ioredis

import Fastify from 'fastify';
import jwt from '@fastify/jwt';
import cors from '@fastify/cors';
import Stripe from 'stripe';
import { Pool } from 'pg';
import Redis from 'ioredis';

const fastify = Fastify({ logger: true });

// Plugins
fastify.register(cors, { origin: true });
fastify.register(jwt, {
  secret: process.env.JWT_SECRET,
  sign: { expiresIn: '24h' }
});

// DB Connection Pool
const db = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Redis Cache
const redis = new Redis({
  host: process.env.REDIS_HOST,
  port: 6379,
  maxRetriesPerRequest: 3,
});

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

// ============================================================
// 1. AUTH — POST /api/auth/register
// ============================================================
fastify.post('/api/auth/register', async (request, reply) => {
  const { email, password, name } = request.body;
  const hash = await bcrypt.hash(password, 12);
  const result = await db.query(
    'INSERT INTO users (email, password_hash, name) VALUES ($1, $2, $3) RETURNING id, email, name, created_at',
    [email, hash, name]
  );
  const token = fastify.jwt.sign({ userId: result.rows[0].id });
  reply.status(201).send({ user: result.rows[0], token });
});

// ============================================================
// 2. AUTH — POST /api/auth/login
// ============================================================
fastify.post('/api/auth/login', async (request, reply) => {
  const { email, password } = request.body;
  const result = await db.query(
    'SELECT * FROM users WHERE email = $1',
    [email]
  );
  if (result.rows.length === 0) {
    throw { statusCode: 401, message: 'Credenziali non valide' };
  }
  const valid = await bcrypt.compare(password, result.rows[0].password_hash);
  if (!valid) {
    throw { statusCode: 401, message: 'Credenziali non valide' };
  }
  const token = fastify.jwt.sign({ userId: result.rows[0].id });
  reply.send({ user: { id: result.rows[0].id, email: result.rows[0].email, name: result.rows[0].name }, token });
});

// ============================================================
// 3. RICERCA — GET /api/eer/search?q=... (ANTEPRIMA PUBBLICA)
// ============================================================
fastify.get('/api/eer/search', async (request, reply) => {
  const { q, page = 1, limit = 20 } = request.query;

  // REDIS CACHE: controlla se la query è già in cache
  const cacheKey = 'eer:search:' + q + ':' + page + ':' + limit;
  const cached = await redis.get(cacheKey);
  if (cached) { return JSON.parse(cached); }

  // Query PostgreSQL con FULL-TEXT SEARCH
  const result = await db.query(
    "SELECT id, codice_eer, descrizione, pericoloso, categoria " +
    "FROM eer_codes " +
    "WHERE to_tsvector('italian', descrizione || ' ' || categoria) " +
    "  @@ plainto_tsquery('italian', $1) " +
    "   OR codice_eer ILIKE $2 " +
    "ORDER BY codice_eer ASC " +
    "LIMIT $3 OFFSET $4",
    [q, '%' + q + '%', limit, (page - 1) * limit]
  );

  // Scrittura in cache (TTL 30 min)
  await redis.setex(cacheKey, 1800, JSON.stringify(result.rows));
  return result.rows;
});

// ============================================================
// 4. CHECKOUT — POST /api/checkout/create-session
// ============================================================
fastify.post('/api/checkout/create-session', {
  preHandler: fastify.authenticate
}, async (request, reply) => {
  const { eer_code_id } = request.body;
  const userId = request.userId; // dal JWT

  // Verifica non sia già acquistato
  const existing = await db.query(
    "SELECT id FROM purchases WHERE user_id = $1 AND eer_code_id = $2 AND status = 'completed'",
    [userId, eer_code_id]
  );
  if (existing.rows.length > 0) {
    throw { statusCode: 400, message: 'Codice già acquistato' };
  }

  // Crea Stripe Checkout Session
  const session = await stripe.checkout.sessions.create({
    payment_method_types: ['card'],
    line_items: [{
      price_data: {
        currency: 'eur',
        product_data: {
          name: 'Accesso Codice EER Premium',
          description: 'Informazioni complete smaltimento',
        },
        unit_amount: 999, // €9.99
      },
      quantity: 1,
    }],
    mode: 'payment',
    success_url: process.env.FRONTEND_URL + '/dashboard?success=true',
    cancel_url: process.env.FRONTEND_URL + '/search',
    metadata: { user_id: userId, eer_code_id },
  });

  await db.query(
    "INSERT INTO purchases (user_id, eer_code_id, stripe_payment_id, status, amount) VALUES ($1, $2, $3, 'pending', 9.99)",
    [userId, eer_code_id, session.id]
  );

  return { session_id: session.id, url: session.url };
});

// ============================================================
// 5. DETTAGLIO — GET /api/eer/:id (SOLO SE ACQUISTATO)
// ============================================================
fastify.get('/api/eer/:id', {
  preHandler: fastify.authenticate
}, async (request, reply) => {
  const { id } = request.params;
  const userId = request.userId;

  // Verifica acquisto (paywall server-side)
  const purchase = await db.query(
    "SELECT p.status, p.data_acquisto FROM purchases p WHERE p.user_id = $1 AND p.eer_code_id = $2 AND p.status = 'completed'",
    [userId, id]
  );

  if (purchase.rows.length === 0) {
    throw { statusCode: 403, message: 'Accesso negato: codice non acquistato' };
  }

  const eer = await db.query('SELECT * FROM eer_codes WHERE id = $1', [id]);
  const companies = await db.query(
    "SELECT dc.* FROM disposal_companies dc JOIN eer_company_map ecm ON dc.id = ecm.company_id WHERE ecm.eer_code_id = $1 ORDER BY dc.rating DESC",
    [id]
  );

  return { eer: eer.rows[0], companies: companies.rows };
});

// ============================================================
// 6. STRIPE WEBHOOK — POST /api/webhook/stripe
// ============================================================
fastify.post('/api/webhook/stripe', async (request, reply) => {
  const sig = request.headers['stripe-signature'];
  const event = stripe.webhooks.constructEvent(
    request.body, sig, process.env.STRIPE_WEBHOOK_SECRET
  );

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    await db.query(
      "UPDATE purchases SET status = 'completed' WHERE stripe_payment_id = $1",
      [session.id]
    );
  }

  reply.send({ received: true });
});

// Avvio server
fastify.listen({ port: 3000, host: '0.0.0.0' }, (err) => {
  if (err) throw err;
  console.log('API Server: http://localhost:3000');
});`;
