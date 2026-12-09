import { state, skillById, groupById } from '../state.js';
import { icon, safe, avatar, initialsOf, categoryIcon, dateLabel, pageHeader } from '../ui.js';
import { messageBubble } from './messages.js';

function visibleSessions() {
  if (state.role !== 'student') return state.sessions;
  return state.sessions.filter(session => (session.exchangeId && state.exchanges.some(exchange => exchange.id === session.exchangeId)) || (session.groupId && groupById(session.groupId)?.memberIds.includes(state.userId)));
}

function sessionTitle(session) {
  return session.groupId ? session.groupTitle || groupById(session.groupId)?.title || 'Study circle' : session.skillTitle || skillById(state.exchanges.find(exchange => exchange.id === session.exchangeId)?.skillId)?.title || 'Skill exchange';
}

function sessionCard(session) {
  const group = session.groupId ? groupById(session.groupId) : null;
  const exchange = session.exchangeId ? state.exchanges.find(item => item.id === session.exchangeId) : null;
  const mine = session.proposedById === state.userId;
  const ended = new Date(session.endAt) <= new Date();
  const canConfirm = state.role === 'student' && session.status === 'proposed' && !ended && (group ? group.status === 'open' && group.hostId === state.userId : exchange?.status === 'accepted' && !mine);
  const canManage = state.role === 'student' && (group ? group.status === 'open' && group.hostId === state.userId : exchange?.status === 'accepted');
  const displayStatus = session.status === 'proposed' ? ended ? 'Proposal time passed' : 'Awaiting confirmation' : session.status === 'confirmed' && ended ? 'Ended, awaiting completion' : safe(session.status);
  const statusClass = ended && ['proposed', 'confirmed'].includes(session.status) ? 'pending' : session.status === 'confirmed' ? 'accepted' : session.status === 'proposed' ? 'pending' : session.status;
  const actions = session.status === 'proposed' ? canConfirm ? `<button class="button button-orange" data-action="session-status" data-id="${session.id}" data-status="confirmed">Confirm</button>${!mine ? `<button class="button button-outline" data-action="open-session" data-session-id="${session.id}">Suggest another time</button>` : ''}<button class="text-link subtle" data-action="session-status" data-id="${session.id}" data-status="cancelled">${mine ? 'Cancel' : 'Decline'}</button>` : mine ? `<button class="button button-outline" data-action="session-status" data-id="${session.id}" data-status="cancelled">Cancel proposal</button>` : '' : session.status === 'confirmed' && canManage ? `${new Date(session.endAt) <= new Date() ? `<button class="button button-orange" data-action="session-status" data-id="${session.id}" data-status="completed">Mark completed</button>` : ''}<button class="button button-outline" data-action="session-status" data-id="${session.id}" data-status="cancelled">Cancel</button>` : '';
  return `<article class="session-card"><div class="session-date"><strong>${new Date(session.startAt).toLocaleDateString('en-US', { day: 'numeric' })}</strong><span>${new Date(session.startAt).toLocaleDateString('en-US', { month: 'short' })}</span></div><div class="session-details"><div class="session-top"><span class="type-badge ${group ? 'request' : 'offer'}">${group ? 'Study circle' : '1:1 exchange'}</span><span class="status ${statusClass}">${displayStatus}</span></div><h3>${safe(sessionTitle(session))}</h3><p>${icon('clock')} ${dateLabel(session.startAt)} – ${new Date(session.endAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })} <span>·</span> ${icon('pin')} ${safe(session.mode === 'online' ? 'Online' : session.location || 'In person')}</p><small>${session.status === 'proposed' ? `Proposed by ${safe(session.proposedBy)}` : safe(session.location || '')}</small></div>${actions ? `<div class="session-actions">${actions}</div>` : ''}</article>`;
}

