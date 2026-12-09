import { createElement, ArrowLeftRight, House, Compass, LayoutGrid, CircleUserRound, LogOut, Lightbulb, Search, ChevronDown, Plus, ArrowUpRight, ArrowRight, Code, PenTool, BookOpen, Sparkles, CircuitBoard, Box, MicVocal, Camera, Sigma, Pencil, Trash2, Hourglass, CircleCheck, Check, GraduationCap, Layers, Flag, EyeOff, Eye, ShieldCheck, UsersRound, BadgeCheck, X, Info, BookMarked, MessageCircle, CalendarDays, Star, Send, MapPin, Clock3, Bell, Menu } from 'lucide';
import { Settings2, ImageUp, Type, Contrast, Accessibility, ChevronLeft, MessageSquareText } from 'lucide';
export { dateLabel, localInputDate } from './state.js';

export const demoDate = (days, hour) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};

export const categories = ['All skills', 'Programming', 'Engineering', 'Design', 'Mathematics', 'Communication', 'Multimedia'];

export const iconSet = {
  'arrows-left-right': ArrowLeftRight, house: House, compass: Compass, 'squares-four': LayoutGrid,
  'user-circle': CircleUserRound, 'sign-out': LogOut, lightbulb: Lightbulb,
  'magnifying-glass': Search, 'caret-down': ChevronDown, plus: Plus,
  'arrow-up-right': ArrowUpRight, 'arrow-right': ArrowRight, code: Code,
  'pen-nib': PenTool, 'book-open': BookOpen, sparkle: Sparkles, circuitry: CircuitBoard,
  cube: Box, 'microphone-stage': MicVocal, camera: Camera, function: Sigma,
  'pencil-simple': Pencil, trash: Trash2, hourglass: Hourglass,
  'check-circle': CircleCheck, check: Check, 'graduation-cap': GraduationCap,
  stack: Layers, flag: Flag, 'eye-slash': EyeOff, eye: Eye, 'shield-check': ShieldCheck,
  'users-three': UsersRound, 'seal-check': BadgeCheck, x: X, info: Info, books: BookMarked,
  chat: MessageCircle, calendar: CalendarDays, star: Star, send: Send, pin: MapPin, clock: Clock3, bell: Bell, menu: Menu,
  settings: Settings2, 'image-up': ImageUp, typeface: Type, contrast: Contrast, accessibility: Accessibility,
  'chevron-left': ChevronLeft, 'message-text': MessageSquareText
};
export const icon = (name, filled = false) => `<i class="ph ${filled ? 'filled' : ''}" aria-hidden="true">${createElement(iconSet[name] || Sparkles, { 'stroke-width': filled ? 2.7 : 2 }).outerHTML}</i>`;
export const safe = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
export const avatar = (initials, tone = 'orange', extra = '', imageId = null) => `<span class="avatar ${tone} ${extra}" aria-hidden="true">${safe(initials)}${imageId ? `<img src="/api/users/${Number(imageId)}/avatar" alt="" loading="lazy">` : ''}</span>`;
export const initialsOf = name => name.trim().split(/\s+/).map(part => part[0]).join('').slice(0, 2).toUpperCase();
export const avatarTone = id => ['peach', 'lavender', 'mint', 'blue', 'yellow'][Number(id) % 5];
export const yearLabel = year => `${year}${year === 1 ? 'st' : year === 2 ? 'nd' : year === 3 ? 'rd' : 'th'} year`;

export function selectField({ name, value, options, kind = '', userId = '', id = '', extra = '' }) {
  const current = options.find(option => option.value === value) || options[0];
  return `<div class="cselect ${extra}" ${id ? `id="${id}"` : ''} data-kind="${kind}" ${userId ? `data-user-id="${userId}"` : ''}>
    <input type="hidden" name="${name}" value="${safe(current.value)}">
    <button type="button" class="cselect-trigger" data-action="cselect-toggle" aria-haspopup="listbox" aria-expanded="false"><span class="cselect-value">${safe(current.label)}</span>${icon('caret-down')}</button>
    <div class="cselect-menu" role="listbox" hidden>${options.map(option => `<button type="button" role="option" aria-selected="${option.value === current.value}" class="cselect-option ${option.value === current.value ? 'selected' : ''}" data-action="cselect-pick" data-value="${safe(option.value)}" data-label="${safe(option.label)}"><span>${safe(option.label)}</span>${option.value === current.value ? icon('check') : ''}</button>`).join('')}</div>
  </div>`;
}

export function openSelect(wrap) {
  const trigger = wrap.querySelector('.cselect-trigger');
  const menu = wrap.querySelector('.cselect-menu');
  menu._ownerSelect = wrap;
  wrap._openMenu = menu;
  menu.classList.toggle('people-menu', Boolean(wrap.closest('.people-filter')));
  document.body.append(menu);
  wrap.classList.add('open');
  trigger.setAttribute('aria-expanded', 'true');
  menu.hidden = false;
  menu.classList.add('open');
  const rect = trigger.getBoundingClientRect();
  const height = menu.offsetHeight;
  let top = rect.bottom + 6;
  if (top + height > window.innerHeight - 8) top = Math.max(8, rect.top - height - 6);
  menu.style.top = `${top}px`;
  menu.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 170) - 8))}px`;
  menu.style.width = `${Math.max(rect.width, 170)}px`;
}

export function closeSelects() {
  document.querySelectorAll('.cselect.open').forEach(wrap => {
    wrap.classList.remove('open');
    wrap.querySelector('.cselect-trigger').setAttribute('aria-expanded', 'false');
    const menu = wrap._openMenu;
    if (!menu) return;
    menu.hidden = true;
    menu.classList.remove('open');
    wrap.append(menu);
    delete menu._ownerSelect;
    delete wrap._openMenu;
  });
}

export function pageHeader(eyebrow, heading, description, action = '') {
  return `<div class="page-header"><div><p class="eyebrow">${eyebrow}</p><h1>${heading}</h1><p class="page-description">${description}</p></div>${action}</div>`;
}

export function categoryIcon(category) {
  return ({ Programming: 'code', Engineering: 'circuitry', Design: 'pen-nib', Mathematics: 'function', Communication: 'microphone-stage', Multimedia: 'camera' })[category] || 'sparkle';
}
