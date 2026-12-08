const bcrypt = require('bcryptjs');
const { pool } = require('../src/models/db.cjs');

async function main() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const name = process.env.ADMIN_NAME?.trim();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !name || !password || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('Set ADMIN_EMAIL, ADMIN_NAME, and ADMIN_PASSWORD (8-72 bytes) in the environment');
  }
  const hash = await bcrypt.hash(password, 12);
  const result = await pool.query(
    `INSERT INTO skillswap_schema.app_users (full_name, email, password_hash, role)
     VALUES ($1, $2, $3, 'admin') ON CONFLICT (email) DO UPDATE
     SET full_name = EXCLUDED.full_name, password_hash = EXCLUDED.password_hash,
         role = 'admin', is_active = TRUE RETURNING user_id, email`,
    [name, email, hash]
  );
  console.log(`Administrator ready: ${result.rows[0].email}`);
}

main().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => pool.end());