function calendarPage() {
  const sessions = visibleSessions();
  const now = new Date();
  const upcoming = sessions.filter(session => ['proposed', 'confirmed'].includes(session.status) && new Date(session.endAt) > now).sort((a, b) => new Date(a.startAt) - new Date(b.startAt));
  const history = sessions.filter(session => ['completed', 'cancelled'].includes(session.status) || new Date(session.endAt) <= now).sort((a, b) => new Date(b.startAt) - new Date(a.startAt));
  const staffView = state.role !== 'student';
  return `${pageHeader(staffView ? 'CAMPUS SCHEDULE' : 'MAKE TIME TO LEARN', staffView ? 'Community <em>calendar.</em>' : 'Your <em>calendar.</em>', staffView ? 'View exchange and study circle sessions across the community.' : 'Plan a one-to-one exchange or meet with your study circle.', !staffView ? `<button class="button button-dark header-action" data-action="navigate" data-page="exchanges">Plan from an exchange ${icon('arrow-up-right')}</button>` : '')}
    <div class="calendar-intro"><div>${icon('calendar')}<span><strong>${staffView ? 'A view of community learning sessions.' : 'Good learning starts with a time to meet.'}</strong><small>${staffView ? 'Students schedule and confirm their own sessions.' : 'Propose a slot, then wait for your partner or circle host to confirm it.'}</small></span></div><strong>${upcoming.filter(session => session.status === 'confirmed').length} confirmed</strong></div>
    <div class="list-heading"><h2>Upcoming sessions</h2><span>${upcoming.length} scheduled or proposed</span></div><div class="session-list">${upcoming.length ? upcoming.map(sessionCard).join('') : `<div class="empty-state">${icon('calendar')}<h3>No upcoming sessions</h3><p>New sessions will appear here when students plan them.</p></div>`}</div>
    <div class="list-heading section-block"><h2>Past sessions</h2></div><div class="session-list">${history.length ? history.map(sessionCard).join('') : '<div class="empty-state"><h3>No past sessions yet</h3></div>'}</div>`;
}

function groupCard(group) {
  const joined = group.memberIds.includes(state.userId);
  const full = group.members.length >= group.capacity;
  return `<article class="circle-card"><div class="circle-card-top"><span class="circle-icon tone-${safe(group.category === 'Design' ? 'lavender' : group.category === 'Mathematics' ? 'yellow' : 'peach')}">${icon(categoryIcon(group.category))}</span><span class="status ${group.status === 'open' && !full ? 'accepted' : 'cancelled'}">${safe(group.status === 'open' && full ? 'full' : group.status)}</span></div><span class="browse-category">${safe(group.category)}</span><h3>${safe(group.title)}</h3><p>${safe(group.description)}</p><div class="circle-meta">${icon('users-three')} ${group.members.length}/${group.capacity} members <span>·</span> Hosted by ${safe(group.host)}</div><div class="circle-card-footer"><span>${joined ? 'You are a member' : full ? 'Circle is full' : 'A seat is open'}</span><button class="round-link" data-action="open-group" data-id="${group.id}" aria-label="View ${safe(group.title)}">${icon('arrow-up-right')}</button></div></article>`;
}

function notificationsPage() {
  const unread = state.notifications.filter(item => !item.readAt).length;
  return `${pageHeader('YOUR ACTIVITY', 'Notifications<em>.</em>', 'New requests, messages, circle activity, and session updates.', unread ? `<button class="button button-outline" data-action="read-all-notifications">Mark all read</button>` : '')}
    <div class="notification-list">${state.notifications.length ? state.notifications.map(item => `<button class="notification-item ${item.readAt ? '' : 'unread'}" data-action="open-notification" data-id="${item.id}"><span class="notification-icon">${icon(item.kind === 'message' ? 'chat' : item.kind === 'session' ? 'calendar' : item.kind === 'circle' ? 'users-three' : item.kind === 'review' ? 'star' : 'arrows-left-right')}</span><span><strong>${safe(item.body)}</strong><small>${dateLabel(item.createdAt)}</small></span>${!item.readAt ? '<span class="notification-unread"></span>' : ''}</button>`).join('') : '<div class="empty-state"><h3>All caught up</h3><p>Your activity will appear here.</p></div>'}</div>`;
}

