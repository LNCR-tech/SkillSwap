const { fail, required, optional, choice, id, one, student, staff, admin } = require('./http.cjs');

module.exports = (api, { pool, transaction }) => {
  api.get('/sync/version', async (_req, res) => {
    const result = await pool.query('SELECT version FROM skillswap_schema.sync_state WHERE id = TRUE');
    res.json({ version: Number(result.rows[0].version) });
  });

  api.get('/users', async (req, res) => {
    student(req);
    const name = String(req.query.name || '').trim().slice(0, 100);
    const course = String(req.query.course || '').trim().slice(0, 100);
    const year = req.query.year == null || req.query.year === '' ? null : Number(req.query.year);
    if (year !== null && (!Number.isInteger(year) || year < 1 || year > 10)) fail(400, 'Invalid year level');
    const [usersResult, coursesResult, yearsResult] = await Promise.all([pool.query(
      `SELECT u.user_id, u.full_name, p.course, p.year_level,
              (SELECT COUNT(*)::int FROM skillswap_schema.skill_posts s WHERE s.user_id = u.user_id AND s.status = 'active') AS listing_count
       FROM skillswap_schema.app_users u
       LEFT JOIN skillswap_schema.student_profiles p ON p.user_id = u.user_id
       WHERE u.role = 'student' AND u.is_active = TRUE AND u.user_id <> $1
         AND ($2 = '' OR u.full_name ILIKE '%' || $2 || '%')
         AND ($3::integer IS NULL OR p.year_level = $3)
         AND ($4 = '' OR LOWER(p.course) = LOWER($4))
       ORDER BY u.full_name, u.user_id LIMIT 30`, [req.user.user_id, name, year, course]
    ), pool.query(
      `SELECT DISTINCT p.course FROM skillswap_schema.student_profiles p
       JOIN skillswap_schema.app_users u ON u.user_id = p.user_id
       WHERE u.role = 'student' AND u.is_active = TRUE
       ORDER BY p.course LIMIT 100`
    ), pool.query(
      `SELECT DISTINCT p.year_level FROM skillswap_schema.student_profiles p
       JOIN skillswap_schema.app_users u ON u.user_id = p.user_id
       WHERE u.role = 'student' AND u.is_active = TRUE
       ORDER BY p.year_level`
    )]);
    res.json({ users: usersResult.rows, courses: coursesResult.rows.map(row => row.course), years: yearsResult.rows.map(row => row.year_level) });
  });

  api.get('/notifications', async (req, res) => {
    const notifications = (await pool.query(
      `SELECT notification_id, actor_id, kind, body, reference_type, reference_id, read_at, created_at
       FROM skillswap_schema.notifications WHERE user_id = $1
       ORDER BY created_at DESC, notification_id DESC LIMIT 100`, [req.user.user_id]
    )).rows;
    res.json({ notifications });
  });

  api.patch('/notifications/:id/read', async (req, res) => {
    const notification = one(await pool.query(
      `UPDATE skillswap_schema.notifications SET read_at = COALESCE(read_at, CURRENT_TIMESTAMP)
       WHERE notification_id = $1 AND user_id = $2 RETURNING *`, [id(req.params.id), req.user.user_id]
    ));
    res.json({ notification });
  });

  api.post('/notifications/read-all', async (req, res) => {
    await pool.query(`UPDATE skillswap_schema.notifications SET read_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND read_at IS NULL`, [req.user.user_id]);
    res.json({ ok: true });
  });
  api.get('/profile', async (req, res) => {
    student(req);
    const profile = (await pool.query(
      `SELECT u.user_id, u.full_name, u.email, p.course, p.year_level, p.bio
       FROM skillswap_schema.app_users u LEFT JOIN skillswap_schema.student_profiles p USING (user_id)
       WHERE u.user_id = $1`, [req.user.user_id]
    )).rows[0];
    res.json({ profile });
  });

  api.put('/profile', async (req, res) => {
    student(req);
    const name = required(req.body.name, 'name', 100);
    const course = required(req.body.course, 'course', 100);
    const year = Number(req.body.yearLevel);
    if (!Number.isInteger(year) || year < 1 || year > 10) fail(400, 'Invalid year level');
    const bio = optional(req.body.bio, 'bio', 350);
    const profile = await transaction(async client => {
      await client.query('UPDATE skillswap_schema.app_users SET full_name = $1 WHERE user_id = $2', [name, req.user.user_id]);
      return one(await client.query(
        `INSERT INTO skillswap_schema.student_profiles (user_id, course, year_level, bio)
         VALUES ($1, $2, $3, $4) ON CONFLICT (user_id) DO UPDATE
         SET course = EXCLUDED.course, year_level = EXCLUDED.year_level, bio = EXCLUDED.bio
         RETURNING user_id, course, year_level, bio`, [req.user.user_id, course, year, bio]
      ));
    });
    res.json({ profile: { ...profile, full_name: name } });
  });

  api.get('/categories', async (_req, res) => res.json({ categories: (await pool.query(
    'SELECT category_id, category_name FROM skillswap_schema.categories ORDER BY category_name'
  )).rows }));

  api.get('/skills', async (req, res) => {
    const mine = req.query.mine === '1';
    if (mine) student(req);
    const filters = [];
    const params = [];
    if (mine) { params.push(req.user.user_id); filters.push(`p.user_id = $${params.length}`); }
    else if (req.user.role === 'student') filters.push("p.status = 'active'");
    else filters.push("p.status <> 'archived'");
    if (req.query.category) { params.push(String(req.query.category)); filters.push(`c.category_name = $${params.length}`); }
    if (req.query.type) { params.push(choice(req.query.type, ['offer', 'request'], 'type')); filters.push(`p.post_type = $${params.length}`); }
    if (req.query.q) { params.push(`%${String(req.query.q).slice(0, 100)}%`); filters.push(`(p.title ILIKE $${params.length} OR p.description ILIKE $${params.length} OR u.full_name ILIKE $${params.length})`); }
    const skills = (await pool.query(
      `SELECT p.skill_id, p.user_id, p.title, p.description, p.post_type, p.status, p.created_at,
              c.category_name, u.full_name AS author
       FROM skillswap_schema.skill_posts p
       JOIN skillswap_schema.categories c USING (category_id)
       JOIN skillswap_schema.app_users u ON u.user_id = p.user_id
       WHERE ${filters.join(' AND ')} ORDER BY p.created_at DESC, p.skill_id DESC LIMIT 100`, params
    )).rows;
    res.json({ skills });
  });

  api.get('/skills/:id', async (req, res) => {
    const skill = one(await pool.query(
      `SELECT p.*, c.category_name, u.full_name AS author FROM skillswap_schema.skill_posts p
       JOIN skillswap_schema.categories c USING (category_id)
       JOIN skillswap_schema.app_users u ON u.user_id = p.user_id WHERE p.skill_id = $1`, [id(req.params.id)]
    ));
    if (req.user.role === 'student' && skill.status !== 'active' && skill.user_id !== req.user.user_id) fail(404, 'Listing not found');
    res.json({ skill });
  });

  async function skillFields(body) {
    const title = required(body.title, 'title', 100);
    const description = required(body.description, 'description', 300);
    const type = choice(body.type, ['offer', 'request'], 'type');
    const category = one(await pool.query('SELECT category_id FROM skillswap_schema.categories WHERE category_name = $1', [body.category]), 'Category not found');
    return { title, description, type, categoryId: category.category_id };
  }

  api.post('/skills', async (req, res) => {
    student(req);
    const fields = await skillFields(req.body);
    const skill = one(await pool.query(
      `INSERT INTO skillswap_schema.skill_posts (user_id, category_id, title, description, post_type)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [req.user.user_id, fields.categoryId, fields.title, fields.description, fields.type]
    ));
    res.status(201).json({ skill });
  });

  api.put('/skills/:id', async (req, res) => {
    student(req);
    const fields = await skillFields(req.body);
    const skill = one(await pool.query(
      `UPDATE skillswap_schema.skill_posts SET category_id = $1, title = $2, description = $3, post_type = $4
       WHERE skill_id = $5 AND user_id = $6 AND status <> 'archived' RETURNING *`,
      [fields.categoryId, fields.title, fields.description, fields.type, id(req.params.id), req.user.user_id]
    ));
    res.json({ skill });
  });

  api.delete('/skills/:id', async (req, res) => {
    student(req);
    const skillId = id(req.params.id);
    const result = await transaction(async client => {
      const skill = one(await client.query('SELECT * FROM skillswap_schema.skill_posts WHERE skill_id = $1 FOR UPDATE', [skillId]));
      if (skill.user_id !== req.user.user_id) fail(403, 'Not your listing');
      const referenced = (await client.query(`SELECT (
        EXISTS (SELECT 1 FROM skillswap_schema.exchange_requests WHERE skill_id = $1 OR offered_skill_id = $1)
        OR EXISTS (SELECT 1 FROM skillswap_schema.reports WHERE skill_id = $1)
      ) AS used`, [skillId])).rows[0].used;
      if (referenced) await client.query("UPDATE skillswap_schema.skill_posts SET status = 'archived' WHERE skill_id = $1", [skillId]);
      else await client.query('DELETE FROM skillswap_schema.skill_posts WHERE skill_id = $1', [skillId]);
      return referenced ? 'archived' : 'deleted';
    });
    res.json({ status: result });
  });

  api.patch('/skills/:id/moderation', async (req, res) => {
    staff(req);
    const status = choice(req.body.status, ['active', 'hidden'], 'status');
    const skill = one(await pool.query(
      `UPDATE skillswap_schema.skill_posts SET status = $1 WHERE skill_id = $2 AND status <> 'archived' RETURNING *`,
      [status, id(req.params.id)]
    ));
    res.json({ skill });
  });

  api.get('/exchanges', async (req, res) => {
    const values = [];
    let where = '';
    if (req.user.role === 'student') { values.push(req.user.user_id); where = 'WHERE e.sender_id = $1 OR e.receiver_id = $1'; }
    const exchanges = (await pool.query(
      `SELECT e.*, p.title AS skill_title, p.post_type, sender.full_name AS sender_name,
              receiver.full_name AS receiver_name, offered.title AS offered_skill_title,
              EXISTS (SELECT 1 FROM skillswap_schema.exchange_reviews r
                      WHERE r.exchange_id = e.request_id AND r.reviewer_id = $${values.length + 1}) AS reviewed_by_me
       FROM skillswap_schema.exchange_requests e
       JOIN skillswap_schema.skill_posts p ON p.skill_id = e.skill_id
       JOIN skillswap_schema.app_users sender ON sender.user_id = e.sender_id
       JOIN skillswap_schema.app_users receiver ON receiver.user_id = e.receiver_id
       LEFT JOIN skillswap_schema.skill_posts offered ON offered.skill_id = e.offered_skill_id
       ${where} ORDER BY e.created_at DESC, e.request_id DESC LIMIT 100`, [...values, req.user.user_id]
    )).rows;
    res.json({ exchanges });
  });

  api.post('/exchanges', async (req, res) => {
    student(req);
    const skillId = id(req.body.skillId);
    const message = optional(req.body.message, 'message', 300);
    const offeredId = req.body.offeredSkillId == null || req.body.offeredSkillId === '' ? null : id(req.body.offeredSkillId);
    const exchange = await transaction(async client => {
      const target = one(await client.query('SELECT * FROM skillswap_schema.skill_posts WHERE skill_id = $1', [skillId]));
      if (target.status !== 'active') fail(409, 'Listing is unavailable');
      if (target.user_id === req.user.user_id) fail(400, 'Cannot request your own listing');
      if (offeredId) {
        const offered = one(await client.query('SELECT * FROM skillswap_schema.skill_posts WHERE skill_id = $1', [offeredId]));
        if (offered.user_id !== req.user.user_id || offered.post_type !== 'offer' || offered.status !== 'active') fail(400, 'Invalid offered skill');
      }
      return one(await client.query(
        `INSERT INTO skillswap_schema.exchange_requests (sender_id, receiver_id, skill_id, offered_skill_id, message)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [req.user.user_id, target.user_id, skillId, offeredId, message]
      ));
    });
    res.status(201).json({ exchange });
  });

  api.patch('/exchanges/:id/status', async (req, res) => {
    student(req);
    const next = choice(req.body.status, ['accepted', 'rejected', 'cancelled', 'completed'], 'status');
    const exchange = await transaction(async client => {
      const current = one(await client.query('SELECT * FROM skillswap_schema.exchange_requests WHERE request_id = $1 FOR UPDATE', [id(req.params.id)]));
      const sender = current.sender_id === req.user.user_id;
      const receiver = current.receiver_id === req.user.user_id;
      if (!sender && !receiver) fail(403, 'Not your exchange');
      const allowed = current.status === 'pending' ? (receiver ? ['accepted', 'rejected'] : ['cancelled']) : current.status === 'accepted' ? ['completed', 'cancelled'] : [];
      if (!allowed.includes(next)) fail(409, 'Invalid exchange status change');
      const updated = one(await client.query('UPDATE skillswap_schema.exchange_requests SET status = $1 WHERE request_id = $2 RETURNING *', [next, current.request_id]));
      if (next === 'cancelled' || next === 'completed') {
        await client.query(
          `UPDATE skillswap_schema.sessions SET status = CASE
             WHEN $1 = 'completed' AND status = 'confirmed' AND end_time <= CURRENT_TIMESTAMP THEN 'completed'
             ELSE 'cancelled' END
           WHERE exchange_id = $2 AND status IN ('proposed', 'confirmed')`, [next, current.request_id]
        );
      }
      return updated;
    });
    res.json({ exchange });
  });

  api.post('/reports', async (req, res) => {
    student(req);
    const skillId = id(req.body.skillId);
    const reason = required(req.body.reason, 'reason', 300);
    const skill = one(await pool.query('SELECT * FROM skillswap_schema.skill_posts WHERE skill_id = $1 AND status = $2', [skillId, 'active']));
    if (skill.user_id === req.user.user_id) fail(400, 'Cannot report your own listing');
    const report = one(await pool.query('INSERT INTO skillswap_schema.reports (reporter_id, skill_id, reason) VALUES ($1, $2, $3) RETURNING *', [req.user.user_id, skillId, reason]));
    res.status(201).json({ report });
  });

  api.get('/reports', async (req, res) => {
    staff(req);
    const reports = (await pool.query(
      `SELECT r.*, p.title AS skill_title, owner.full_name AS skill_author, reporter.full_name AS reporter_name
       FROM skillswap_schema.reports r JOIN skillswap_schema.skill_posts p USING (skill_id)
       JOIN skillswap_schema.app_users owner ON owner.user_id = p.user_id
       JOIN skillswap_schema.app_users reporter ON reporter.user_id = r.reporter_id
       ORDER BY r.created_at DESC LIMIT 100`
    )).rows;
    res.json({ reports });
  });

  api.patch('/reports/:id/status', async (req, res) => {
    staff(req);
    const status = choice(req.body.status, ['resolved', 'dismissed'], 'status');
    const report = one(await pool.query(
      `UPDATE skillswap_schema.reports SET status = $1 WHERE report_id = $2 AND status = 'pending' RETURNING *`,
      [status, id(req.params.id)]
    ), 'Pending report not found');
    res.json({ report });
  });

  api.get('/admin/users', async (req, res) => {
    admin(req);
    res.json({ users: (await pool.query('SELECT user_id, full_name, email, role, is_active, created_at FROM skillswap_schema.app_users ORDER BY user_id')).rows });
  });

  api.get('/stats', async (req, res) => {
    staff(req);
    const stats = one(await pool.query(`SELECT
      (SELECT COUNT(*)::int FROM skillswap_schema.app_users) AS users,
      (SELECT COUNT(*)::int FROM skillswap_schema.skill_posts WHERE status = 'active') AS skills,
      (SELECT COUNT(*)::int FROM skillswap_schema.exchange_requests) AS exchanges,
      (SELECT COUNT(*)::int FROM skillswap_schema.reports WHERE status = 'pending') AS pending_reports`));
    res.json({ stats });
  });

  api.patch('/admin/users/:id', async (req, res) => {
    admin(req);
    const userId = id(req.params.id);
    const role = req.body.role == null ? null : choice(req.body.role, ['student', 'moderator', 'admin'], 'role');
    const active = req.body.isActive == null ? null : req.body.isActive;
    if (active !== null && typeof active !== 'boolean') fail(400, 'Invalid active status');
    if (role === null && active === null) fail(400, 'No changes supplied');
    if (userId === req.user.user_id && (active === false || role && role !== 'admin')) fail(409, 'Cannot remove your own administrator access');
    const user = one(await pool.query(
      `UPDATE skillswap_schema.app_users SET role = COALESCE($1, role), is_active = COALESCE($2, is_active)
       WHERE user_id = $3 RETURNING user_id, full_name, email, role, is_active`, [role, active, userId]
    ));
    res.json({ user });
  });
};
