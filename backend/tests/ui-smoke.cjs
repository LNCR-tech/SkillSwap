const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const { pool } = require('../src/models/db.cjs');

const origin = 'http://127.0.0.1:5173';
const email = `ui-smoke-${crypto.randomUUID().slice(0, 8)}@example.invalid`;
const partnerEmail = `ui-smoke-partner-${crypto.randomUUID().slice(0, 8)}@example.invalid`;
const title = `UI smoke skill ${crypto.randomUUID().slice(0, 8)}`;
const bundle = fs.readdirSync(path.join(__dirname, '..', '..', 'frontend', 'dist', 'assets')).find(name => /^index-.*\.js$/.test(name));
const script = fs.readFileSync(path.join(__dirname, '..', '..', 'frontend', 'dist', 'assets', bundle), 'utf8');
let userId;

async function request(method, endpoint, token, body) {
  const response = await fetch(`http://127.0.0.1:3000/api${endpoint}`, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await response.json();
  assert(response.ok, `${method} ${endpoint}: ${JSON.stringify(result)}`);
  return result;
}

function page(token) {
  const dom = new JSDOM('<!doctype html><html><body><div id="app"></div></body></html>', { url: origin, runScripts: 'outside-only', pretendToBeVisual: true });
  dom.window.matchMedia = () => ({ matches: true });
  dom.window.scrollTo = () => {};
  dom.window.fetch = (url, options) => fetch(new URL(url, origin), options);
  if (token) dom.window.sessionStorage.setItem('skillswap-token', token);
  dom.window.eval(script);
  return dom;
}

async function until(check, label) {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    if (check()) return;
    await new Promise(resolve => setTimeout(resolve, 25));
  }
  throw new Error(`${label} did not appear`);
}

