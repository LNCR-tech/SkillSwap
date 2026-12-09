import { api, clearToken, setToken, uploadAvatar } from './api.js';
import { state, peoplePath, skillById, groupById, sessionById } from './state.js';
import { icon, safe, openSelect, closeSelects } from './ui.js';
import { skillResults, filteredSkills } from './views/catalog.js';
import { peopleResults } from './views/people.js';
import { filteredConversations, messageContacts, scrollThreadToLatest } from './views/messages.js';
import { updateSetting } from './preferences.js';

export function bindEvents({ render, notify, save, loadState }) {
document.addEventListener('click', async event => {
  if (!event.target.closest('.cselect, .cselect-menu')) closeSelects();
  const button = event.target.closest('[data-action]');
  if (!button) return;
  if (button.classList.contains('modal-backdrop') && event.target !== button) return;
  const { action, id, page, status, filter, type, category, scope, sessionId, userId, name } = button.dataset;
  switch (action) {
    case 'cselect-toggle': {
      const wrap = button.closest('.cselect');
      const wasOpen = wrap.classList.contains('open');
      closeSelects();
      if (!wasOpen) openSelect(wrap);
      break;
    }
    case 'cselect-pick': {
      const menu = button.closest('.cselect-menu');
      const wrap = menu?._ownerSelect || button.closest('.cselect');
      const value = button.dataset.value;
      const hidden = wrap.querySelector('input[type="hidden"]');
      if (hidden) hidden.value = value;
      wrap.querySelector('.cselect-value').textContent = button.dataset.label;
      menu.querySelectorAll('.cselect-option').forEach(opt => {
        const sel = opt === button;
        opt.classList.toggle('selected', sel);
        opt.setAttribute('aria-selected', String(sel));
        opt.innerHTML = `<span>${safe(opt.dataset.label)}</span>${sel ? icon('check') : ''}`;
      });
      closeSelects();
      if (wrap.dataset.kind === 'user-role') await save(`/admin/users/${wrap.dataset.userId}`, 'PATCH', { role: value }, 'Role updated');
      if (wrap.dataset.kind === 'people-year') { state.peopleYear = value; await refreshPeople(); }
      if (wrap.dataset.kind === 'people-course') { state.peopleCourse = value; await refreshPeople(); }
      break;
    }
    case 'navigate': state.page = page; if (page === 'messages') state.messageThreadOpen = false; state.selectedGroupId = null; state.modal = null; state.mobileMenuOpen = false; render(); window.scrollTo(0, 0); break;
    case 'toggle-mobile-menu': state.mobileMenuOpen = !state.mobileMenuOpen; render(); break;
    case 'close-mobile-menu': state.mobileMenuOpen = false; render(); break;
    case 'person-skills': state.query = name; state.page = 'discover'; render(); window.scrollTo(0, 0); break;
    case 'message-person': {
      const person = state.people.find(item => item.id === Number(id));
      if (!person) break;
      state.pendingContact = { id: person.id, name: person.name, hasAvatar: person.hasAvatar };
      state.selectedConversationId = person.id;
      state.messageThreadOpen = true;
      state.page = 'messages';
      render(); scrollThreadToLatest(); window.scrollTo(0, 0); break;
    }
    case 'select-conversation': state.selectedConversationId = Number(id); state.messageThreadOpen = true; render(); scrollThreadToLatest(); break;
    case 'back-to-chats': state.messageThreadOpen = false; render(); break;
    case 'jump-to-latest': scrollThreadToLatest(); break;
    case 'message-filter': state.messageFilter = filter; render(); break;
    case 'toggle-favorite-chat': {
      const targetId = Number(id);
      state.favoriteConversationIds = state.favoriteConversationIds.includes(targetId)
        ? state.favoriteConversationIds.filter(value => value !== targetId)
        : [...state.favoriteConversationIds, targetId];
      try { localStorage.setItem(`skillswap-chat-favorites-${state.userId}`, JSON.stringify(state.favoriteConversationIds)); } catch {}
      render(); break;
    }
    case 'font-size': updateSetting('fontSize', button.dataset.value); render(); break;
    case 'toggle-setting': updateSetting(button.dataset.setting, !state.settings[button.dataset.setting]); render(); break;
    case 'remove-avatar': await save('/profile/avatar', 'DELETE', undefined, 'Profile photo removed'); break;
    case 'read-all-notifications': await save('/notifications/read-all', 'POST', {}, 'Notifications marked read'); break;
    case 'open-notification': {
      const item = state.notifications.find(notification => notification.id === Number(id));
      if (!item) break;
      if (!item.readAt) await api(`/notifications/${id}/read`, { method: 'PATCH' });
      if (item.referenceType === 'exchange') {
        const exchange = state.exchanges.find(value => value.id === item.referenceId);
        if (item.kind === 'message' && exchange && ['accepted', 'completed', 'cancelled'].includes(exchange.status)) {
          state.selectedConversationId = exchange.partnerId;
          state.messageThreadOpen = true;
          state.page = 'messages';
        } else state.page = 'exchanges';
      } else if (item.referenceType === 'group') {
        state.page = 'groups'; state.selectedGroupId = item.referenceId;
      } else if (item.referenceType === 'session') state.page = 'calendar';
      else if (item.referenceType === 'user') { state.selectedConversationId = item.referenceId; state.messageThreadOpen = true; state.page = 'messages'; }
      await loadState(); render(); if (state.page === 'messages') scrollThreadToLatest(); break;
    }
    case 'search': state.page = 'discover'; render(); document.querySelector('#skill-search')?.focus(); break;
    case 'open-skill': state.modal = { kind: 'skill' }; render(); break;
    case 'open-edit': state.modal = { kind: 'skill', id: Number(id) }; render(); break;
    case 'open-request': state.modal = { kind: 'request', id: Number(id) }; render(); break;
    case 'open-report': state.modal = { kind: 'report', id: Number(id) }; render(); break;
    case 'open-chat': {
      const exchange = state.exchanges.find(item => item.id === Number(id));
      if (state.role !== 'student' || !exchange || !['accepted', 'completed', 'cancelled'].includes(exchange.status)) break;
      state.modal = { kind: 'chat', id: exchange.id }; render(); break;
    }
    case 'open-review': {
      const exchange = state.exchanges.find(item => item.id === Number(id));
      if (state.role !== 'student' || exchange?.status !== 'completed' || state.reviews.some(review => review.exchangeId === exchange.id && review.reviewerId === state.userId)) break;
      state.modal = { kind: 'review', id: exchange.id }; render(); break;
    }
    case 'open-session': {
      const session = sessionId ? sessionById(sessionId) : null;
      if (state.role !== 'student') break;
      if (session) {
        const group = session.groupId ? groupById(session.groupId) : null;
        const exchange = session.exchangeId ? state.exchanges.find(item => item.id === session.exchangeId) : null;
        if (session.status !== 'proposed' || session.proposedById === state.userId || group && (group.hostId !== state.userId || group.status !== 'open') || exchange && exchange.status !== 'accepted') break;
        state.modal = { kind: 'session', sessionId: session.id };
      } else if (scope === 'exchange' && state.exchanges.some(exchange => exchange.id === Number(id) && exchange.status === 'accepted')) {
        state.modal = { kind: 'session', scope, id: Number(id) };
      } else if (scope === 'group' && groupById(id)?.memberIds.includes(state.userId) && groupById(id)?.status === 'open') {
        state.modal = { kind: 'session', scope, id: Number(id) };
      }
      if (state.modal) render();
      break;
    }
    case 'open-group-create': if (state.role === 'student') { state.modal = { kind: 'group-create' }; render(); } break;
    case 'open-group': state.selectedGroupId = Number(id); render(); window.scrollTo(0, 0); break;
    case 'back-groups': state.selectedGroupId = null; render(); break;
    case 'join-group': {
      await save(`/groups/${id}/join`, 'POST', {}, 'You joined the circle'); break;
    }
    case 'leave-group': {
      await save(`/groups/${id}/leave`, 'POST', {}, 'You left the circle'); break;
    }
    case 'close-group': {
      await save(`/groups/${id}`, 'PATCH', { status: 'closed' }, 'Circle closed'); break;
    }
    case 'remove-member': {
      await save(`/groups/${id}/members/${userId}`, 'DELETE', undefined, 'Member removed'); break;
    }
    case 'toggle-group': {
      const group = groupById(id);
      if (!group) break;
      await save(`/groups/${id}`, 'PATCH', { status: group.status === 'archived' ? 'open' : 'archived' }, 'Circle updated'); break;
    }
    case 'session-status': {
      const session = sessionById(id);
      if (!session) break;
      const sessionAction = status === 'confirmed' ? 'confirm' : status === 'completed' ? 'complete' : session.status === 'proposed' && session.proposedById !== state.userId ? 'decline' : 'cancel';
      await save(`/sessions/${id}`, 'PATCH', { action: sessionAction }, `Session ${status}`); break;
    }
    case 'close-modal': state.modal = null; render(); break;
    case 'set-category': state.category = category; render(); break;
    case 'set-type': state.type = type; render(); break;
    case 'set-my-filter': state.myFilter = filter; render(); break;
    case 'set-exchange-filter': state.exchangeFilter = filter; render(); break;
    case 'clear-filters': state.query = ''; state.category = 'All skills'; state.type = 'all'; render(); break;
    case 'delete-skill': {
      await save(`/skills/${id}`, 'DELETE', undefined, 'Listing removed');
      break;
    }
    case 'exchange-status': {
      await save(`/exchanges/${id}/status`, 'PATCH', { status }, `Exchange ${status}`);
      break;
    }
    case 'report-status': await save(`/reports/${id}/status`, 'PATCH', { status }, `Report ${status}`); break;
    case 'toggle-listing': { const skill = skillById(id); if (skill) await save(`/skills/${id}/moderation`, 'PATCH', { status: skill.status === 'hidden' ? 'active' : 'hidden' }, 'Listing updated'); break; }
    case 'toggle-user': { const user = state.users.find(item => item.id === Number(id)); if (user) await save(`/admin/users/${id}`, 'PATCH', { isActive: !user.active }, 'Account updated'); break; }
    case 'logout': clearToken(); state.authenticated = false; state.authMode = 'login'; state.modal = null; state.mobileMenuOpen = false; state.selectedGroupId = null; state.selectedConversationId = null; state.messageThreadOpen = false; state.messageQuery = ''; state.messageFilter = 'all'; state.favoriteConversationIds = []; state.favoritesLoadedFor = null; state.chatDrafts = {}; render(); break;
    case 'auth-login': state.authMode = 'login'; render(); break;
    case 'auth-register': state.authMode = 'register'; render(); break;
  }
});

let peopleSearchTimer;
async function refreshPeople() {
  const path = peoplePath();
  try {
    const result = await api(path);
    if (state.page !== 'people' || path !== peoplePath()) return;
    state.people = result.users.map(person => ({ id: person.user_id, name: person.full_name, course: person.course, year: person.year_level, listingCount: person.listing_count, averageRating: person.average_rating, reviewCount: person.review_count, hasAvatar: person.has_avatar }));
    state.peopleCourses = result.courses;
    state.peopleYears = result.years;
    const grid = document.querySelector('#people-results');
    if (grid) grid.innerHTML = peopleResults();
    const count = document.querySelector('#people-count');
    if (count) count.textContent = `${state.people.length} found`;
  } catch (error) { notify(error.message); }
}
document.addEventListener('input', event => {
  if (event.target.id === 'skill-search') {
    state.query = event.target.value;
    const grid = document.querySelector('#skill-results');
    if (grid) grid.innerHTML = skillResults();
    const count = document.querySelector('#skill-count');
    if (count) count.textContent = `${filteredSkills().length} skills found`;
  } else if (event.target.id === 'people-search') {
    state.peopleQuery = event.target.value;
    clearTimeout(peopleSearchTimer);
    peopleSearchTimer = setTimeout(refreshPeople, 180);
  } else if (event.target.id === 'message-search') {
    state.messageQuery = event.target.value;
    const list = document.querySelector('#inbox-contact-list');
    if (list) list.innerHTML = messageContacts(filteredConversations(), state.selectedConversationId);
  } else if (event.target.name === 'body' && event.target.closest('#conversation-message-form')) {
    state.chatDrafts[state.selectedConversationId] = event.target.value;
    event.target.style.height = 'auto';
    event.target.style.height = `${Math.min(Math.max(event.target.scrollHeight, 44), 112)}px`;
  }
});

document.addEventListener('change', event => {
  if (event.target.id === 'people-year') state.peopleYear = event.target.value;
  else if (event.target.id === 'people-course') state.peopleCourse = event.target.value;
  else return;
  clearTimeout(peopleSearchTimer);
  refreshPeople();
});

document.addEventListener('submit', async event => {
  const form = event.target;
  const formId = form.getAttribute('id');
  if (!['skill-form', 'request-form', 'report-form', 'profile-form', 'avatar-form', 'auth-form', 'exchange-message-form', 'conversation-message-form', 'group-message-form', 'review-form', 'session-form', 'group-form'].includes(formId)) return;
  event.preventDefault();
  const values = Object.fromEntries(new FormData(form));
  if (formId === 'skill-form') {
    await save(values.id ? `/skills/${values.id}` : '/skills', values.id ? 'PUT' : 'POST', { title: values.title, category: values.category, type: values.type, description: values.description }, values.id ? 'Skill updated' : 'Your skill is live');
  } else if (formId === 'request-form') {
    await save('/exchanges', 'POST', { skillId: Number(values.skillId), offeredSkillId: values.offeredSkillId || null, message: values.message }, 'Request sent');
  } else if (formId === 'report-form') {
    await save('/reports', 'POST', { skillId: Number(values.skillId), reason: values.reason }, 'Report submitted');
  } else if (formId === 'profile-form') {
    await save('/profile', 'PUT', { name: values.name, course: values.course, yearLevel: Number.parseInt(values.year, 10), bio: values.bio }, 'Profile saved');
  } else if (formId === 'avatar-form') {
    try { await uploadAvatar(values.avatar); await loadState(); notify('Profile photo updated'); }
    catch (error) { notify(error.message); }
  } else if (formId === 'conversation-message-form') {
    const body = String(values.body || '').trim();
    if (!body) return;
    const result = await save(values.exchangeId ? `/exchanges/${values.exchangeId}/messages` : `/users/${values.recipientId}/messages`, 'POST', { body }, 'Message sent');
    if (result) { delete state.chatDrafts[state.selectedConversationId]; render(); scrollThreadToLatest(); }
  } else if (formId === 'exchange-message-form') {
    await save(`/exchanges/${values.exchangeId}/messages`, 'POST', { body: values.body }, 'Message sent');
  } else if (formId === 'group-message-form') {
    await save(`/groups/${values.groupId}/messages`, 'POST', { body: values.body }, 'Message sent');
  } else if (formId === 'review-form') {
    await save(`/exchanges/${values.exchangeId}/review`, 'POST', { rating: Number(values.rating), comment: values.comment }, 'Review posted');
  } else if (formId === 'session-form') {
    const start = new Date(values.startAt);
    const end = new Date(values.endAt);
    if (state.role !== 'student' || !['in_person', 'online'].includes(values.mode) || !Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || start <= new Date() || end <= start) { notify('Choose a future start and a later end time'); return; }
    const body = { startAt: start.toISOString(), endAt: end.toISOString(), mode: values.mode, location: values.location };
    if (values.sessionId) await save(`/sessions/${values.sessionId}`, 'PATCH', { ...body, action: 'counter' }, 'New time proposed');
    else await save(`/${values.scope === 'group' ? 'groups' : 'exchanges'}/${values.scopeId}/sessions`, 'POST', body, 'Session proposal saved');
  } else if (formId === 'group-form') {
    const result = await save('/groups', 'POST', { title: values.title, description: values.description, category: values.category, capacity: Number(values.capacity) }, 'Study circle created');
    if (result) { state.selectedGroupId = result.group.group_id; state.page = 'groups'; render(); }
  } else if (formId === 'auth-form') {
    try {
      const register = state.authMode === 'register';
      const result = await api(register ? '/auth/register' : '/auth/login', { method: 'POST', body: { ...(register ? { name: values.name } : {}), email: values.email, password: values.password } });
      setToken(result.token);
      state.selectedConversationId = null;
      state.chatDrafts = {};
      await loadState();
      state.page = 'dashboard';
      state.selectedGroupId = null;
      notify(register ? 'Welcome to SkillSwap' : 'Welcome back');
    } catch (error) { clearToken(); notify(error.message); }
  }
});

document.addEventListener('keydown', event => {
  if (event.target.matches('#conversation-message-form textarea[name="body"]') && event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    if (event.target.value.trim()) {
      const form = event.target.form;
      if (typeof form.requestSubmit === 'function') form.requestSubmit();
      else form.querySelector('[type="submit"]').click();
    }
    return;
  }
  if (event.key === 'Escape') { closeSelects(); if (state.modal || state.mobileMenuOpen) { state.modal = null; state.mobileMenuOpen = false; render(); } }
});

document.addEventListener('scroll', closeSelects, true);
window.addEventListener('resize', closeSelects);

}
