module.exports = pool => ({
    selectSyncState1(params, executor = pool) {
      return executor.query('SELECT version FROM skillswap_schema.sync_state WHERE id = TRUE', params);
    },
    selectSkillPosts1(params, executor = pool) {
      return executor.query(`SELECT u.user_id, u.full_name, p.course, p.year_level,
              (SELECT COUNT(*)::int FROM skillswap_schema.skill_posts s WHERE s.user_id = u.user_id AND s.status = 'active') AS listing_count,
              (SELECT ROUND(AVG(r.rating), 1)::float FROM skillswap_schema.exchange_reviews r WHERE r.reviewee_id = u.user_id) AS average_rating,
              (SELECT COUNT(*)::int FROM skillswap_schema.exchange_reviews r WHERE r.reviewee_id = u.user_id) AS review_count,
              EXISTS (SELECT 1 FROM skillswap_schema.profile_images i WHERE i.user_id = u.user_id) AS has_avatar
       FROM skillswap_schema.app_users u
       LEFT JOIN skillswap_schema.student_profiles p ON p.user_id = u.user_id
       WHERE u.role = 'student' AND u.is_active = TRUE AND u.user_id <> $1
         AND ($2 = '' OR u.full_name ILIKE '%' || $2 || '%')
         AND ($3::integer IS NULL OR p.year_level = $3)
         AND ($4 = '' OR LOWER(p.course) = LOWER($4))
       ORDER BY u.full_name, u.user_id LIMIT 30`, params);
    },
    selectStudentProfiles1(params, executor = pool) {
      return executor.query(`SELECT DISTINCT p.course FROM skillswap_schema.student_profiles p
       JOIN skillswap_schema.app_users u ON u.user_id = p.user_id
       WHERE u.role = 'student' AND u.is_active = TRUE
       ORDER BY p.course LIMIT 100`, params);
    },
    selectStudentProfiles2(params, executor = pool) {
      return executor.query(`SELECT DISTINCT p.year_level FROM skillswap_schema.student_profiles p
       JOIN skillswap_schema.app_users u ON u.user_id = p.user_id
       WHERE u.role = 'student' AND u.is_active = TRUE
       ORDER BY p.year_level`, params);
    },
    selectNotifications1(params, executor = pool) {
      return executor.query(`SELECT notification_id, actor_id, kind, body, reference_type, reference_id, read_at, created_at
       FROM skillswap_schema.notifications WHERE user_id = $1
       ORDER BY created_at DESC, notification_id DESC LIMIT 100`, params);
    },
    updateNotifications1(params, executor = pool) {
      return executor.query(`UPDATE skillswap_schema.notifications SET read_at = COALESCE(read_at, CURRENT_TIMESTAMP)
       WHERE notification_id = $1 AND user_id = $2 RETURNING *`, params);
    },
    updateNotifications2(params, executor = pool) {
      return executor.query(`UPDATE skillswap_schema.notifications SET read_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND read_at IS NULL`, params);
    },
    selectAppUsers1(params, executor = pool) {
      return executor.query(`SELECT u.user_id, u.full_name, u.email, p.course, p.year_level, p.bio,
       EXISTS (SELECT 1 FROM skillswap_schema.profile_images i WHERE i.user_id = u.user_id) AS has_avatar
       FROM skillswap_schema.app_users u LEFT JOIN skillswap_schema.student_profiles p USING (user_id)
       WHERE u.user_id = $1`, params);
    },
    selectProfileImage1(params, executor = pool) {
      return executor.query(`SELECT i.mime_type, i.image_data
       FROM skillswap_schema.profile_images i
       JOIN skillswap_schema.app_users u ON u.user_id = i.user_id
       WHERE i.user_id = $1 AND u.role = 'student' AND u.is_active = TRUE`, params);
    },
    upsertProfileImage1(params, executor = pool) {
      return executor.query(`INSERT INTO skillswap_schema.profile_images (user_id, mime_type, image_data)
       VALUES ($1, $2, $3) ON CONFLICT (user_id) DO UPDATE
       SET mime_type = EXCLUDED.mime_type, image_data = EXCLUDED.image_data, updated_at = CURRENT_TIMESTAMP`, params);
    },
    deleteProfileImage1(params, executor = pool) {
      return executor.query('DELETE FROM skillswap_schema.profile_images WHERE user_id = $1', params);
    },
    updateAppUsers1(params, executor = pool) {
      return executor.query('UPDATE skillswap_schema.app_users SET full_name = $1 WHERE user_id = $2', params);
    },
    insertStudentProfiles1(params, executor = pool) {
      return executor.query(`INSERT INTO skillswap_schema.student_profiles (user_id, course, year_level, bio)
         VALUES ($1, $2, $3, $4) ON CONFLICT (user_id) DO UPDATE
         SET course = EXCLUDED.course, year_level = EXCLUDED.year_level, bio = EXCLUDED.bio
         RETURNING user_id, course, year_level, bio`, params);
    },
    selectCategories1(params, executor = pool) {
      return executor.query('SELECT category_id, category_name FROM skillswap_schema.categories ORDER BY category_name', params);
    },
    listSkills({ mine, userId, role, category, type, query }) {
      const filters = [];
      const params = [];
      if (mine) { params.push(userId); filters.push(`p.user_id = $${params.length}`); }
      else if (role === 'student') filters.push("p.status = 'active'");
      else filters.push("p.status <> 'archived'");
      if (category) { params.push(String(category)); filters.push(`c.category_name = $${params.length}`); }
      if (type) { params.push(type); filters.push(`p.post_type = $${params.length}`); }
      if (query) { params.push(`%${String(query).slice(0, 100)}%`); filters.push(`(p.title ILIKE $${params.length} OR p.description ILIKE $${params.length} OR u.full_name ILIKE $${params.length})`); }
      return pool.query(`SELECT p.skill_id, p.user_id, p.title, p.description, p.post_type, p.status, p.created_at,
              c.category_name, u.full_name AS author
       FROM skillswap_schema.skill_posts p
       JOIN skillswap_schema.categories c USING (category_id)
       JOIN skillswap_schema.app_users u ON u.user_id = p.user_id
       WHERE ${filters.join(' AND ')} ORDER BY p.created_at DESC, p.skill_id DESC LIMIT 100`, params);
    },
    selectSkillPosts3(params, executor = pool) {
      return executor.query(`SELECT p.*, c.category_name, u.full_name AS author FROM skillswap_schema.skill_posts p
       JOIN skillswap_schema.categories c USING (category_id)
       JOIN skillswap_schema.app_users u ON u.user_id = p.user_id WHERE p.skill_id = $1`, params);
    },
    selectCategories2(params, executor = pool) {
      return executor.query('SELECT category_id FROM skillswap_schema.categories WHERE category_name = $1', params);
    },
    insertSkillPosts1(params, executor = pool) {
      return executor.query(`INSERT INTO skillswap_schema.skill_posts (user_id, category_id, title, description, post_type)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`, params);
    },
    updateSkillPosts1(params, executor = pool) {
      return executor.query(`UPDATE skillswap_schema.skill_posts SET category_id = $1, title = $2, description = $3, post_type = $4
       WHERE skill_id = $5 AND user_id = $6 AND status <> 'archived' RETURNING *`, params);
    },
    selectSkillPosts4(params, executor = pool) {
      return executor.query('SELECT * FROM skillswap_schema.skill_posts WHERE skill_id = $1 FOR UPDATE', params);
    },
    selectExchangeRequests1(params, executor = pool) {
      return executor.query(`SELECT (
        EXISTS (SELECT 1 FROM skillswap_schema.exchange_requests WHERE skill_id = $1 OR offered_skill_id = $1)
        OR EXISTS (SELECT 1 FROM skillswap_schema.reports WHERE skill_id = $1)
      ) AS used`, params);
    },
    updateSkillPosts2(params, executor = pool) {
      return executor.query("UPDATE skillswap_schema.skill_posts SET status = 'archived' WHERE skill_id = $1", params);
    },
    deleteSkillPosts1(params, executor = pool) {
      return executor.query('DELETE FROM skillswap_schema.skill_posts WHERE skill_id = $1', params);
    },
    updateSkillPosts3(params, executor = pool) {
      return executor.query(`UPDATE skillswap_schema.skill_posts SET status = $1 WHERE skill_id = $2 AND status <> 'archived' RETURNING *`, params);
    },
    listExchanges(userId, role) {
      const values = [];
      let where = '';
      if (role === 'student') { values.push(userId); where = 'WHERE e.sender_id = $1 OR e.receiver_id = $1'; }
      const params = [...values, userId];
      const reviewedByPlaceholder = values.length + 1;
      return pool.query(`SELECT e.*, p.title AS skill_title, p.post_type, sender.full_name AS sender_name,
              receiver.full_name AS receiver_name, offered.title AS offered_skill_title,
              EXISTS (SELECT 1 FROM skillswap_schema.profile_images i WHERE i.user_id = sender.user_id) AS sender_has_avatar,
              EXISTS (SELECT 1 FROM skillswap_schema.profile_images i WHERE i.user_id = receiver.user_id) AS receiver_has_avatar,
              EXISTS (SELECT 1 FROM skillswap_schema.exchange_reviews r
                      WHERE r.exchange_id = e.request_id AND r.reviewer_id = $${reviewedByPlaceholder}) AS reviewed_by_me
       FROM skillswap_schema.exchange_requests e
       JOIN skillswap_schema.skill_posts p ON p.skill_id = e.skill_id
       JOIN skillswap_schema.app_users sender ON sender.user_id = e.sender_id
       JOIN skillswap_schema.app_users receiver ON receiver.user_id = e.receiver_id
       LEFT JOIN skillswap_schema.skill_posts offered ON offered.skill_id = e.offered_skill_id
       ${where} ORDER BY e.created_at DESC, e.request_id DESC LIMIT 100`, params);
    },
    selectSkillPosts5(params, executor = pool) {
      return executor.query('SELECT * FROM skillswap_schema.skill_posts WHERE skill_id = $1', params);
    },
    selectSkillPosts6(params, executor = pool) {
      return executor.query('SELECT * FROM skillswap_schema.skill_posts WHERE skill_id = $1', params);
    },
    insertExchangeRequests1(params, executor = pool) {
      return executor.query(`INSERT INTO skillswap_schema.exchange_requests (sender_id, receiver_id, skill_id, offered_skill_id, message)
         VALUES ($1, $2, $3, $4, $5) RETURNING *`, params);
    },
    selectExchangeRequests2(params, executor = pool) {
      return executor.query('SELECT * FROM skillswap_schema.exchange_requests WHERE request_id = $1 FOR UPDATE', params);
    },
    updateExchangeRequests1(params, executor = pool) {
      return executor.query('UPDATE skillswap_schema.exchange_requests SET status = $1 WHERE request_id = $2 RETURNING *', params);
    },
    updateSessions1(params, executor = pool) {
      return executor.query(`UPDATE skillswap_schema.sessions SET status = CASE
             WHEN $1 = 'completed' AND status = 'confirmed' AND end_time <= CURRENT_TIMESTAMP THEN 'completed'
             ELSE 'cancelled' END
           WHERE exchange_id = $2 AND status IN ('proposed', 'confirmed')`, params);
    },
    selectSkillPosts7(params, executor = pool) {
      return executor.query('SELECT * FROM skillswap_schema.skill_posts WHERE skill_id = $1 AND status = $2', params);
    },
    insertReports1(params, executor = pool) {
      return executor.query('INSERT INTO skillswap_schema.reports (reporter_id, skill_id, reason) VALUES ($1, $2, $3) RETURNING *', params);
    },
    selectReports1(params, executor = pool) {
      return executor.query(`SELECT r.*, p.title AS skill_title, owner.full_name AS skill_author, reporter.full_name AS reporter_name
       FROM skillswap_schema.reports r JOIN skillswap_schema.skill_posts p USING (skill_id)
       JOIN skillswap_schema.app_users owner ON owner.user_id = p.user_id
       JOIN skillswap_schema.app_users reporter ON reporter.user_id = r.reporter_id
       ORDER BY r.created_at DESC LIMIT 100`, params);
    },
    updateReports1(params, executor = pool) {
      return executor.query(`UPDATE skillswap_schema.reports SET status = $1 WHERE report_id = $2 AND status = 'pending' RETURNING *`, params);
    },
    selectAppUsers2(params, executor = pool) {
      return executor.query('SELECT user_id, full_name, email, role, is_active, created_at FROM skillswap_schema.app_users ORDER BY user_id', params);
    },
    selectAppUsers3(params, executor = pool) {
      return executor.query(`SELECT
      (SELECT COUNT(*)::int FROM skillswap_schema.app_users) AS users,
      (SELECT COUNT(*)::int FROM skillswap_schema.skill_posts WHERE status = 'active') AS skills,
      (SELECT COUNT(*)::int FROM skillswap_schema.exchange_requests) AS exchanges,
      (SELECT COUNT(*)::int FROM skillswap_schema.reports WHERE status = 'pending') AS pending_reports`, params);
    },
    updateAppUsers2(params, executor = pool) {
      return executor.query(`UPDATE skillswap_schema.app_users SET role = COALESCE($1, role), is_active = COALESCE($2, is_active)
       WHERE user_id = $3 RETURNING user_id, full_name, email, role, is_active`, params);
    }
});
