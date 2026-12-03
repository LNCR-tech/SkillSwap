const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool, transaction } = require('./db.cjs');
const { HttpError, fail, required, id, one } = require('./http.cjs');

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters in .env');
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '32kb' }));

app.get('/api/health', async (_req, res) => {
  await pool.query('SELECT 1');
  res.json({ status: 'ok', database: 'connected' });
});

app.post('/api/auth/register', async (req, res) => {
  const name = required(req.body.name, 'name', 100);
  const email = required(req.body.email, 'email', 150).toLowerCase();
  const password = req.body.password;
  if (typeof password !== 'string') fail(400, 'Password required');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Invalid email');
  if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) fail(400, 'Password must be at least 8 characters and at most 72 bytes');
  const hash = await bcrypt.hash(password, 12);
  const user = one(await pool.query(
    `INSERT INTO skillswap_schema.app_users (full_name, email, password_hash, role)
     VALUES ($1, $2, $3, 'student') RETURNING user_id, full_name, email, role, is_active`,
    [name, email, hash]
  ));
  res.status(201).json({ user, token: jwt.sign({ sub: String(user.user_id) }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '1h', issuer: 'skillswap' }) });
});

app.post('/api/auth/login', async (req, res) => {
  const email = required(req.body.email, 'email', 150).toLowerCase();
  const password = req.body.password;
  if (typeof password !== 'string') fail(400, 'Password required');
  const result = await pool.query('SELECT * FROM skillswap_schema.app_users WHERE email = $1', [email]);
  const user = result.rows[0];
  if (!user || !user.is_active || !(await bcrypt.compare(password, user.password_hash))) fail(401, 'Invalid credentials');
  res.json({ user: { user_id: user.user_id, full_name: user.full_name, email: user.email, role: user.role, is_active: user.is_active }, token: jwt.sign({ sub: String(user.user_id) }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '1h', issuer: 'skillswap' }) });
});

const api = express.Router();
api.use(async (req, _res, next) => {
  const token = /^Bearer (.+)$/.exec(req.get('authorization') || '')?.[1];
  if (!token) fail(401, 'Authentication required');
  let payload;
  try { payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'], issuer: 'skillswap' }); }
  catch { fail(401, 'Invalid or expired token'); }
  const user = (await pool.query(
    'SELECT user_id, full_name, email, role, is_active FROM skillswap_schema.app_users WHERE user_id = $1',
    [id(payload.sub)]
  )).rows[0];
  if (!user || !user.is_active) fail(401, 'Account unavailable');
  req.user = user;
  next();
});

api.get('/auth/me', (req, res) => res.json({ user: req.user }));
require('./core.cjs')(api, { pool, transaction });
require('./expansion.cjs')(api, { pool, transaction });
app.use('/api', api);

app.use('/api', (_req, _res) => fail(404, 'Endpoint not found'));
app.use((error, _req, res, _next) => {
  if (res.headersSent) return;
  if (error instanceof HttpError) return res.status(error.status).json({ error: error.message });
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  if (error.code === '23505') return res.status(409).json({ error: 'A matching record already exists' });
  if (error.code === '23503') return res.status(409).json({ error: 'Related record is missing or in use' });
  if (error.code === '23514' || error.code === '22P02') return res.status(400).json({ error: 'Invalid data' });
  console.error(error);
  res.status(500).json({ error: 'Server error' });
});

module.exports = app;
