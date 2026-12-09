const { fail, required, optional, choice, id, one, student, staff, admin } = require('../http.cjs');

module.exports = ({ model, transaction }) => {
  const getSyncVersion = async (_req, res) => {
    const result = await model.selectSyncState1([]);
    res.json({ version: Number(result.rows[0].version) });
  };

  const getUsers = async (req, res) => {
    student(req);
    const name = String(req.query.name || '').trim().slice(0, 100);
    const course = String(req.query.course || '').trim().slice(0, 100);
    const year = req.query.year == null || req.query.year === '' ? null : Number(req.query.year);
    if (year !== null && (!Number.isInteger(year) || year < 1 || year > 10)) fail(400, 'Invalid year level');
    const [usersResult, coursesResult, yearsResult] = await Promise.all([model.selectSkillPosts1([req.user.user_id, name, year, course]), model.selectStudentProfiles1([]), model.selectStudentProfiles2([])]);
    res.json({ users: usersResult.rows, courses: coursesResult.rows.map(row => row.course), years: yearsResult.rows.map(row => row.year_level) });
  };

  const getNotifications = async (req, res) => {
    const notifications = (await model.selectNotifications1([req.user.user_id])).rows;
    res.json({ notifications });
  };

  const patchNotificationsByIdRead = async (req, res) => {
    const notification = one(await model.updateNotifications1([id(req.params.id), req.user.user_id]));
    res.json({ notification });
  };

  const postNotificationsReadAll = async (req, res) => {
    await model.updateNotifications2([req.user.user_id]);
    res.json({ ok: true });
  };
  const getProfile = async (req, res) => {
    student(req);
    const profile = (await model.selectAppUsers1([req.user.user_id])).rows[0];
    res.json({ profile });
  };

  const getUserAvatar = async (req, res) => {
    const image = one(await model.selectProfileImage1([id(req.params.id)]), 'Photo not found');
    res.set('Cache-Control', 'no-cache');
    res.set('X-Content-Type-Options', 'nosniff');
    res.type(image.mime_type).send(image.image_data);
  };

  const putProfileAvatar = async (req, res) => {
    student(req);
    const mime = req.get('content-type')?.split(';')[0]?.toLowerCase();
    const bytes = req.body;
    if (!Buffer.isBuffer(bytes) || !bytes.length || bytes.length > 524288) fail(400, 'Choose an image up to 512 KB');
    const png = mime === 'image/png' && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const jpeg = mime === 'image/jpeg' && bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    const webp = mime === 'image/webp' && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
    if (!png && !jpeg && !webp) fail(400, 'Use a PNG, JPEG, or WebP image');
    await model.upsertProfileImage1([req.user.user_id, mime, bytes]);
    res.json({ hasAvatar: true });
  };

  const deleteProfileAvatar = async (req, res) => {
    student(req);
    await model.deleteProfileImage1([req.user.user_id]);
    res.json({ hasAvatar: false });
  };

  const putProfile = async (req, res) => {
    student(req);
    const name = required(req.body.name, 'name', 100);
    const course = required(req.body.course, 'course', 100);
    const year = Number(req.body.yearLevel);
    if (!Number.isInteger(year) || year < 1 || year > 10) fail(400, 'Invalid year level');
    const bio = optional(req.body.bio, 'bio', 350);
    const profile = await transaction(async client => {
      await model.updateAppUsers1([name, req.user.user_id], client);
      return one(await model.insertStudentProfiles1([req.user.user_id, course, year, bio], client));
    });
    res.json({ profile: { ...profile, full_name: name } });
  };

  const getCategories = async (_req, res) => res.json({ categories: (await model.selectCategories1([])).rows });

  const getSkills = async (req, res) => {
    const mine = req.query.mine === '1';
    if (mine) student(req);
    const type = req.query.type ? choice(req.query.type, ['offer', 'request'], 'type') : null;
    const skills = (await model.listSkills({
      mine, userId: req.user.user_id, role: req.user.role,
      category: req.query.category, type, query: req.query.q
    })).rows;
    res.json({ skills });
  };

  const getSkillsById = async (req, res) => {
    const skill = one(await model.selectSkillPosts3([id(req.params.id)]));
    if (req.user.role === 'student' && skill.status !== 'active' && skill.user_id !== req.user.user_id) fail(404, 'Listing not found');
    res.json({ skill });
  };

  async function skillFields(body) {
    const title = required(body.title, 'title', 100);
    const description = required(body.description, 'description', 300);
    const type = choice(body.type, ['offer', 'request'], 'type');
    const category = one(await model.selectCategories2([body.category]), 'Category not found');
    return { title, description, type, categoryId: category.category_id };
  }

  const postSkills = async (req, res) => {
    student(req);
    const fields = await skillFields(req.body);
    const skill = one(await model.insertSkillPosts1([req.user.user_id, fields.categoryId, fields.title, fields.description, fields.type]));
    res.status(201).json({ skill });
  };

  const putSkillsById = async (req, res) => {
    student(req);
    const fields = await skillFields(req.body);
    const skill = one(await model.updateSkillPosts1([fields.categoryId, fields.title, fields.description, fields.type, id(req.params.id), req.user.user_id]));
    res.json({ skill });
  };

  const deleteSkillsById = async (req, res) => {
    student(req);
    const skillId = id(req.params.id);
    const result = await transaction(async client => {
      const skill = one(await model.selectSkillPosts4([skillId], client));
      if (skill.user_id !== req.user.user_id) fail(403, 'Not your listing');
      const referenced = (await model.selectExchangeRequests1([skillId], client)).rows[0].used;
      if (referenced) await model.updateSkillPosts2([skillId], client);
      else await model.deleteSkillPosts1([skillId], client);
      return referenced ? 'archived' : 'deleted';
    });
    res.json({ status: result });
  };

  const patchSkillsByIdModeration = async (req, res) => {
    staff(req);
    const status = choice(req.body.status, ['active', 'hidden'], 'status');
    const skill = one(await model.updateSkillPosts3([status, id(req.params.id)]));
    res.json({ skill });
  };

  const getExchanges = async (req, res) => {
    const exchanges = (await model.listExchanges(req.user.user_id, req.user.role)).rows;
    res.json({ exchanges });
  };

  const postExchanges = async (req, res) => {
    student(req);
    const skillId = id(req.body.skillId);
    const message = optional(req.body.message, 'message', 300);
    const offeredId = req.body.offeredSkillId == null || req.body.offeredSkillId === '' ? null : id(req.body.offeredSkillId);
    const exchange = await transaction(async client => {
      const target = one(await model.selectSkillPosts5([skillId], client));
      if (target.status !== 'active') fail(409, 'Listing is unavailable');
      if (target.user_id === req.user.user_id) fail(400, 'Cannot request your own listing');
      if (offeredId) {
        const offered = one(await model.selectSkillPosts6([offeredId], client));
        if (offered.user_id !== req.user.user_id || offered.post_type !== 'offer' || offered.status !== 'active') fail(400, 'Invalid offered skill');
      }
      return one(await model.insertExchangeRequests1([req.user.user_id, target.user_id, skillId, offeredId, message], client));
    });
    res.status(201).json({ exchange });
  };

  const patchExchangesByIdStatus = async (req, res) => {
    student(req);
    const next = choice(req.body.status, ['accepted', 'rejected', 'cancelled', 'completed'], 'status');
    const exchange = await transaction(async client => {
      const current = one(await model.selectExchangeRequests2([id(req.params.id)], client));
      const sender = current.sender_id === req.user.user_id;
      const receiver = current.receiver_id === req.user.user_id;
      if (!sender && !receiver) fail(403, 'Not your exchange');
      const allowed = current.status === 'pending' ? (receiver ? ['accepted', 'rejected'] : ['cancelled']) : current.status === 'accepted' ? ['completed', 'cancelled'] : [];
      if (!allowed.includes(next)) fail(409, 'Invalid exchange status change');
      const updated = one(await model.updateExchangeRequests1([next, current.request_id], client));
      if (next === 'cancelled' || next === 'completed') {
        await model.updateSessions1([next, current.request_id], client);
      }
      return updated;
    });
    res.json({ exchange });
  };

  const postReports = async (req, res) => {
    student(req);
    const skillId = id(req.body.skillId);
    const reason = required(req.body.reason, 'reason', 300);
    const skill = one(await model.selectSkillPosts7([skillId, 'active']));
    if (skill.user_id === req.user.user_id) fail(400, 'Cannot report your own listing');
    const report = one(await model.insertReports1([req.user.user_id, skillId, reason]));
    res.status(201).json({ report });
  };

  const getReports = async (req, res) => {
    staff(req);
    const reports = (await model.selectReports1([])).rows;
    res.json({ reports });
  };

  const patchReportsByIdStatus = async (req, res) => {
    staff(req);
    const status = choice(req.body.status, ['resolved', 'dismissed'], 'status');
    const report = one(await model.updateReports1([status, id(req.params.id)]), 'Pending report not found');
    res.json({ report });
  };

  const getAdminUsers = async (req, res) => {
    admin(req);
    res.json({ users: (await model.selectAppUsers2([])).rows });
  };

  const getStats = async (req, res) => {
    staff(req);
    const stats = one(await model.selectAppUsers3([]));
    res.json({ stats });
  };

  const patchAdminUsersById = async (req, res) => {
    admin(req);
    const userId = id(req.params.id);
    const role = req.body.role == null ? null : choice(req.body.role, ['student', 'moderator', 'admin'], 'role');
    const active = req.body.isActive == null ? null : req.body.isActive;
    if (active !== null && typeof active !== 'boolean') fail(400, 'Invalid active status');
    if (role === null && active === null) fail(400, 'No changes supplied');
    if (userId === req.user.user_id && (active === false || role && role !== 'admin')) fail(409, 'Cannot remove your own administrator access');
    const user = one(await model.updateAppUsers2([role, active, userId]));
    res.json({ user });
  };
  return { getSyncVersion, getUsers, getNotifications, patchNotificationsByIdRead, postNotificationsReadAll, getProfile, getUserAvatar, putProfileAvatar, deleteProfileAvatar, putProfile, getCategories, getSkills, getSkillsById, postSkills, putSkillsById, deleteSkillsById, patchSkillsByIdModeration, getExchanges, postExchanges, patchExchangesByIdStatus, postReports, getReports, patchReportsByIdStatus, getAdminUsers, getStats, patchAdminUsersById };
};