async function main() {
  const first = page();
  const doc = first.window.document;
  assert(doc.querySelector('#auth-form'));
  doc.querySelector('[data-action="auth-register"]').click();
  doc.querySelector('[name="name"]').value = 'UI Smoke Student';
  doc.querySelector('[name="email"]').value = email;
  doc.querySelector('[name="password"]').value = 'SmokePass123!';
  doc.querySelector('#auth-form').dispatchEvent(new first.window.Event('submit', { bubbles: true, cancelable: true }));
  await until(() => doc.querySelector('.app-shell'), 'dashboard');
  const token = first.window.sessionStorage.getItem('skillswap-token');
  assert(token);
  doc.querySelector('[data-action="open-skill"]').click();
  assert(doc.querySelector('#skill-form'));
  doc.querySelector('#skill-form [name="title"]').value = title;
  doc.querySelector('#skill-form [name="description"]').value = 'A persisted listing';
  doc.querySelector('#skill-form').dispatchEvent(new first.window.Event('submit', { bubbles: true, cancelable: true }));
  await until(() => !doc.querySelector('#skill-form'), 'saved listing');
  doc.querySelector('[data-page="skills"]').click();
  assert(doc.body.textContent.includes(title));
  first.window.close();

  const partner = await request('POST', '/auth/register', null, { name: 'UI Smoke Partner', email: partnerEmail, password: 'SmokePass123!' });
  await request('PUT', '/profile', token, { name: 'UI Smoke Student', course: 'Engineering', yearLevel: 2, bio: '' });
  await request('PUT', '/profile', partner.token, { name: 'UI Smoke Partner', course: 'Computer Science', yearLevel: 3, bio: '' });
  const ownSkills = await request('GET', '/skills?mine=1', token);
  const skillId = ownSkills.skills.find(skill => skill.title === title).skill_id;
  const exchange = await request('POST', '/exchanges', partner.token, { skillId, message: 'Please teach me' });

  const second = page(token);
  await until(() => second.window.document.querySelector('.app-shell'), 'restored session');
  second.window.document.querySelector('[data-page="skills"]').click();
  assert(second.window.document.body.textContent.includes(title), 'listing did not survive reload');
  second.window.document.querySelector('[data-page="exchanges"]').click();
  const accept = second.window.document.querySelector(`[data-action="exchange-status"][data-id="${exchange.exchange.request_id}"][data-status="accepted"]`);
  assert(accept, 'incoming exchange missing');
  accept.click();
  await until(() => second.window.document.querySelector(`[data-action="open-chat"][data-id="${exchange.exchange.request_id}"]`), 'accepted exchange');
  second.window.document.querySelector(`[data-action="open-chat"][data-id="${exchange.exchange.request_id}"]`).click();
  const chat = second.window.document.querySelector('#exchange-message-form');
  assert(chat);
  chat.querySelector('[name="body"]').value = 'Let us meet at the library';
  chat.dispatchEvent(new second.window.Event('submit', { bubbles: true, cancelable: true }));
  await until(() => !second.window.document.querySelector('#exchange-message-form'), 'saved chat message');
  second.window.document.querySelector('[data-page="messages"]').click();
  assert.equal(second.window.document.querySelectorAll('.bottom-nav .mobile-link').length, 5, 'mobile navigation should have five tabs');
  assert.equal(second.window.document.querySelectorAll('.topbar-actions > button').length, 3, 'top bar should contain only search, notifications, and profile');
  assert(!second.window.document.querySelector('.topbar [data-action="logout"]'), 'top bar logout should be absent');
  assert(!second.window.document.querySelector('.side-nav [data-page="profile"]'), 'Profile should not repeat in the sidebar');
  assert(!second.window.document.querySelector('.side-nav [data-page="settings"]'), 'Settings should not repeat in the sidebar');
  assert(second.window.document.querySelector('.sidebar-bottom [data-page="settings"]'), 'Settings should remain reachable');
  assert(second.window.document.querySelector('.inbox-contact')?.textContent.includes('UI Smoke Partner'));
  assert(!second.window.document.querySelector('.inbox-layout.thread-open'), 'mobile chats should open on the list');
  second.window.document.querySelector('.inbox-contact').click();
  assert(second.window.document.querySelector('.inbox-layout.thread-open'), 'chat did not open');
  assert(second.window.document.querySelector('.thread-day'), 'chat day divider missing');
  assert(second.window.document.querySelector('.thread-group.mine .thread-bubble'), 'outgoing chat bubble missing');
  assert(second.window.document.querySelector('#conversation-message-form textarea[name="body"]'), 'multiline composer missing');
  second.window.document.querySelector('[data-action="back-to-chats"]').click();
  assert(!second.window.document.querySelector('.inbox-layout.thread-open'), 'back did not show the list');
  const chatSearch = second.window.document.querySelector('#message-search');
  chatSearch.value = 'Nobody';
  chatSearch.dispatchEvent(new second.window.Event('input', { bubbles: true }));
  assert(!second.window.document.querySelector('.inbox-contact'), 'chat search did not filter');
  chatSearch.value = '';
  chatSearch.dispatchEvent(new second.window.Event('input', { bubbles: true }));
  second.window.document.querySelector('[data-action="toggle-favorite-chat"]').click();
  second.window.document.querySelector('[data-action="message-filter"][data-filter="favorites"]').click();
  assert(second.window.document.querySelector('.inbox-contact')?.textContent.includes('UI Smoke Partner'), 'favorite filter did not show saved chat');
  second.window.document.querySelector('[data-action="message-filter"][data-filter="all"]').click();
  assert(second.window.document.querySelector('#conversation-messages')?.textContent.includes('Let us meet at the library'));
  const draft = second.window.document.querySelector('#conversation-message-form [name="body"]');
  draft.focus(); draft.value = 'A message still being drafted';
  draft.dispatchEvent(new second.window.Event('input', { bubbles: true }));
  await request('POST', `/exchanges/${exchange.exchange.request_id}/messages`, partner.token, { body: 'Live inbox reply' });
  await until(() => second.window.document.querySelector('#conversation-messages')?.textContent.includes('Live inbox reply'), 'live inbox reply');
  assert.equal(second.window.document.querySelector('#conversation-message-form [name="body"]').value, 'A message still being drafted');
  draft.blur();
  await until(() => second.window.document.querySelector('#conversation-message-form [name="body"]')?.value === 'A message still being drafted', 'retained chat draft');
  const composer = second.window.document.querySelector('#conversation-message-form textarea[name="body"]');
  const newline = new second.window.KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, bubbles: true, cancelable: true });
  composer.dispatchEvent(newline);
  assert(!newline.defaultPrevented, 'Shift+Enter should allow a newline');
  composer.value = 'First grouped reply';
  composer.dispatchEvent(new second.window.Event('input', { bubbles: true }));
  const sendWithEnter = new second.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
  composer.dispatchEvent(sendWithEnter);
  assert(sendWithEnter.defaultPrevented, 'Enter should submit the composer');
  await until(() => second.window.document.querySelector('#conversation-messages')?.textContent.includes('First grouped reply'), 'Enter to send');
  const nextComposer = second.window.document.querySelector('#conversation-message-form textarea[name="body"]');
  assert.equal(nextComposer.value, '', 'sent draft should clear');
  nextComposer.value = 'Second grouped reply';
  nextComposer.dispatchEvent(new second.window.Event('input', { bubbles: true }));
  nextComposer.form.dispatchEvent(new second.window.Event('submit', { bubbles: true, cancelable: true }));
  await until(() => second.window.document.querySelector('#conversation-messages')?.textContent.includes('Second grouped reply'), 'second grouped reply');
  assert([...second.window.document.querySelectorAll('.thread-group.mine')].some(group => group.querySelectorAll('.thread-bubble').length === 2), 'consecutive replies should share a group');
  second.window.document.querySelector('[data-action="toggle-mobile-menu"]').click();
  assert(second.window.document.querySelector('.mobile-more-menu [data-page="people"]'), 'People missing from More menu');
  second.window.document.querySelector('.mobile-more-menu [data-page="people"]').click();
  const peopleSearch = second.window.document.querySelector('#people-search');
  peopleSearch.value = 'UI Smoke Partner';
  peopleSearch.dispatchEvent(new second.window.Event('input', { bubbles: true }));
  await until(() => second.window.document.querySelector('#people-results')?.textContent.includes('UI Smoke Partner'), 'name search');
  const pickFilter = (kind, value) => {
    const wrap = second.window.document.querySelector(`.cselect[data-kind="${kind}"]`);
    wrap.querySelector('.cselect-trigger').click();
    const menu = second.window.document.querySelector('.cselect-menu.open');
    assert.equal(menu?.parentElement, second.window.document.body, 'dropdown should be positioned outside animated content');
    const option = [...menu.querySelectorAll('.cselect-option')].find(item => item.dataset.value === value);
    assert(option, `Missing ${kind} option ${value}`);
    option.click();
    assert.equal(menu.parentElement, wrap, 'dropdown should return to its field after selection');
  };
  pickFilter('people-year', '3');
  await until(() => second.window.document.querySelector('#people-results')?.textContent.includes('UI Smoke Partner'), 'year filter');
  pickFilter('people-course', 'Computer Science');
  await until(() => second.window.document.querySelector('#people-results')?.textContent.includes('UI Smoke Partner'), 'course filter');
  assert(second.window.document.querySelector('[data-action="message-person"]'), 'People message button missing');
  assert(second.window.document.querySelector('.person-rating'), 'People rating missing');
  pickFilter('people-year', '2');
  await until(() => !second.window.document.querySelector('#people-results')?.textContent.includes('UI Smoke Partner'), 'combined filters');
  pickFilter('people-year', '3');
  await until(() => second.window.document.querySelector('[data-action="message-person"]'), 'message target');
  second.window.document.querySelector('[data-action="message-person"]').click();
  assert(second.window.document.querySelector('#conversation-message-form'), 'People message button did not open chat');
  assert(second.window.document.querySelector('.inbox-thread-head')?.textContent.includes('UI Smoke Partner'));
  second.window.document.querySelector('[data-page="settings"]').click();
  assert(second.window.document.querySelector('.sidebar-bottom [data-action="logout"]'), 'sidebar logout missing');
  assert(second.window.document.querySelector('.sidebar-bottom [data-action="logout"]').textContent.includes('Sign out'), 'sidebar sign out label missing');
  second.window.document.querySelector('[data-action="font-size"][data-value="large"]').click();
  assert.equal(second.window.document.documentElement.dataset.fontSize, 'large');
  second.window.document.querySelector('[data-page="notifications"]').click();
  assert(second.window.document.querySelector('.topbar .notification-trigger'), 'notification button missing from top bar');
  assert(second.window.document.querySelector('.notification-item'), 'exchange notification missing');
  second.window.document.querySelector('[data-action="read-all-notifications"]')?.click();
  await until(() => !second.window.document.querySelector('[data-action="read-all-notifications"]'), 'read notifications');
  second.window.document.querySelector('[data-page="groups"]').click();
  second.window.document.querySelector('[data-action="open-group-create"]').click();
  const groupForm = second.window.document.querySelector('#group-form');
  groupForm.querySelector('[name="title"]').value = 'UI Smoke Circle';
  groupForm.querySelector('[name="description"]').value = 'Learn as a group';
  groupForm.dispatchEvent(new second.window.Event('submit', { bubbles: true, cancelable: true }));
  await until(() => second.window.document.body.textContent.includes('UI Smoke Circle') && !second.window.document.querySelector('#group-form'), 'saved circle');
  const groups = await request('GET', '/groups', token);
  const groupId = groups.groups.find(group => group.title === 'UI Smoke Circle').group_id;
  await request('POST', `/groups/${groupId}/join`, partner.token, {});
  await request('POST', `/groups/${groupId}/messages`, partner.token, { body: 'Hello circle' });
  second.window.close();
  const third = page(token);
  await until(() => third.window.document.querySelector('.app-shell'), 'third session');
  third.window.document.querySelector('[data-page="groups"]').click();
  third.window.document.querySelector(`[data-action="open-group"][data-id="${groupId}"]`).click();
  assert(third.window.document.body.textContent.includes('UI Smoke Partner'));
  assert(third.window.document.body.textContent.includes('Hello circle'));
  await request('POST', `/groups/${groupId}/messages`, partner.token, { body: 'Live update from partner' });
  await until(() => third.window.document.querySelector('.message-list')?.textContent.includes('Live update from partner'), 'automatic refresh');
  third.window.close();
  console.log('UI registration, people, inbox, notifications, and live refresh passed');
}

