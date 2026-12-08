module.exports = pool => ({
  health: () => pool.query('SELECT 1'),
  createStudent: (name, email, hash) => pool.query(
    `INSERT INTO skillswap_schema.app_users (full_name, email, password_hash, role)
     VALUES ($1, $2, $3, 'student') RETURNING user_id, full_name, email, role, is_active`,
    [name, email, hash]
  ),
  findByEmail: email => pool.query('SELECT * FROM skillswap_schema.app_users WHERE email = $1', [email]),
  findById: userId => pool.query(
    'SELECT user_id, full_name, email, role, is_active FROM skillswap_schema.app_users WHERE user_id = $1',
    [userId]
  ),
});
