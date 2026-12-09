import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/600.css';
import '@fontsource/dm-sans/700.css';
import '@fontsource/dm-sans/800.css';
import './styles.css';
import './features.css';

import { api, getToken, clearToken } from './api.js';
import { state } from './state.js';
import { icon, safe, closeSelects } from './ui.js';
import { loadState } from './data.js';
import { shell } from './views/layout.js';
import { scrollThreadToLatest } from './views/messages.js';
import { authPage } from './views/auth.js';
import { bindEvents } from './events.js';
import { startSync } from './sync.js';
import { loadSettings } from './preferences.js';

const $app = document.querySelector('#app');
async function save(path, method, body, success) {
  try {
    const result = await api(path, { method, body });
    state.modal = null;
    await loadState();
    notify(success);
    return result;
  } catch (error) {
    if (error.status === 401) {
      clearToken();
      state.authenticated = false;
      state.modal = null;
      state.toast = 'Your session expired. Please sign in again.';
      render();
      return null;
    }
    notify(error.message);
    return null;
  }
}

let lastPage = '';
let lastRole = '';
let lastAuth = false;

function countUpStats(scope) {
  if (state.settings.reduceMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  scope.querySelectorAll('.snapshot-counts strong, .stat-strip strong, .staff-stat strong, .summary-tile strong').forEach(el => {
    const target = parseInt(el.textContent, 10);
    if (!Number.isFinite(target)) return;
    const start = performance.now();
    const tick = now => {
      const t = Math.min(1, (now - start) / 600);
      el.textContent = Math.round(target * (1 - Math.pow(1 - t, 3)));
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

function render() {
  closeSelects();
  $app.innerHTML = state.authenticated ? shell() : `${authPage()}${state.toast ? `<div class="toast show" role="alert">${safe(state.toast)}</div>` : ''}`;
  document.body.classList.toggle('modal-open', Boolean(state.modal));
  const entering = state.authenticated && (state.page !== lastPage || state.role !== lastRole || !lastAuth);
  lastPage = state.page; lastRole = state.role; lastAuth = state.authenticated;
  const content = document.querySelector('.content');
  if (content && entering) { content.classList.add('animate-in'); countUpStats(content); }
  if (entering && state.page === 'messages') requestAnimationFrame(scrollThreadToLatest);
}

let toastTimer;
function notify(message) {
  clearTimeout(toastTimer);
  state.toast = message;
  render();
  toastTimer = setTimeout(() => { state.toast = ''; const toast = document.querySelector('.toast'); if (toast) toast.classList.remove('show'); }, 3500);
}

loadSettings();
bindEvents({ render, notify, save, loadState });
render();
startSync({ render, loadState });
if (getToken()) {
  loadState().then(render).catch(error => {
    clearToken();
    state.authenticated = false;
    notify(error.message);
  });
}
