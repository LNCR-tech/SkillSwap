const { fail, required, optional, choice, id, date, one, student, staff } = require('./http.cjs');

module.exports = (api, { pool, transaction }) => {
  async function exchangeFor(user, exchangeId, client = pool) {
    const exchange = one(await client.query('SELECT * FROM skillswap_schema.exchange_requests WHERE request_id = $1', [id(exchangeId)]));
    if (exchange.sender_id !== user.user_id && exchange.receiver_id !== user.user_id) fail(403, 'Not your exchange');
    return exchange;
  }

  async function groupFor(groupId, client = pool) {
    return one(await client.query('SELECT * FROM skillswap_schema.study_groups WHERE group_id = $1', [id(groupId)]));
  }

  async function membership(userId, groupId, client = pool) {
    return (await client.query(
      `SELECT * FROM skillswap_schema.group_members WHERE group_id = $1 AND user_id = $2 AND status = 'active'`,
      [groupId, userId]
    )).rows[0];
  }

  async function activeMember(user, groupId, client = pool) {
    const group = await groupFor(groupId, client);
    if (!await membership(user.user_id, group.group_id, client)) fail(403, 'Join this circle first');
    return group;
  }

  function slot(body) {
    const start = date(body.startAt);
    const end = date(body.endAt);
    if (start <= new Date() || end <= start) fail(400, 'Choose a future start and later end');
    return { start, end, mode: choice(body.mode, ['in_person', 'online'], 'mode'), location: optional(body.location, 'location', 150) };
  }

  api.get('/exchanges/:id/messages', async (req, res) => {
    const exchange = await exchangeFor(req.user, req.params.id);
    if (!['accepted', 'completed', 'cancelled'].includes(exchange.status)) fail(409, 'Chat opens after acceptance');
    const messages = (await pool.query(
      `SELECT m.message_id, m.sender_id, u.full_name AS sender_name, m.body, m.read_at, m.created_at
       FROM skillswap_schema.messages m JOIN skillswap_schema.app_users u ON u.user_id = m.sender_id
       WHERE m.exchange_id = $1 ORDER BY m.created_at, m.message_id LIMIT 500`, [exchange.request_id]
    )).rows;
    res.json({ messages });
  });

  api.get('/messages', async (req, res) => {
    student(req);
    const messages = (await pool.query(
      `SELECT m.message_id, m.exchange_id, m.group_id, m.sender_id, u.full_name AS sender_name, m.body, m.created_at
       FROM skillswap_schema.messages m
       JOIN skillswap_schema.app_users u ON u.user_id = m.sender_id
       LEFT JOIN skillswap_schema.exchange_requests e ON e.request_id = m.exchange_id
       LEFT JOIN skillswap_schema.group_members gm ON gm.group_id = m.group_id AND gm.user_id = $1 AND gm.status = 'active'
       WHERE (e.request_id IS NOT NULL AND (e.sender_id = $1 OR e.receiver_id = $1)) OR gm.user_id IS NOT NULL
       ORDER BY m.created_at DESC, m.message_id DESC LIMIT 1000`, [req.user.user_id]
    )).rows;
    res.json({ messages: messages.reverse() });
  });

  api.post('/exchanges/:id/messages', async (req, res) => {
    student(req);
    const exchange = await exchangeFor(req.user, req.params.id);
    if (exchange.status !== 'accepted') fail(409, 'Exchange is not active');
    const body = required(req.body.body, 'message', 500);
    const message = one(await pool.query(
      'INSERT INTO skillswap_schema.messages (exchange_id, sender_id, body) VALUES ($1, $2, $3) RETURNING *',
      [exchange.request_id, req.user.user_id, body]
    ));
    res.status(201).json({ message });
  });

  api.post('/exchanges/:id/review', async (req, res) => {
    student(req);
    const exchange = await exchangeFor(req.user, req.params.id);
    if (exchange.status !== 'completed') fail(409, 'Complete the exchange before reviewing');
    const rating = Number(req.body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) fail(400, 'Rating must be 1-5');
    const comment = optional(req.body.comment, 'comment', 300);
    const reviewee = exchange.sender_id === req.user.user_id ? exchange.receiver_id : exchange.sender_id;
    const review = one(await pool.query(
      `INSERT INTO skillswap_schema.exchange_reviews (exchange_id, reviewer_id, reviewee_id, rating, comment)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [exchange.request_id, req.user.user_id, reviewee, rating, comment]
    ));
    res.status(201).json({ review });
  });

  api.get('/users/:id/reviews', async (req, res) => {
    const userId = id(req.params.id);
    one(await pool.query('SELECT user_id FROM skillswap_schema.app_users WHERE user_id = $1', [userId]), 'User not found');
    const reviews = (await pool.query(
      `SELECT r.review_id, r.exchange_id, r.rating, r.comment, r.created_at,
              r.reviewer_id, u.full_name AS reviewer_name
       FROM skillswap_schema.exchange_reviews r
       JOIN skillswap_schema.app_users u ON u.user_id = r.reviewer_id
       WHERE r.reviewee_id = $1 ORDER BY r.created_at DESC LIMIT 100`, [userId]
    )).rows;
    const summary = one(await pool.query(
      `SELECT COUNT(*)::int AS count, AVG(rating)::float AS average
       FROM skillswap_schema.exchange_reviews WHERE reviewee_id = $1`, [userId]
    ));
    res.json({ reviews, count: summary.count, average: summary.average });
  });

  api.get('/calendar', async (req, res) => {
    const values = [];
    let where = '';
    if (req.user.role === 'student') {
      values.push(req.user.user_id);
      where = `WHERE (e.sender_id = $1 OR e.receiver_id = $1 OR EXISTS
        (SELECT 1 FROM skillswap_schema.group_members gm
         WHERE gm.group_id = s.group_id AND gm.user_id = $1 AND gm.status = 'active'))`;
    }
    const sessions = (await pool.query(
      `SELECT s.*, g.title AS group_title, p.title AS skill_title, u.full_name AS proposer_name
       FROM skillswap_schema.sessions s
       LEFT JOIN skillswap_schema.study_groups g ON g.group_id = s.group_id
       LEFT JOIN skillswap_schema.exchange_requests e ON e.request_id = s.exchange_id
       LEFT JOIN skillswap_schema.skill_posts p ON p.skill_id = e.skill_id
       JOIN skillswap_schema.app_users u ON u.user_id = s.proposed_by
       ${where} ORDER BY s.start_time DESC LIMIT 200`, values
    )).rows;
    res.json({ sessions });
  });

  async function createSession(req, res, scope, scopeId) {
    student(req);
    const data = slot(req.body);
    const session = await transaction(async client => {
      let exchangeId = null;
      let groupId = null;
      let status = 'proposed';
      if (scope === 'exchange') {
        const exchange = one(await client.query(
          'SELECT * FROM skillswap_schema.exchange_requests WHERE request_id = $1 FOR UPDATE', [id(scopeId)]
        ));
        if (![exchange.sender_id, exchange.receiver_id].includes(req.user.user_id)) fail(403, 'Not your exchange');
        if (exchange.status !== 'accepted') fail(409, 'Exchange is not active');
        exchangeId = exchange.request_id;
      } else {
        const group = one(await client.query(
          'SELECT * FROM skillswap_schema.study_groups WHERE group_id = $1 FOR UPDATE', [id(scopeId)]
        ));
        if (!await membership(req.user.user_id, group.group_id, client)) fail(403, 'Join this circle first');
        if (group.status !== 'open') fail(409, 'Circle is closed');
        groupId = group.group_id;
        if (group.host_id === req.user.user_id) status = 'confirmed';
      }
      return one(await client.query(
        `INSERT INTO skillswap_schema.sessions
         (exchange_id, group_id, proposed_by, start_time, end_time, mode, location, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
        [exchangeId, groupId, req.user.user_id, data.start, data.end, data.mode, data.location, status]
      ));
    });
    res.status(201).json({ session });
  }

  api.post('/exchanges/:id/sessions', (req, res) => createSession(req, res, 'exchange', req.params.id));
  api.post('/groups/:id/sessions', (req, res) => createSession(req, res, 'group', req.params.id));

  api.patch('/sessions/:id', async (req, res) => {
    student(req);
    const action = choice(req.body.action, ['confirm', 'decline', 'cancel', 'complete', 'counter'], 'action');
    const updated = await transaction(async client => {
      const current = one(await client.query('SELECT * FROM skillswap_schema.sessions WHERE session_id = $1 FOR UPDATE', [id(req.params.id)]));
      let host = false;
      if (current.exchange_id) {
        const exchange = await exchangeFor(req.user, current.exchange_id, client);
        if (exchange.status !== 'accepted') fail(409, 'Exchange is not active');
      } else {
        const group = await activeMember(req.user, current.group_id, client);
        if (group.status !== 'open') fail(409, 'Circle is closed');
        host = group.host_id === req.user.user_id;
      }
      const mine = current.proposed_by === req.user.user_id;
      let status = current.status;
      let proposer = current.proposed_by;
      let data = null;
      if (action === 'confirm' && status === 'proposed' && (current.group_id ? host : !mine)) status = 'confirmed';
      else if (action === 'decline' && status === 'proposed' && (current.group_id ? host : !mine)) status = 'cancelled';
      else if (action === 'cancel' && ((status === 'proposed' && mine) || status === 'confirmed' && (current.group_id ? host : true))) status = 'cancelled';
      else if (action === 'complete' && status === 'confirmed' && current.end_time <= new Date() && (current.group_id ? host : true)) status = 'completed';
      else if (action === 'counter' && status === 'proposed' && !mine && (current.group_id ? host : true)) { data = slot(req.body); proposer = req.user.user_id; }
      else fail(409, 'Invalid session action');
      return one(await client.query(
        `UPDATE skillswap_schema.sessions SET status = $1, proposed_by = $2,
         start_time = COALESCE($3, start_time), end_time = COALESCE($4, end_time),
         mode = COALESCE($5, mode), location = COALESCE($6, location)
         WHERE session_id = $7 RETURNING *`,
        [status, proposer, data?.start || null, data?.end || null, data?.mode || null, data?.location || null, current.session_id]
      ));
    });
    res.json({ session: updated });
  });

  api.get('/groups', async (req, res) => {
    const where = req.user.role === 'student' ? "WHERE g.status <> 'archived'" : '';
    const groups = (await pool.query(
      `SELECT g.*, c.category_name, u.full_name AS host_name,
       (SELECT COUNT(*)::int FROM skillswap_schema.group_members gm
        WHERE gm.group_id = g.group_id AND gm.status = 'active') AS member_count,
       (SELECT COALESCE(json_agg(json_build_object('user_id', gm.user_id, 'member_role', gm.member_role, 'full_name', member.full_name)
               ORDER BY gm.joined_at), '[]'::json)
        FROM skillswap_schema.group_members gm JOIN skillswap_schema.app_users member ON member.user_id = gm.user_id
        WHERE gm.group_id = g.group_id AND gm.status = 'active') AS members
       FROM skillswap_schema.study_groups g
       JOIN skillswap_schema.categories c USING (category_id)
       JOIN skillswap_schema.app_users u ON u.user_id = g.host_id
       ${where} ORDER BY g.created_at DESC, g.group_id DESC LIMIT 100`
    )).rows;
    res.json({ groups });
  });

  api.post('/groups', async (req, res) => {
    student(req);
    const title = required(req.body.title, 'title', 100);
    const description = required(req.body.description, 'description', 300);
    const capacity = Number(req.body.capacity);
    if (!Number.isInteger(capacity) || capacity < 2 || capacity > 20) fail(400, 'Capacity must be 2-20');
    const category = one(await pool.query('SELECT category_id FROM skillswap_schema.categories WHERE category_name = $1', [req.body.category]), 'Category not found');
    const group = await transaction(async client => {
      const created = one(await client.query(
        `INSERT INTO skillswap_schema.study_groups (host_id, category_id, title, description, capacity)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [req.user.user_id, category.category_id, title, description, capacity]
      ));
      await client.query(
        `INSERT INTO skillswap_schema.group_members (group_id, user_id, member_role)
         VALUES ($1, $2, 'host')`, [created.group_id, req.user.user_id]
      );
      return created;
    });
    res.status(201).json({ group });
  });

  api.get('/groups/:id', async (req, res) => {
    const group = await groupFor(req.params.id);
    if (group.status === 'archived' && req.user.role === 'student') fail(404, 'Circle not found');
    const members = (await pool.query(
      `SELECT gm.user_id, gm.member_role, gm.joined_at, u.full_name
       FROM skillswap_schema.group_members gm JOIN skillswap_schema.app_users u USING (user_id)
       WHERE gm.group_id = $1 AND gm.status = 'active' ORDER BY gm.joined_at`, [group.group_id]
    )).rows;
    res.json({ group, members });
  });

  api.post('/groups/:id/join', async (req, res) => {
    student(req);
    const result = await transaction(async client => {
      const group = one(await client.query('SELECT * FROM skillswap_schema.study_groups WHERE group_id = $1 FOR UPDATE', [id(req.params.id)]));
      if (group.status !== 'open') fail(409, 'Circle is closed');
      if (await membership(req.user.user_id, group.group_id, client)) fail(409, 'Already a member');
      const count = Number((await client.query(
        `SELECT COUNT(*) FROM skillswap_schema.group_members WHERE group_id = $1 AND status = 'active'`, [group.group_id]
      )).rows[0].count);
      if (count >= group.capacity) fail(409, 'Circle is full');
      return one(await client.query(
        `INSERT INTO skillswap_schema.group_members (group_id, user_id, member_role, status)
         VALUES ($1, $2, 'member', 'active') ON CONFLICT (group_id, user_id)
         DO UPDATE SET status = 'active', member_role = 'member', joined_at = CURRENT_TIMESTAMP RETURNING *`,
        [group.group_id, req.user.user_id]
      ));
    });
    res.status(201).json({ membership: result });
  });

  api.post('/groups/:id/leave', async (req, res) => {
    student(req);
    const group = await groupFor(req.params.id);
    if (group.host_id === req.user.user_id) fail(409, 'Host must close the circle');
    const member = one(await pool.query(
      `UPDATE skillswap_schema.group_members SET status = 'left'
       WHERE group_id = $1 AND user_id = $2 AND status = 'active' RETURNING *`,
      [group.group_id, req.user.user_id]
    ), 'Active membership not found');
    res.json({ membership: member });
  });

  api.patch('/groups/:id', async (req, res) => {
    const group = await groupFor(req.params.id);
    if (req.user.role !== 'student') {
      staff(req);
      const status = choice(req.body.status, ['archived', 'open'], 'status');
      const updated = one(await pool.query('UPDATE skillswap_schema.study_groups SET status = $1 WHERE group_id = $2 RETURNING *', [status, group.group_id]));
      return res.json({ group: updated });
    }
    if (group.host_id !== req.user.user_id) fail(403, 'Host access required');
    const title = req.body.title == null ? group.title : required(req.body.title, 'title', 100);
    const description = req.body.description == null ? group.description : required(req.body.description, 'description', 300);
    const status = req.body.status == null ? group.status : choice(req.body.status, ['closed'], 'status');
    if (group.status !== 'open') fail(409, 'Circle is not open');
    const updated = await transaction(async client => {
      const result = one(await client.query(
        `UPDATE skillswap_schema.study_groups SET title = $1, description = $2, status = $3
         WHERE group_id = $4 RETURNING *`, [title, description, status, group.group_id]
      ));
      if (status === 'closed') await client.query(
        `UPDATE skillswap_schema.sessions SET status = 'cancelled'
         WHERE group_id = $1 AND status IN ('proposed', 'confirmed')`, [group.group_id]
      );
      return result;
    });
    res.json({ group: updated });
  });

  api.delete('/groups/:id/members/:userId', async (req, res) => {
    student(req);
    const group = await groupFor(req.params.id);
    if (group.host_id !== req.user.user_id) fail(403, 'Host access required');
    if (group.status !== 'open') fail(409, 'Circle is closed');
    const userId = id(req.params.userId);
    if (userId === group.host_id) fail(409, 'Cannot remove the host');
    const member = one(await pool.query(
      `UPDATE skillswap_schema.group_members SET status = 'removed'
       WHERE group_id = $1 AND user_id = $2 AND status = 'active' RETURNING *`,
      [group.group_id, userId]
    ), 'Active membership not found');
    res.json({ membership: member });
  });

  api.get('/groups/:id/messages', async (req, res) => {
    const group = await activeMember(req.user, req.params.id);
    const messages = (await pool.query(
      `SELECT m.message_id, m.sender_id, u.full_name AS sender_name, m.body, m.created_at
       FROM skillswap_schema.messages m JOIN skillswap_schema.app_users u ON u.user_id = m.sender_id
       WHERE m.group_id = $1 ORDER BY m.created_at, m.message_id LIMIT 500`, [group.group_id]
    )).rows;
    res.json({ messages });
  });

  api.post('/groups/:id/messages', async (req, res) => {
    student(req);
    const group = await activeMember(req.user, req.params.id);
    if (group.status !== 'open') fail(409, 'Circle is closed');
    const body = required(req.body.body, 'message', 500);
    const message = one(await pool.query(
      'INSERT INTO skillswap_schema.messages (group_id, sender_id, body) VALUES ($1, $2, $3) RETURNING *',
      [group.group_id, req.user.user_id, body]
    ));
    res.status(201).json({ message });
  });
};
