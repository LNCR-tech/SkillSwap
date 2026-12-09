import { state } from './state.js';

const key = 'skillswap-display-settings';
const defaults = { fontSize: 'normal', reduceMotion: false, highContrast: false };

export function applySettings() {
  document.documentElement.dataset.fontSize = state.settings.fontSize;
  document.documentElement.classList.toggle('reduce-motion', state.settings.reduceMotion);
  document.documentElement.classList.toggle('high-contrast', state.settings.highContrast);
}

export function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '{}');
    state.settings = {
      fontSize: ['small', 'normal', 'large'].includes(saved.fontSize) ? saved.fontSize : defaults.fontSize,
      reduceMotion: saved.reduceMotion === true,
      highContrast: saved.highContrast === true,
    };
  } catch {
    state.settings = { ...defaults };
  }
  applySettings();
}

export function updateSetting(name, value) {
  if (name === 'fontSize' && !['small', 'normal', 'large'].includes(value)) return;
  if (name !== 'fontSize' && !['reduceMotion', 'highContrast'].includes(name)) return;
  state.settings[name] = value;
  applySettings();
  try { localStorage.setItem(key, JSON.stringify(state.settings)); } catch { /* Display settings still work this session. */ }
}
