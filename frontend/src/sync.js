import { api, clearToken } from './api.js';
import { state } from './state.js';
import { conversations, messageBubble } from './views/messages.js';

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
        await loadState();
        if (editing) {
          const selected = conversations().find(person => person.id === selectedId);
          const list = document.querySelector('#conversation-messages');
          if (selected && list) { list.innerHTML = selected.messages.length ? selected.messages.map(messageBubble).join('') : '<div class="empty-state">Say hello to start the conversation.</div>'; list.scrollTop = list.scrollHeight; }
          pendingRender = true;
        } else { pendingRender = false; render(); }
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
    if (!document.activeElement?.matches('input:not([type="hidden"]), textarea, [contenteditable="true"]')) { pendingRender = false; render(); }
  }, 0);
});

}