function groupDetailPage(group) {
  const joined = group.memberIds.includes(state.userId);
  const host = group.hostId === state.userId;
  const writable = state.role === 'student' && joined && group.status === 'open';
  const messages = state.messages.filter(message => message.groupId === group.id);
  const sessions = state.sessions.filter(session => session.groupId === group.id).sort((a, b) => new Date(a.startAt) - new Date(b.startAt));
  const actions = state.role === 'student' ? host && group.status === 'open' ? `<button class="button button-outline" data-action="close-group" data-id="${group.id}">Close circle</button>` : joined && group.status === 'open' ? `<button class="button button-outline" data-action="leave-group" data-id="${group.id}">Leave circle</button>` : !joined && group.status === 'open' && group.members.length < group.capacity ? `<button class="button button-orange" data-action="join-group" data-id="${group.id}">Join circle ${icon('arrow-up-right')}</button>` : '' : `<button class="button button-outline" data-action="toggle-group" data-id="${group.id}">${group.status === 'archived' ? 'Restore circle' : 'Hide circle'}</button>`;
  return `<button class="text-link circle-back" data-action="back-groups">${icon('arrow-right')} All circles</button>${pageHeader('STUDY TOGETHER', `${safe(group.title)}<em>.</em>`, safe(group.description), actions)}
    <div class="circle-detail-hero"><span class="circle-icon">${icon(categoryIcon(group.category))}</span><div><span class="type-badge request">${safe(group.category)}</span><p>Hosted by <strong>${safe(group.host)}</strong> · ${group.members.length} of ${group.capacity} seats filled</p></div><span class="status ${group.status === 'open' ? 'accepted' : 'cancelled'}">${safe(group.status)}</span></div>
    <div class="circle-layout"><div class="circle-main"><div class="panel"><div class="panel-title"><div><p class="eyebrow">THE CONVERSATION</p><h2>Circle chat</h2></div>${icon('chat')}</div>${joined && state.role === 'student' ? `<div class="message-list">${messages.length ? messages.map(messageBubble).join('') : '<div class="empty-state">Start the conversation.</div>'}</div>${writable ? `<form id="group-message-form" class="chat-form"><input type="hidden" name="groupId" value="${group.id}"><input name="body" maxlength="500" required placeholder="Share an idea with the circle" aria-label="Message the circle"><button class="button button-orange" type="submit" aria-label="Send message">${icon('send')}</button></form>` : '<p class="feature-note">This circle is read-only.</p>'}` : '<p class="feature-note">Join this circle to read and send messages.</p>'}</div>
      <section class="section-block"><div class="section-heading"><div><p class="eyebrow">MEET UP</p><h2>Circle sessions</h2></div>${writable ? `<button class="text-link" data-action="open-session" data-id="${group.id}" data-scope="group">Propose a time ${icon('plus')}</button>` : ''}</div><div class="session-list">${sessions.length ? sessions.map(sessionCard).join('') : '<div class="empty-state">No sessions planned yet.</div>'}</div></section></div>
      <aside class="panel circle-members"><div class="panel-title"><div><p class="eyebrow">THE PEOPLE</p><h2>Members</h2></div>${icon('users-three')}</div>${group.memberRecords.map(member => `<div class="circle-member">${avatar(initialsOf(member.full_name), member.user_id === state.userId ? 'orange' : 'mint')}<span><strong>${safe(member.full_name)}</strong><small>${member.user_id === group.hostId ? 'Host' : 'Member'}</small></span>${host && member.user_id !== state.userId && group.status === 'open' ? `<button class="text-link subtle" data-action="remove-member" data-id="${group.id}" data-user-id="${member.user_id}">Remove</button>` : ''}</div>`).join('')}</aside></div>`;
}

function groupsPage() {
  const selected = groupById(state.selectedGroupId);
  if (selected) return groupDetailPage(selected);
  const groups = state.role === 'student' ? state.groups.filter(group => group.status !== 'archived') : state.groups;
  const mine = groups.filter(group => group.memberIds.includes(state.userId));
  const discover = groups.filter(group => !group.memberIds.includes(state.userId));
  return `${pageHeader('BETTER TOGETHER', 'Study <em>circles.</em>', 'Learn with a small group around a skill or topic you care about.', state.role === 'student' ? `<button class="button button-dark header-action" data-action="open-group-create">${icon('plus')} Start a circle</button>` : '')}
    ${state.role === 'student' ? `<div class="list-heading"><h2>Your circles</h2><span>${mine.length} joined</span></div><div class="circle-grid">${mine.length ? mine.map(groupCard).join('') : '<div class="empty-state">You have not joined a circle yet.</div>'}</div><div class="list-heading section-block"><h2>Discover circles</h2><span>${discover.length} to explore</span></div><div class="circle-grid">${discover.length ? discover.map(groupCard).join('') : '<div class="empty-state">No other circles right now.</div>'}</div>` : `<div class="list-heading"><h2>All circles</h2><span>${groups.length} total</span></div><div class="circle-grid">${groups.map(groupCard).join('')}</div>`}`;
}

export { calendarPage, notificationsPage, groupsPage, sessionTitle };
