import { state } from '../state.js';
import { icon, safe, avatar } from '../ui.js';
import { dashboardPage, discoverPage, mySkillsPage, exchangesPage, staffExchangesPage, staffDashboard, moderationPage, adminPage } from './catalog.js';
import { calendarPage, notificationsPage, groupsPage } from './community.js';
import { peoplePage } from './people.js';
import { messagesPage } from './messages.js';
import { profilePage } from './profile.js';
import { settingsPage } from './settings.js';
import { modalMarkup } from './modals.js';

const studentNav = [
  ['dashboard', 'house', 'Home'], ['discover', 'compass', 'Discover'], ['skills', 'squares-four', 'My Skills'],
  ['people', 'magnifying-glass', 'People'], ['exchanges', 'arrows-left-right', 'Exchanges'], ['messages', 'chat', 'Messages'], ['notifications', 'bell', 'Notifications'], ['calendar', 'calendar', 'Calendar'], ['groups', 'users-three', 'Circles'], ['profile', 'user-circle', 'Profile'], ['settings', 'settings', 'Settings']
];
const staffNav = role => [
  ['dashboard', 'house', 'Overview'], ['discover', 'compass', 'Listings'], ['exchanges', 'arrows-left-right', 'Exchanges'], ['calendar', 'calendar', 'Calendar'], ['groups', 'users-three', 'Circles'], ['moderation', 'shield-check', 'Moderation'],
  ...(role === 'admin' ? [['admin', 'users-three', 'Accounts']] : []), ['settings', 'settings', 'Settings']
];

function navItems() {
  return state.role === 'student' ? studentNav : staffNav(state.role);
}

function navMarkup(item, mobile = false) {
  const [page, glyph, label] = item;
  const badge = page === 'notifications' ? state.notifications.filter(item => !item.readAt).length : page === 'exchanges' ? state.exchanges.filter(exchange => exchange.status === 'pending' && (state.role !== 'student' || exchange.direction === 'incoming')).length : 0;
  return `<button class="nav-link ${state.page === page ? 'active' : ''} ${mobile ? 'mobile-link' : ''}" data-action="navigate" data-page="${page}" ${state.page === page ? 'aria-current="page"' : ''}>
    <span class="nav-icon">${icon(glyph, state.page === page)}</span><span>${label}</span>${badge && !mobile ? `<small class="nav-badge">${badge}</small>` : ''}
  </button>`;
}

