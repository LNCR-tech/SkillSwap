const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const { pool } = require('../src/models/db.cjs');

const base = process.env.API_URL || 'http://127.0.0.1:3000';
const suffix = crypto.randomUUID().slice(0, 8);
const created = { users: [], skills: [], exchanges: [], groups: [] };

async function request(method, path, token, body, expected) {
  const response = await fetch(`${base}/api${path}`, {
    method,
    headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await response.json();
  assert.equal(response.status, expected, `${method} ${path}: ${JSON.stringify(result)}`);
  return result;
}

async function requestImage(path, token, bytes, expected) {
  const response = await fetch(base + '/api' + path, {
    method: 'PUT',
    headers: { authorization: 'Bearer ' + token, 'content-type': 'image/png' },
    body: bytes,
  });
  const result = await response.json();
  assert.equal(response.status, expected, JSON.stringify(result));
  return result;
}

async function cleanup() {
  if (!created.users.length) return;
  const ids = created.users;
  await pool.query('DELETE FROM skillswap_schema.notifications WHERE user_id = ANY($1::int[]) OR actor_id = ANY($1::int[])', [ids]);
  await pool.query('DELETE FROM skillswap_schema.messages WHERE sender_id = ANY($1::int[])', [ids]);
  await pool.query('DELETE FROM skillswap_schema.exchange_reviews WHERE reviewer_id = ANY($1::int[])', [ids]);
  await pool.query('DELETE FROM skillswap_schema.sessions WHERE proposed_by = ANY($1::int[])', [ids]);
  await pool.query('DELETE FROM skillswap_schema.group_members WHERE user_id = ANY($1::int[])', [ids]);
  await pool.query('DELETE FROM skillswap_schema.study_groups WHERE host_id = ANY($1::int[])', [ids]);
  await pool.query('DELETE FROM skillswap_schema.reports WHERE reporter_id = ANY($1::int[])', [ids]);
  await pool.query('DELETE FROM skillswap_schema.exchange_requests WHERE sender_id = ANY($1::int[])', [ids]);
  await pool.query('DELETE FROM skillswap_schema.skill_posts WHERE user_id = ANY($1::int[])', [ids]);
  await pool.query('DELETE FROM skillswap_schema.student_profiles WHERE user_id = ANY($1::int[])', [ids]);
  await pool.query('DELETE FROM skillswap_schema.app_users WHERE user_id = ANY($1::int[])', [ids]);
}

async function main() {
  const health = await request('GET', '/health', null, null, 200);
  assert.equal(health.database, 'connected');
  const missingToken = await request('GET', '/auth/me', null, null, 401);
  assert.equal(typeof missingToken.error, 'string');
  const badLogin = await request('POST', '/auth/login', null, { email: 'missing@example.invalid', password: 'WrongPass123!' }, 401);
  assert.equal(typeof badLogin.error, 'string');
  const host = await request('POST', '/auth/register', null, { name: 'Smoke Host', email: `smoke-host-${suffix}@example.invalid`, password: 'SmokePass123!' }, 201);
  created.users.push(host.user.user_id);
  const partner = await request('POST', '/auth/register', null, { name: 'Smoke Partner', email: `smoke-partner-${suffix}@example.invalid`, password: 'SmokePass123!' }, 201);
  created.users.push(partner.user.user_id);
  const imageBytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL/nwAAAABJRU5ErkJggg==', 'base64');
  const avatarSaved = await requestImage('/profile/avatar', host.token, imageBytes, 200);
  assert.equal(avatarSaved.hasAvatar, true);
  const avatarResponse = await fetch(base + '/api/users/' + host.user.user_id + '/avatar');
  assert.equal(avatarResponse.status, 200);
  assert.equal(avatarResponse.headers.get('content-type'), 'image/png');
  assert(Buffer.from(await avatarResponse.arrayBuffer()).equals(imageBytes));
  const directSent = await request('POST', '/users/' + partner.user.user_id + '/messages', host.token, { body: 'Hello before our exchange' }, 201);
  const directReceived = await request('GET', '/users/' + host.user.user_id + '/messages', partner.token, null, 200);
  assert(directReceived.messages.some(message => message.message_id === directSent.message.message_id));
  const directInbox = await request('GET', '/messages', partner.token, null, 200);
  assert(directInbox.messages.some(message => message.message_id === directSent.message.message_id));
  const avatarRemoved = await request('DELETE', '/profile/avatar', host.token, null, 200);
  assert.equal(avatarRemoved.hasAvatar, false);
  await request('GET', '/users/' + host.user.user_id + '/avatar', null, null, 404);
  const stranger = await request('POST', '/auth/register', null, { name: 'Smoke Stranger', email: `smoke-stranger-${suffix}@example.invalid`, password: 'SmokePass123!' }, 201);
  created.users.push(stranger.user.user_id);
  const adminHash = await bcrypt.hash('SmokeAdmin123!', 12);
  const adminRecord = (await pool.query(
    `INSERT INTO skillswap_schema.app_users (full_name, email, password_hash, role)
     VALUES ($1, $2, $3, 'admin') RETURNING user_id`,
    ['Smoke Admin', `smoke-admin-${suffix}@example.invalid`, adminHash]
  )).rows[0];
  created.users.push(adminRecord.user_id);
  const administrator = await request('POST', '/auth/login', null, { email: `smoke-admin-${suffix}@example.invalid`, password: 'SmokeAdmin123!' }, 200);
  const own = await request('GET', '/auth/me', host.token, null, 200);
  assert.equal(own.user.user_id, host.user.user_id);
  const firstVersion = await request('GET', '/sync/version', host.token, null, 200);
  assert(Number.isInteger(firstVersion.version));
  const foundPeople = await request('GET', '/users?name=Smoke%20Partner', host.token, null, 200);
  assert(foundPeople.users.some(user => user.user_id === partner.user.user_id));
  assert(!foundPeople.users.some(user => user.user_id === host.user.user_id));
  await request('GET', '/admin/users', host.token, null, 403);
  const users = await request('GET', '/admin/users', administrator.token, null, 200);
  assert(users.users.some(user => user.user_id === host.user.user_id));
  await request('PUT', '/profile', host.token, { name: 'Smoke Host', course: 'Engineering', yearLevel: 2, bio: 'Test profile' }, 200);
  const profile = await request('GET', '/profile', host.token, null, 200);
  assert.equal(profile.profile.course, 'Engineering');
  const filteredPeople = await request('GET', '/users?name=Smoke%20Host&year=2&course=Engineering', partner.token, null, 200);
  assert(filteredPeople.users.some(user => user.user_id === host.user.user_id));
  assert.equal(filteredPeople.users.find(user => user.user_id === host.user.user_id).has_avatar, false);
  assert(filteredPeople.courses.includes('Engineering'));
  assert(filteredPeople.years.includes(2));
  const otherYear = await request('GET', '/users?name=Smoke%20Host&year=3', partner.token, null, 200);
  assert(!otherYear.users.some(user => user.user_id === host.user.user_id));
  await request('GET', '/users?year=99', partner.token, null, 400);
  const categories = await request('GET', '/categories', host.token, null, 200);
  assert(categories.categories.some(item => item.category_name === 'Engineering'));
  const skill = await request('POST', '/skills', partner.token, { title: 'Test robotics', description: 'Build a sensor', category: 'Engineering', type: 'offer' }, 201);
  created.skills.push(skill.skill.skill_id);
  const updatedSkill = await request('PUT', `/skills/${skill.skill.skill_id}`, partner.token, { title: 'Test robotics updated', description: 'Build a sensor', category: 'Engineering', type: 'offer' }, 200);
  assert.equal(updatedSkill.skill.title, 'Test robotics updated');
  const mine = await request('GET', '/skills?mine=1', partner.token, null, 200);
  assert(mine.skills.some(item => item.skill_id === skill.skill.skill_id));
  const browsed = await request('GET', '/skills?category=Engineering&type=offer&q=robotics', host.token, null, 200);
  assert(browsed.skills.some(item => item.skill_id === skill.skill.skill_id));
  await request('PATCH', `/skills/${skill.skill.skill_id}/moderation`, administrator.token, { status: 'hidden' }, 200);
  await request('GET', `/skills/${skill.skill.skill_id}`, host.token, null, 404);
  await request('PATCH', `/skills/${skill.skill.skill_id}/moderation`, administrator.token, { status: 'active' }, 200);
  const listing = await request('GET', `/skills/${skill.skill.skill_id}`, host.token, null, 200);
  assert.equal(listing.skill.title, 'Test robotics updated');
  const disposableSkill = await request('POST', '/skills', host.token, { title: 'Temporary listing', description: 'Delete me', category: 'Engineering', type: 'offer' }, 201);
  const deletedSkill = await request('DELETE', `/skills/${disposableSkill.skill.skill_id}`, host.token, null, 200);
  assert.equal(deletedSkill.status, 'deleted');
  const report = await request('POST', '/reports', host.token, { skillId: skill.skill.skill_id, reason: 'Smoke test report' }, 201);
  const reports = await request('GET', '/reports', administrator.token, null, 200);
  assert(reports.reports.some(item => item.report_id === report.report.report_id));
  await request('PATCH', `/reports/${report.report.report_id}/status`, administrator.token, { status: 'resolved' }, 200);
  const exchange = await request('POST', '/exchanges', host.token, { skillId: skill.skill.skill_id, message: 'Can we learn together?' }, 201);
  const exchanges = await request('GET', '/exchanges', host.token, null, 200);
  assert(exchanges.exchanges.some(item => item.request_id === exchange.exchange.request_id));
  const incoming = await request('GET', '/notifications', partner.token, null, 200);
  assert(incoming.notifications.some(item => item.reference_id === exchange.exchange.request_id && item.kind === 'exchange'));
  const unread = incoming.notifications.find(item => item.reference_id === exchange.exchange.request_id);
  await request('PATCH', `/notifications/${unread.notification_id}/read`, partner.token, {}, 200);
  await request('POST', '/notifications/read-all', partner.token, {}, 200);
  created.exchanges.push(exchange.exchange.request_id);
  await request('POST', `/exchanges/${exchange.exchange.request_id}/messages`, host.token, { body: 'Too early' }, 409);
  await request('PATCH', `/exchanges/${exchange.exchange.request_id}/status`, partner.token, { status: 'accepted' }, 200);
  const sentMessage = await request('POST', `/exchanges/${exchange.exchange.request_id}/messages`, host.token, { body: 'Hello partner' }, 201);
  const messages = await request('GET', `/exchanges/${exchange.exchange.request_id}/messages`, partner.token, null, 200);
  assert.equal(messages.messages.length, 1);
  const inbox = await request('GET', '/messages', partner.token, null, 200);
  assert(inbox.messages.some(item => item.body === 'Hello partner'));
  const secondVersion = await request('GET', '/sync/version', host.token, null, 200);
  assert(secondVersion.version > firstVersion.version);
  await request('GET', `/exchanges/${exchange.exchange.request_id}/messages`, stranger.token, null, 403);
  const start = new Date(Date.now() + 86400000).toISOString();
  const end = new Date(Date.now() + 90000000).toISOString();
  const session = await request('POST', `/exchanges/${exchange.exchange.request_id}/sessions`, host.token, { startAt: start, endAt: end, mode: 'online', location: 'Video call' }, 201);
  await request('POST', `/exchanges/${exchange.exchange.request_id}/sessions`, host.token, { startAt: start, endAt: end, mode: 'online' }, 409);
  await request('PATCH', `/sessions/${session.session.session_id}`, partner.token, { action: 'confirm' }, 200);
  const calendar = await request('GET', '/calendar', host.token, null, 200);
  assert(calendar.sessions.some(item => item.session_id === session.session.session_id));
  await request('PATCH', `/exchanges/${exchange.exchange.request_id}/status`, host.token, { status: 'completed' }, 200);
  await request('POST', `/exchanges/${exchange.exchange.request_id}/review`, host.token, { rating: 5, comment: 'Great!' }, 201);
  await request('POST', `/exchanges/${exchange.exchange.request_id}/review`, host.token, { rating: 4 }, 409);
  const reviews = await request('GET', `/users/${partner.user.user_id}/reviews`, host.token, null, 200);
  assert.equal(reviews.average, 5);
  const ratedPartner = await request('GET', '/users?name=Smoke%20Partner', host.token, null, 200);
  assert.equal(ratedPartner.users.find(user => user.user_id === partner.user.user_id).average_rating, 5);
  const group = await request('POST', '/groups', host.token, { title: 'Sensor circle', description: 'Build together', category: 'Engineering', capacity: 2 }, 201);
  created.groups.push(group.group.group_id);
  const groups = await request('GET', '/groups', host.token, null, 200);
  assert(groups.groups.some(item => item.group_id === group.group.group_id));
  const circle = await request('GET', `/groups/${group.group.group_id}`, host.token, null, 200);
  assert.equal(circle.group.title, 'Sensor circle');
  const renamedCircle = await request('PATCH', `/groups/${group.group.group_id}`, host.token, { title: 'Sensor circle updated' }, 200);
  assert.equal(renamedCircle.group.title, 'Sensor circle updated');
  await request('POST', `/groups/${group.group.group_id}/join`, partner.token, {}, 201);
  await request('POST', `/groups/${group.group.group_id}/join`, stranger.token, {}, 409);
  await request('POST', `/groups/${group.group.group_id}/leave`, partner.token, {}, 200);
  await request('POST', `/groups/${group.group.group_id}/join`, partner.token, {}, 201);
  await request('DELETE', `/groups/${group.group.group_id}/members/${partner.user.user_id}`, host.token, null, 200);
  await request('POST', `/groups/${group.group.group_id}/join`, partner.token, {}, 201);
  await request('POST', `/groups/${group.group.group_id}/messages`, partner.token, { body: 'Hi circle' }, 201);
  const groupMessages = await request('GET', `/groups/${group.group.group_id}/messages`, host.token, null, 200);
  assert.equal(groupMessages.messages.length, 1);
  await request('POST', `/groups/${group.group.group_id}/sessions`, host.token, { startAt: start, endAt: end, mode: 'in_person', location: 'Lab' }, 201);
  const closedCircle = await request('PATCH', `/groups/${group.group.group_id}`, host.token, { status: 'closed' }, 200);
  assert.equal(closedCircle.group.status, 'closed');
  const archivedCircle = await request('PATCH', `/groups/${group.group.group_id}`, administrator.token, { status: 'archived' }, 200);
  assert.equal(archivedCircle.group.status, 'archived');
  const stats = await request('GET', '/stats', administrator.token, null, 200);
  assert(Number(stats.stats.users) >= 4);
  const changedUser = await request('PATCH', `/admin/users/${stranger.user.user_id}`, administrator.token, { role: 'moderator' }, 200);
  assert.equal(changedUser.user.role, 'moderator');
  if (process.env.API_SAMPLE_JSON === '1') {
    console.log('API JSON samples from temporary test accounts:');
    console.log(JSON.stringify([
      { method: 'GET', path: '/api/health', response: health },
      { method: 'GET', path: '/api/auth/me', expectedStatus: 401, response: missingToken },
      { method: 'POST', path: '/api/skills', request: { title: 'Test robotics', description: 'Build a sensor', category: 'Engineering', type: 'offer' }, response: skill },
      { method: 'POST', path: '/api/exchanges', request: { skillId: skill.skill.skill_id, message: 'Can we learn together?' }, response: exchange },
      { method: 'POST', path: `/api/exchanges/${exchange.exchange.request_id}/messages`, request: { body: 'Hello partner' }, response: sentMessage },
      { method: 'GET', path: `/api/exchanges/${exchange.exchange.request_id}/messages`, response: messages },
      { method: 'GET', path: '/api/notifications', response: { notifications: incoming.notifications.filter(item => item.reference_id === exchange.exchange.request_id) } },
    ], null, 2));
  }
  console.log('API smoke flow passed');
}

main().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  try { await cleanup(); } catch (error) { console.error('Smoke cleanup failed:', error); process.exitCode = 1; }
  await pool.end();
});
