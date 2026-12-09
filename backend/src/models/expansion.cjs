module.exports = pool => ({
    selectExchangeRequests1(params, executor = pool) {
      return executor.query('SELECT * FROM skillswap_schema.exchange_requests WHERE request_id = $1', params);
    },
    selectStudyGroups1(params, executor = pool) {
      return executor.query('SELECT * FROM skillswap_schema.study_groups WHERE group_id = $1', params);
    },
    selectGroupMembers1(params, executor = pool) {
      return executor.query(`SELECT * FROM skillswap_schema.group_members WHERE group_id = $1 AND user_id = $2 AND status = 'active'`, params);
    },
    selectMessages1(params, executor = pool) {
      return executor.query(`SELECT m.message_id, m.sender_id, u.full_name AS sender_name, m.body, m.read_at, m.created_at
       FROM skillswap_schema.messages m JOIN skillswap_schema.app_users u ON u.user_id = m.sender_id
       WHERE m.exchange_id = $1 ORDER BY m.created_at, m.message_id LIMIT 500`, params);
    },
    selectMessages2(params, executor = pool) {
      return executor.query(`SELECT m.message_id, m.exchange_id, m.group_id, m.recipient_id, m.sender_id,
              u.full_name AS sender_name, recipient.full_name AS recipient_name, m.body, m.created_at,
              EXISTS (SELECT 1 FROM skillswap_schema.profile_images i WHERE i.user_id = u.user_id) AS sender_has_avatar,
              EXISTS (SELECT 1 FROM skillswap_schema.profile_images i WHERE i.user_id = recipient.user_id) AS recipient_has_avatar
       FROM skillswap_schema.messages m
       JOIN skillswap_schema.app_users u ON u.user_id = m.sender_id
       LEFT JOIN skillswap_schema.app_users recipient ON recipient.user_id = m.recipient_id
       LEFT JOIN skillswap_schema.exchange_requests e ON e.request_id = m.exchange_id
       LEFT JOIN skillswap_schema.group_members gm ON gm.group_id = m.group_id AND gm.user_id = $1 AND gm.status = 'active'
       WHERE (e.request_id IS NOT NULL AND (e.sender_id = $1 OR e.receiver_id = $1))
          OR gm.user_id IS NOT NULL OR (m.recipient_id IS NOT NULL AND (m.sender_id = $1 OR m.recipient_id = $1))
       ORDER BY m.created_at DESC, m.message_id DESC LIMIT 1000`, params);
    },
    selectDirectRecipient1(params, executor = pool) {
      return executor.query(`SELECT user_id, full_name FROM skillswap_schema.app_users
       WHERE user_id = $1 AND role = 'student' AND is_active = TRUE`, params);
    },
    selectDirectMessages1(params, executor = pool) {
      return executor.query(`SELECT m.message_id, m.sender_id, u.full_name AS sender_name, m.recipient_id,
              m.body, m.read_at, m.created_at
       FROM skillswap_schema.messages m
       JOIN skillswap_schema.app_users u ON u.user_id = m.sender_id
       WHERE (m.sender_id = $1 AND m.recipient_id = $2) OR (m.sender_id = $2 AND m.recipient_id = $1)
       ORDER BY m.created_at DESC, m.message_id DESC LIMIT 500`, params);
    },
    insertDirectMessage1(params, executor = pool) {
      return executor.query(`INSERT INTO skillswap_schema.messages (sender_id, recipient_id, body)
       VALUES ($1, $2, $3) RETURNING *`, params);
    },
    insertMessages1(params, executor = pool) {
      return executor.query('INSERT INTO skillswap_schema.messages (exchange_id, sender_id, body) VALUES ($1, $2, $3) RETURNING *', params);
    },
    insertExchangeReviews1(params, executor = pool) {
      return executor.query(`INSERT INTO skillswap_schema.exchange_reviews (exchange_id, reviewer_id, reviewee_id, rating, comment)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`, params);
    },
    selectAppUsers1(params, executor = pool) {
      return executor.query('SELECT user_id FROM skillswap_schema.app_users WHERE user_id = $1', params);
    },
    selectExchangeReviews1(params, executor = pool) {
      return executor.query(`SELECT r.review_id, r.exchange_id, r.rating, r.comment, r.created_at,
              r.reviewer_id, u.full_name AS reviewer_name
       FROM skillswap_schema.exchange_reviews r
       JOIN skillswap_schema.app_users u ON u.user_id = r.reviewer_id
       WHERE r.reviewee_id = $1 ORDER BY r.created_at DESC LIMIT 100`, params);
    },
    selectExchangeReviews2(params, executor = pool) {
      return executor.query(`SELECT COUNT(*)::int AS count, AVG(rating)::float AS average
       FROM skillswap_schema.exchange_reviews WHERE reviewee_id = $1`, params);
    },
    listCalendar(userId, role) {
      const values = [];
      let where = '';
      if (role === 'student') {
        values.push(userId);
        where = `WHERE (e.sender_id = $1 OR e.receiver_id = $1 OR EXISTS
          (SELECT 1 FROM skillswap_schema.group_members gm
           WHERE gm.group_id = s.group_id AND gm.user_id = $1 AND gm.status = 'active'))`;
      }
      return pool.query(`SELECT s.*, g.title AS group_title, p.title AS skill_title, u.full_name AS proposer_name
       FROM skillswap_schema.sessions s
       LEFT JOIN skillswap_schema.study_groups g ON g.group_id = s.group_id
       LEFT JOIN skillswap_schema.exchange_requests e ON e.request_id = s.exchange_id
       LEFT JOIN skillswap_schema.skill_posts p ON p.skill_id = e.skill_id
       JOIN skillswap_schema.app_users u ON u.user_id = s.proposed_by
       ${where} ORDER BY s.start_time DESC LIMIT 200`, values);
    },
    selectExchangeRequests2(params, executor = pool) {
      return executor.query('SELECT * FROM skillswap_schema.exchange_requests WHERE request_id = $1 FOR UPDATE', params);
    },
    selectStudyGroups2(params, executor = pool) {
      return executor.query('SELECT * FROM skillswap_schema.study_groups WHERE group_id = $1 FOR UPDATE', params);
    },
    insertSessions1(params, executor = pool) {
      return executor.query(`INSERT INTO skillswap_schema.sessions
         (exchange_id, group_id, proposed_by, start_time, end_time, mode, location, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`, params);
    },
    selectSessions2(params, executor = pool) {
      return executor.query('SELECT * FROM skillswap_schema.sessions WHERE session_id = $1 FOR UPDATE', params);
    },
    updateSessions1(params, executor = pool) {
      return executor.query(`UPDATE skillswap_schema.sessions SET status = $1, proposed_by = $2,
         start_time = COALESCE($3, start_time), end_time = COALESCE($4, end_time),
         mode = COALESCE($5, mode), location = COALESCE($6, location)
         WHERE session_id = $7 RETURNING *`, params);
    },
    listGroups(role) {
      const where = role === 'student' ? "WHERE g.status <> 'archived'" : '';
      return pool.query(`SELECT g.*, c.category_name, u.full_name AS host_name,
       (SELECT COUNT(*)::int FROM skillswap_schema.group_members gm
        WHERE gm.group_id = g.group_id AND gm.status = 'active') AS member_count,
       (SELECT COALESCE(json_agg(json_build_object('user_id', gm.user_id, 'member_role', gm.member_role, 'full_name', member.full_name)
               ORDER BY gm.joined_at), '[]'::json)
        FROM skillswap_schema.group_members gm JOIN skillswap_schema.app_users member ON member.user_id = gm.user_id
        WHERE gm.group_id = g.group_id AND gm.status = 'active') AS members
       FROM skillswap_schema.study_groups g
       JOIN skillswap_schema.categories c USING (category_id)
       JOIN skillswap_schema.app_users u ON u.user_id = g.host_id
       ${where} ORDER BY g.created_at DESC, g.group_id DESC LIMIT 100`, []);
    },
    selectCategories1(params, executor = pool) {
      return executor.query('SELECT category_id FROM skillswap_schema.categories WHERE category_name = $1', params);
    },
    insertStudyGroups1(params, executor = pool) {
      return executor.query(`INSERT INTO skillswap_schema.study_groups (host_id, category_id, title, description, capacity)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`, params);
    },
    insertGroupMembers1(params, executor = pool) {
      return executor.query(`INSERT INTO skillswap_schema.group_members (group_id, user_id, member_role)
         VALUES ($1, $2, 'host')`, params);
    },
    selectGroupMembers3(params, executor = pool) {
      return executor.query(`SELECT gm.user_id, gm.member_role, gm.joined_at, u.full_name
       FROM skillswap_schema.group_members gm JOIN skillswap_schema.app_users u USING (user_id)
       WHERE gm.group_id = $1 AND gm.status = 'active' ORDER BY gm.joined_at`, params);
    },
    selectStudyGroups3(params, executor = pool) {
      return executor.query('SELECT * FROM skillswap_schema.study_groups WHERE group_id = $1 FOR UPDATE', params);
    },
    selectGroupMembers4(params, executor = pool) {
      return executor.query(`SELECT COUNT(*) FROM skillswap_schema.group_members WHERE group_id = $1 AND status = 'active'`, params);
    },
    insertGroupMembers2(params, executor = pool) {
      return executor.query(`INSERT INTO skillswap_schema.group_members (group_id, user_id, member_role, status)
         VALUES ($1, $2, 'member', 'active') ON CONFLICT (group_id, user_id)
         DO UPDATE SET status = 'active', member_role = 'member', joined_at = CURRENT_TIMESTAMP RETURNING *`, params);
    },
    updateGroupMembers1(params, executor = pool) {
      return executor.query(`UPDATE skillswap_schema.group_members SET status = 'left'
       WHERE group_id = $1 AND user_id = $2 AND status = 'active' RETURNING *`, params);
    },
    updateStudyGroups1(params, executor = pool) {
      return executor.query('UPDATE skillswap_schema.study_groups SET status = $1 WHERE group_id = $2 RETURNING *', params);
    },
    updateStudyGroups2(params, executor = pool) {
      return executor.query(`UPDATE skillswap_schema.study_groups SET title = $1, description = $2, status = $3
         WHERE group_id = $4 RETURNING *`, params);
    },
    updateSessions2(params, executor = pool) {
      return executor.query(`UPDATE skillswap_schema.sessions SET status = 'cancelled'
         WHERE group_id = $1 AND status IN ('proposed', 'confirmed')`, params);
    },
    updateGroupMembers2(params, executor = pool) {
      return executor.query(`UPDATE skillswap_schema.group_members SET status = 'removed'
       WHERE group_id = $1 AND user_id = $2 AND status = 'active' RETURNING *`, params);
    },
    selectMessages3(params, executor = pool) {
      return executor.query(`SELECT m.message_id, m.sender_id, u.full_name AS sender_name, m.body, m.created_at
       FROM skillswap_schema.messages m JOIN skillswap_schema.app_users u ON u.user_id = m.sender_id
       WHERE m.group_id = $1 ORDER BY m.created_at, m.message_id LIMIT 500`, params);
    },
    insertMessages2(params, executor = pool) {
      return executor.query('INSERT INTO skillswap_schema.messages (group_id, sender_id, body) VALUES ($1, $2, $3) RETURNING *', params);
    }
});
