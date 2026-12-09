const { fail, required, optional, choice, id, date, one, student, staff } = require('../http.cjs');

module.exports = ({ model, transaction }) => {
  async function exchangeFor(user, exchangeId, client = undefined) {
    const exchange = one(await model.selectExchangeRequests1([id(exchangeId)], client));
    if (exchange.sender_id !== user.user_id && exchange.receiver_id !== user.user_id) fail(403, 'Not your exchange');
    return exchange;
  }

  async function groupFor(groupId, client = undefined) {
    return one(await model.selectStudyGroups1([id(groupId)], client));
  }

  async function membership(userId, groupId, client = undefined) {
    return (await model.selectGroupMembers1([groupId, userId], client)).rows[0];
  }

  async function activeMember(user, groupId, client = undefined) {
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

  const getExchangesByIdMessages = async (req, res) => {
    const exchange = await exchangeFor(req.user, req.params.id);
    if (!['accepted', 'completed', 'cancelled'].includes(exchange.status)) fail(409, 'Chat opens after acceptance');
    const messages = (await model.selectMessages1([exchange.request_id])).rows;
    res.json({ messages });
  };

  const getMessages = async (req, res) => {
    student(req);
    const messages = (await model.selectMessages2([req.user.user_id])).rows;
    res.json({ messages: messages.reverse() });
  };

  const getUsersByIdMessages = async (req, res) => {
    student(req);
    const recipientId = id(req.params.id);
    if (recipientId === req.user.user_id) fail(400, 'Cannot message yourself');
    one(await model.selectDirectRecipient1([recipientId]), 'Student not found');
    const messages = (await model.selectDirectMessages1([req.user.user_id, recipientId])).rows.reverse();
    res.json({ messages });
  };

  const postUsersByIdMessages = async (req, res) => {
    student(req);
    const recipientId = id(req.params.id);
    if (recipientId === req.user.user_id) fail(400, 'Cannot message yourself');
    one(await model.selectDirectRecipient1([recipientId]), 'Student not found');
    const body = required(req.body.body, 'message', 500);
    const message = one(await model.insertDirectMessage1([req.user.user_id, recipientId, body]));
    res.status(201).json({ message });
  };

  const postExchangesByIdMessages = async (req, res) => {
    student(req);
    const exchange = await exchangeFor(req.user, req.params.id);
    if (exchange.status !== 'accepted') fail(409, 'Exchange is not active');
    const body = required(req.body.body, 'message', 500);
    const message = one(await model.insertMessages1([exchange.request_id, req.user.user_id, body]));
    res.status(201).json({ message });
  };

  const postExchangesByIdReview = async (req, res) => {
    student(req);
    const exchange = await exchangeFor(req.user, req.params.id);
    if (exchange.status !== 'completed') fail(409, 'Complete the exchange before reviewing');
    const rating = Number(req.body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) fail(400, 'Rating must be 1-5');
    const comment = optional(req.body.comment, 'comment', 300);
    const reviewee = exchange.sender_id === req.user.user_id ? exchange.receiver_id : exchange.sender_id;
    const review = one(await model.insertExchangeReviews1([exchange.request_id, req.user.user_id, reviewee, rating, comment]));
    res.status(201).json({ review });
  };

  const getUsersByIdReviews = async (req, res) => {
    const userId = id(req.params.id);
    one(await model.selectAppUsers1([userId]), 'User not found');
    const reviews = (await model.selectExchangeReviews1([userId])).rows;
    const summary = one(await model.selectExchangeReviews2([userId]));
    res.json({ reviews, count: summary.count, average: summary.average });
  };

  const getCalendar = async (req, res) => {
    const sessions = (await model.listCalendar(req.user.user_id, req.user.role)).rows;
    res.json({ sessions });
  };

  async function createSession(req, res, scope, scopeId) {
    student(req);
    const data = slot(req.body);
    const session = await transaction(async client => {
      let exchangeId = null;
      let groupId = null;
      let status = 'proposed';
      if (scope === 'exchange') {
        const exchange = one(await model.selectExchangeRequests2([id(scopeId)], client));
        if (![exchange.sender_id, exchange.receiver_id].includes(req.user.user_id)) fail(403, 'Not your exchange');
        if (exchange.status !== 'accepted') fail(409, 'Exchange is not active');
        exchangeId = exchange.request_id;
      } else {
        const group = one(await model.selectStudyGroups2([id(scopeId)], client));
        if (!await membership(req.user.user_id, group.group_id, client)) fail(403, 'Join this circle first');
        if (group.status !== 'open') fail(409, 'Circle is closed');
        groupId = group.group_id;
        if (group.host_id === req.user.user_id) status = 'confirmed';
      }
      return one(await model.insertSessions1([exchangeId, groupId, req.user.user_id, data.start, data.end, data.mode, data.location, status], client));
    });
    res.status(201).json({ session });
  }

  const postExchangesByIdSessions = (req, res) => createSession(req, res, 'exchange', req.params.id);
  const postGroupsByIdSessions = (req, res) => createSession(req, res, 'group', req.params.id);

  const patchSessionsById = async (req, res) => {
    student(req);
    const action = choice(req.body.action, ['confirm', 'decline', 'cancel', 'complete', 'counter'], 'action');
    const updated = await transaction(async client => {
      const current = one(await model.selectSessions2([id(req.params.id)], client));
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
      return one(await model.updateSessions1([status, proposer, data?.start || null, data?.end || null, data?.mode || null, data?.location || null, current.session_id], client));
    });
    res.json({ session: updated });
  };

  const getGroups = async (req, res) => {
    const groups = (await model.listGroups(req.user.role)).rows;
    res.json({ groups });
  };

  const postGroups = async (req, res) => {
    student(req);
    const title = required(req.body.title, 'title', 100);
    const description = required(req.body.description, 'description', 300);
    const capacity = Number(req.body.capacity);
    if (!Number.isInteger(capacity) || capacity < 2 || capacity > 20) fail(400, 'Capacity must be 2-20');
    const category = one(await model.selectCategories1([req.body.category]), 'Category not found');
    const group = await transaction(async client => {
      const created = one(await model.insertStudyGroups1([req.user.user_id, category.category_id, title, description, capacity], client));
      await model.insertGroupMembers1([created.group_id, req.user.user_id], client);
      return created;
    });
    res.status(201).json({ group });
  };

  const getGroupsById = async (req, res) => {
    const group = await groupFor(req.params.id);
    if (group.status === 'archived' && req.user.role === 'student') fail(404, 'Circle not found');
    const members = (await model.selectGroupMembers3([group.group_id])).rows;
    res.json({ group, members });
  };

  const postGroupsByIdJoin = async (req, res) => {
    student(req);
    const result = await transaction(async client => {
      const group = one(await model.selectStudyGroups3([id(req.params.id)], client));
      if (group.status !== 'open') fail(409, 'Circle is closed');
      if (await membership(req.user.user_id, group.group_id, client)) fail(409, 'Already a member');
      const count = Number((await model.selectGroupMembers4([group.group_id], client)).rows[0].count);
      if (count >= group.capacity) fail(409, 'Circle is full');
      return one(await model.insertGroupMembers2([group.group_id, req.user.user_id], client));
    });
    res.status(201).json({ membership: result });
  };

  const postGroupsByIdLeave = async (req, res) => {
    student(req);
    const group = await groupFor(req.params.id);
    if (group.host_id === req.user.user_id) fail(409, 'Host must close the circle');
    const member = one(await model.updateGroupMembers1([group.group_id, req.user.user_id]), 'Active membership not found');
    res.json({ membership: member });
  };

  const patchGroupsById = async (req, res) => {
    const group = await groupFor(req.params.id);
    if (req.user.role !== 'student') {
      staff(req);
      const status = choice(req.body.status, ['archived', 'open'], 'status');
      const updated = one(await model.updateStudyGroups1([status, group.group_id]));
      return res.json({ group: updated });
    }
    if (group.host_id !== req.user.user_id) fail(403, 'Host access required');
    const title = req.body.title == null ? group.title : required(req.body.title, 'title', 100);
    const description = req.body.description == null ? group.description : required(req.body.description, 'description', 300);
    const status = req.body.status == null ? group.status : choice(req.body.status, ['closed'], 'status');
    if (group.status !== 'open') fail(409, 'Circle is not open');
    const updated = await transaction(async client => {
      const result = one(await model.updateStudyGroups2([title, description, status, group.group_id], client));
      if (status === 'closed') await model.updateSessions2([group.group_id], client);
      return result;
    });
    res.json({ group: updated });
  };

  const deleteGroupsByIdMembersByUserId = async (req, res) => {
    student(req);
    const group = await groupFor(req.params.id);
    if (group.host_id !== req.user.user_id) fail(403, 'Host access required');
    if (group.status !== 'open') fail(409, 'Circle is closed');
    const userId = id(req.params.userId);
    if (userId === group.host_id) fail(409, 'Cannot remove the host');
    const member = one(await model.updateGroupMembers2([group.group_id, userId]), 'Active membership not found');
    res.json({ membership: member });
  };

  const getGroupsByIdMessages = async (req, res) => {
    const group = await activeMember(req.user, req.params.id);
    const messages = (await model.selectMessages3([group.group_id])).rows;
    res.json({ messages });
  };

  const postGroupsByIdMessages = async (req, res) => {
    student(req);
    const group = await activeMember(req.user, req.params.id);
    if (group.status !== 'open') fail(409, 'Circle is closed');
    const body = required(req.body.body, 'message', 500);
    const message = one(await model.insertMessages2([group.group_id, req.user.user_id, body]));
    res.status(201).json({ message });
  };
  return { getExchangesByIdMessages, getMessages, getUsersByIdMessages, postUsersByIdMessages, postExchangesByIdMessages, postExchangesByIdReview, getUsersByIdReviews, getCalendar, postExchangesByIdSessions, postGroupsByIdSessions, patchSessionsById, getGroups, postGroups, getGroupsById, postGroupsByIdJoin, postGroupsByIdLeave, patchGroupsById, deleteGroupsByIdMembersByUserId, getGroupsByIdMessages, postGroupsByIdMessages };
};
