const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { fail, required, one } = require('../http.cjs');

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters in .env');
}

const tokenFor = user => jwt.sign(
  { sub: String(user.user_id) }, process.env.JWT_SECRET,
  { algorithm: 'HS256', expiresIn: '1h', issuer: 'skillswap' }
);

module.exports = model => ({
  health: async (_req, res) => {
    await model.health();
    res.json({ status: 'ok', database: 'connected' });
  },
  register: async (req, res) => {
    const name = required(req.body.name, 'name', 100);
    const email = required(req.body.email, 'email', 150).toLowerCase();
    const password = req.body.password;
    if (typeof password !== 'string') fail(400, 'Password required');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail(400, 'Invalid email');
    if (password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) fail(400, 'Password must be at least 8 characters and at most 72 bytes');
    const hash = await bcrypt.hash(password, 12);
    const user = one(await model.createStudent(name, email, hash));
    res.status(201).json({ user, token: tokenFor(user) });
  },
  login: async (req, res) => {
    const email = required(req.body.email, 'email', 150).toLowerCase();
    const password = req.body.password;
    if (typeof password !== 'string') fail(400, 'Password required');
    const user = (await model.findByEmail(email)).rows[0];
    if (!user || !user.is_active || !(await bcrypt.compare(password, user.password_hash))) fail(401, 'Invalid credentials');
    res.json({ user: { user_id: user.user_id, full_name: user.full_name, email: user.email, role: user.role, is_active: user.is_active }, token: tokenFor(user) });
  },
  me: (req, res) => res.json({ user: req.user }),
});