function shell() {
  const name = state.profile.name;
  const initials = name.split(' ').map(part => part[0]).join('');
  const nav = navItems();
  const primaryPages = state.role === 'student' ? ['dashboard', 'discover', 'exchanges', 'messages'] : ['dashboard', 'discover', 'exchanges', 'calendar'];
  const mobilePrimary = nav.filter(item => primaryPages.includes(item[0]));
  const mobileMore = nav.filter(item => !primaryPages.includes(item[0]) && item[0] !== 'notifications');
  const unreadCount = state.notifications.filter(item => !item.readAt).length;
  return `<div class="app-shell">
    <aside class="sidebar">
      <button class="brand" data-action="navigate" data-page="dashboard" aria-label="SkillSwap home"><span class="brand-mark">${icon('arrows-left-right')}</span><span>Skill<span class="brand-accent">Swap</span></span></button>
      <div class="side-caption">YOUR SPACE</div>
      <nav class="side-nav" aria-label="Main navigation">${nav.map(item => navMarkup(item)).join('')}</nav>
      <div class="sidebar-bottom">
        <button class="side-logout" data-action="navigate" data-page="settings">${icon('settings')} <span>Settings</span></button>
        <button class="side-logout" data-action="logout">${icon('sign-out')} <span>Sign out</span></button>
      </div>
    </aside>
    <div class="workspace">
      <header class="topbar">
        <button class="brand compact-brand" data-action="navigate" data-page="dashboard" aria-label="SkillSwap home"><span class="brand-mark">${icon('arrows-left-right')}</span><span>Skill<span class="brand-accent">Swap</span></span></button>
        <div class="topbar-start"><span class="demo-pill"><span class="demo-dot"></span> Connected</span></div>
        <div class="topbar-actions">
          <button class="icon-button search-trigger" data-action="search" aria-label="Search skills">${icon('magnifying-glass')}</button>
          <button class="icon-button notification-trigger" data-action="navigate" data-page="notifications" aria-label="Notifications${state.notifications.some(item => !item.readAt) ? ` (${state.notifications.filter(item => !item.readAt).length} unread)` : ''}">${icon('bell')}${state.notifications.some(item => !item.readAt) ? '<span class="notification-dot"></span>' : ''}</button>
          <span class="account-role">${safe(state.role)}</span>
          <button class="top-avatar" data-action="navigate" data-page="${state.role === 'student' ? 'profile' : 'settings'}" aria-label="View account">${avatar(initials, state.role === 'student' ? 'orange' : 'blue', '', state.profile.hasAvatar ? state.userId : null)}</button>
          <button class="top-action settings-action" data-action="navigate" data-page="settings" aria-label="Settings">${icon('settings')}<span>Settings</span></button>
          <button class="top-action signout-action" data-action="logout" aria-label="Sign out">${icon('sign-out')}<span>Sign out</span></button>
        </div>
      </header>
      <main class="content" id="main-content">${pageContent()}</main>
    </div>
    ${state.mobileMenuOpen ? `<div class="mobile-menu-backdrop" data-action="close-mobile-menu"></div><nav class="mobile-more-menu" id="mobile-more-menu" aria-label="More pages">${mobileMore.map(([page, glyph, label]) => `<button class="mobile-more-item ${state.page === page ? 'active' : ''}" data-action="navigate" data-page="${page}">${icon(glyph)}<span>${label}</span></button>`).join('')}<button class="mobile-more-item" data-action="logout">${icon('sign-out')}<span>Sign out</span></button></nav>` : ''}
    ${state.page !== 'notifications' && !state.mobileMenuOpen ? `<button class="notifications-fab" data-action="navigate" data-page="notifications" aria-label="Notifications${unreadCount ? ` (${unreadCount} unread)` : ''}">${icon('bell')}${unreadCount ? `<span class="fab-count">${unreadCount > 9 ? '9+' : unreadCount}</span>` : ''}</button>` : ''}
    <nav class="bottom-nav" aria-label="Mobile navigation">${mobilePrimary.map(item => navMarkup(item, true)).join('')}<button class="nav-link mobile-link mobile-more-trigger ${state.mobileMenuOpen || !primaryPages.includes(state.page) ? 'active' : ''}" data-action="toggle-mobile-menu" aria-expanded="${state.mobileMenuOpen}" aria-controls="mobile-more-menu"><span class="nav-icon">${icon('menu')}</span><span>More</span></button></nav>
    ${state.modal ? modalMarkup() : ''}
    <div class="toast ${state.toast ? 'show' : ''}" role="status" aria-live="polite">${state.toast ? `${icon('check-circle')} ${safe(state.toast)}` : ''}</div>
  </div>`;
}

function pageContent() {
  if (state.role !== 'student' && state.page === 'dashboard') return staffDashboard();
  switch (state.page) {
    case 'discover': return discoverPage();
    case 'people': return peoplePage();
    case 'messages': return messagesPage();
    case 'notifications': return notificationsPage();
    case 'skills': return mySkillsPage();
    case 'exchanges': return state.role === 'student' ? exchangesPage() : staffExchangesPage();
    case 'calendar': return calendarPage();
    case 'groups': return groupsPage();
    case 'profile': return profilePage();
    case 'settings': return settingsPage();
    case 'moderation': return moderationPage();
    case 'admin': return adminPage();
    default: return dashboardPage();
  }
}

export { shell };
