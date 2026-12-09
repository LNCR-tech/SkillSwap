import { state } from '../state.js';
import { icon, pageHeader } from '../ui.js';

const fontOptions = [
  ['small', 'Compact', 'Fits more on screen'],
  ['normal', 'Default', 'Recommended for most people'],
  ['large', 'Comfortable', 'Larger text throughout the app'],
];

export function settingsPage() {
  return `${pageHeader('YOUR SPACE', 'Your <em>settings.</em>', 'Make SkillSwap comfortable to use. These display choices stay on this device.')}
    <div class="settings-grid">
      <section class="panel settings-panel"><div class="settings-heading">${icon('typeface')}<div><p class="eyebrow">READING</p><h2>Font size</h2></div></div>
        <div class="font-options" role="group" aria-label="Font size">${fontOptions.map(([value, label, description]) => `<button class="setting-choice ${state.settings.fontSize === value ? 'selected' : ''}" data-action="font-size" data-value="${value}" aria-pressed="${state.settings.fontSize === value}"><strong>${label}</strong><small>${description}</small></button>`).join('')}</div>
      </section>
      <section class="panel settings-panel"><div class="settings-heading">${icon('accessibility')}<div><p class="eyebrow">ACCESSIBILITY</p><h2>Display options</h2></div></div>
        <button class="setting-row" data-action="toggle-setting" data-setting="reduceMotion" aria-pressed="${state.settings.reduceMotion}"><span><strong>Reduce motion</strong><small>Calmer page changes and fewer animations</small></span><span class="setting-switch"></span></button>
        <button class="setting-row" data-action="toggle-setting" data-setting="highContrast" aria-pressed="${state.settings.highContrast}"><span><strong>Higher contrast</strong><small>Stronger borders and text contrast</small></span><span class="setting-switch"></span></button>
      </section>
      <section class="panel settings-panel"><div class="settings-heading">${icon('user-circle')}<div><p class="eyebrow">ACCOUNT</p><h2>Your account</h2></div></div>
        ${state.role === 'student' ? '<button class="button button-outline" data-action="navigate" data-page="profile">Edit profile and photo</button>' : ''}
        <button class="button button-dark" data-action="logout">${icon('sign-out')} Sign out</button>
      </section>
    </div>`;
}
