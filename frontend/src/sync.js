import { api, clearToken } from './api.js';
import { state } from './state.js';
import { conversations, filteredConversations, messageContacts, threadMarkup } from './views/messages.js';

const nearBottom = list => !list || list.scrollHeight - list.scrollTop - list.clientHeight < 80;

function restoreThreadScroll({ top, atBottom, latestId, jumpVisible }) {
  const list = document.querySelector('#conversation-messages');
  if (!list) return;
  list.scrollTop = atBottom ? list.scrollHeight : top;
  const jump = document.querySelector('.thread-jump');
  if (jump) jump.hidden = atBottom || !(jumpVisible || latestId !== list.dataset.latestId);
}

export function startSync({ render, loadState }) {
let syncInFlight = false;
let pendingRender = false;
async function pollChanges() {
  if (!state.authenticated || document.hidden || syncInFlight) return;
  syncInFlight = true;
  try {
    const { version } = await api('/sync/version');
    if (version !== state.syncVersion) {
      const editing = Boolean(state.modal || document.activeElement?.matches('input:not([type="hidden"]), textarea, [contenteditable="true"]'));
      if (!editing || state.page === 'messages' && !state.modal && document.activeElement?.closest('#conversation-message-form')) {
        const selectedId = state.selectedConversationId;
        const previousList = document.querySelector('#conversation-messages');
        const jump = document.querySelector('.thread-jump');
        const scroll = { top: previousList?.scrollTop || 0, atBottom: nearBottom(previousList), latestId: previousList?.dataset.latestId || '', jumpVisible: Boolean(jump && !jump.hidden) };
        await loadState();
        if (editing) {
          const selected = conversations().find(person => person.id === selectedId);
          const list = document.querySelector('#conversation-messages');
          if (selected && list) {
            list.innerHTML = threadMarkup(selected.messages);
            list.dataset.latestId = String(selected.latest?.id || '');
            restoreThreadScroll(scroll);
            const all = conversations();
            const contacts = document.querySelector('#inbox-contact-list');
            if (contacts) contacts.innerHTML = messageContacts(filteredConversations(all), selectedId);
            for (const [filter, count] of [['all', all.length], ['unread', all.filter(person => person.unread).length], ['favorites', all.filter(person => state.favoriteConversationIds.includes(person.id)).length]]) {
              const badge = document.querySelector(`.chat-filter[data-filter="${filter}"] span`);
              if (badge) badge.textContent = count;
            }
          }
          pendingRender = true;
        } else { pendingRender = false; render(); restoreThreadScroll(scroll); }
      }
    }
  } catch (error) {
    if (error.status === 401) { clearToken(); state.authenticated = false; render(); }
  } finally { syncInFlight = false; }
}
setInterval(pollChanges, 2000);
window.addEventListener('focus', pollChanges);
document.addEventListener('visibilitychange', () => { if (!document.hidden) pollChanges(); });
document.addEventListener('focusout', () => {
  if (pendingRender) setTimeout(() => {
    if (!document.activeElement?.matches('input:not([type="hidden"]), textarea, [contenteditable="true"]')) {
      const list = document.querySelector('#conversation-messages');
      const jump = document.querySelector('.thread-jump');
      const scroll = { top: list?.scrollTop || 0, atBottom: nearBottom(list), latestId: list?.dataset.latestId || '', jumpVisible: Boolean(jump && !jump.hidden) };
      pendingRender = false; render(); restoreThreadScroll(scroll);
    }
  }, 0);
});

}