main().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  try {
    const users = (await pool.query('SELECT user_id FROM skillswap_schema.app_users WHERE email = ANY($1::text[])', [[email, partnerEmail]])).rows;
    const ids = users.map(user => user.user_id);
    if (ids.length) {
      await pool.query('DELETE FROM skillswap_schema.notifications WHERE user_id = ANY($1::int[]) OR actor_id = ANY($1::int[])', [ids]);
      await pool.query('DELETE FROM skillswap_schema.messages WHERE sender_id = ANY($1::int[])', [ids]);
      await pool.query('DELETE FROM skillswap_schema.exchange_reviews WHERE reviewer_id = ANY($1::int[])', [ids]);
      await pool.query('DELETE FROM skillswap_schema.sessions WHERE proposed_by = ANY($1::int[])', [ids]);
      await pool.query('DELETE FROM skillswap_schema.group_members WHERE user_id = ANY($1::int[])', [ids]);
      await pool.query('DELETE FROM skillswap_schema.study_groups WHERE host_id = ANY($1::int[])', [ids]);
      await pool.query('DELETE FROM skillswap_schema.reports WHERE reporter_id = ANY($1::int[])', [ids]);
      await pool.query('DELETE FROM skillswap_schema.exchange_requests WHERE sender_id = ANY($1::int[]) OR receiver_id = ANY($1::int[])', [ids]);
      await pool.query('DELETE FROM skillswap_schema.skill_posts WHERE user_id = ANY($1::int[])', [ids]);
      await pool.query('DELETE FROM skillswap_schema.student_profiles WHERE user_id = ANY($1::int[])', [ids]);
      await pool.query('DELETE FROM skillswap_schema.app_users WHERE user_id = ANY($1::int[])', [ids]);
    }
  } catch (error) { console.error('UI smoke cleanup failed:', error); process.exitCode = 1; }
  await pool.end();
});
