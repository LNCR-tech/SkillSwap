import { createElement, ArrowLeftRight, House, Compass, LayoutGrid, CircleUserRound, LogOut, Lightbulb, Search, ChevronDown, Plus, ArrowUpRight, ArrowRight, Code, PenTool, BookOpen, Sparkles, CircuitBoard, Box, MicVocal, Camera, Sigma, Pencil, Trash2, Hourglass, CircleCheck, Check, GraduationCap, Layers, Flag, EyeOff, Eye, ShieldCheck, UsersRound, BadgeCheck, X, Info, BookMarked, MessageCircle, CalendarDays, Star, Send, MapPin, Clock3, Bell, Menu } from 'lucide';
import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/600.css';
import '@fontsource/dm-sans/700.css';
import '@fontsource/dm-sans/800.css';
import './styles.css';
import { api, getToken, setToken, clearToken } from './api.js';

const demoDate = (days, hour) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
};

const state = {
  authenticated: false,
  userId: null,
  authMode: 'login',
  role: 'student',
  page: 'dashboard',
  query: '',
  category: 'All skills',
  type: 'all',
  myFilter: 'all',
  exchangeFilter: 'all',
  selectedGroupId: null,
  selectedConversationId: null,
  chatDrafts: {},
  peopleQuery: '',
  peopleYear: '',
  peopleCourse: '',
  peopleYears: [],
  peopleCourses: [],
  people: [],
  mobileMenuOpen: false,
  notifications: [],
  syncVersion: 0,
  modal: null,
  toast: '',
  profile: { name: '', course: '', year: '1st year', bio: '' },
  stats: { users: 0, skills: 0, exchanges: 0, pending_reports: 0 },
  skills: [],
  exchanges: [],
  messages: [],
  reviews: [],
  groups: [],
  sessions: [],
  reports: [],
  users: [],
};

const $app = document.querySelector('#app');
const categories = ['All skills', 'Programming', 'Engineering', 'Design', 'Mathematics', 'Communication', 'Multimedia'];
const iconSet = {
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
  chat: MessageCircle, calendar: CalendarDays, star: Star, send: Send, pin: MapPin, clock: Clock3, bell: Bell, menu: Menu
};
const icon = (name, filled = false) => `<i class="ph ${filled ? 'filled' : ''}" aria-hidden="true">${createElement(iconSet[name] || Sparkles, { 'stroke-width': filled ? 2.7 : 2 }).outerHTML}</i>`;
const safe = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const avatar = (initials, tone = 'orange', extra = '') => `<span class="avatar ${tone} ${extra}" aria-hidden="true">${safe(initials)}</span>`;
const initialsOf = name => name.trim().split(/\s+/).map(part => part[0]).join('').slice(0, 2).toUpperCase();
const avatarTone = id => ['peach', 'lavender', 'mint', 'blue', 'yellow'][Number(id) % 5];
const yearLabel = year => `${year}${year === 1 ? 'st' : year === 2 ? 'nd' : year === 3 ? 'rd' : 'th'} year`;
const peoplePath = () => `/users?${new URLSearchParams({ name: state.peopleQuery, year: state.peopleYear, course: state.peopleCourse })}`;

async function loadState() {
  const { user } = await api('/auth/me');
  const versionResponse = await api('/sync/version');
  const isStudent = user.role === 'student';
  const [skillsResponse, mineResponse, exchangesResponse, groupsResponse, calendarResponse, profileResponse, reviewsResponse, reportsResponse, usersResponse, statsResponse, messagesResponse, notificationsResponse, peopleResponse] = await Promise.all([
    api('/skills'),
    isStudent ? api('/skills?mine=1') : Promise.resolve({ skills: [] }),
    api('/exchanges'),
    api('/groups'),
    api('/calendar'),
    isStudent ? api('/profile') : Promise.resolve({ profile: null }),
    isStudent ? api(`/users/${user.user_id}/reviews`) : Promise.resolve({ reviews: [] }),
    isStudent ? Promise.resolve({ reports: [] }) : api('/reports'),
    user.role === 'admin' ? api('/admin/users') : Promise.resolve({ users: [] }),
    isStudent ? Promise.resolve({ stats: null }) : api('/stats'),
    isStudent ? api('/messages') : Promise.resolve({ messages: [] }),
    api('/notifications'),
    isStudent ? api(peoplePath()) : Promise.resolve({ users: [], courses: [], years: [] }),
  ]);
  const allSkills = [...new Map([...skillsResponse.skills, ...mineResponse.skills].map(skill => [skill.skill_id, skill])).values()];
  const skills = allSkills.map(skill => ({
    id: skill.skill_id, userId: skill.user_id, title: skill.title, description: skill.description,
    category: skill.category_name, type: skill.post_type, status: skill.status,
    author: skill.author || (skill.user_id === user.user_id ? user.full_name : 'Student'),
    initials: initialsOf(skill.author || user.full_name), avatar: skill.user_id === user.user_id ? 'orange' : avatarTone(skill.user_id),
    icon: categoryIcon(skill.category_name), posted: dateLabel(skill.created_at), own: skill.user_id === user.user_id,
  }));
  const exchanges = exchangesResponse.exchanges.map(exchange => {
    const outgoing = exchange.sender_id === user.user_id;
    const partner = outgoing ? exchange.receiver_name : exchange.sender_name;
    const partnerId = outgoing ? exchange.receiver_id : exchange.sender_id;
    return {
      id: exchange.request_id, skillId: exchange.skill_id, offeredSkillId: exchange.offered_skill_id,
      partner, partnerId, initials: initialsOf(partner), avatar: avatarTone(partnerId),
      direction: outgoing ? 'outgoing' : 'incoming', sender: exchange.sender_name, receiver: exchange.receiver_name,
      status: exchange.status, date: dateLabel(exchange.created_at), message: exchange.message || '',
      reviewedByMe: exchange.reviewed_by_me,
    };
  });
  const groups = groupsResponse.groups.map(group => ({
    id: group.group_id, title: group.title, category: group.category_name, description: group.description,
    host: group.host_name, hostId: group.host_id, capacity: group.capacity, status: group.status,
    members: group.members.map(member => member.full_name),
    memberIds: group.members.map(member => member.user_id),
    memberRecords: group.members,
  }));
  const reviews = reviewsResponse.reviews.map(review => ({ id: review.review_id, exchangeId: review.exchange_id, reviewer: review.reviewer_name, reviewerId: review.reviewer_id, reviewee: user.full_name, revieweeId: user.user_id, rating: review.rating, comment: review.comment, createdAt: review.created_at }));
  for (const exchange of exchanges.filter(item => item.reviewedByMe)) reviews.push({ exchangeId: exchange.id, reviewer: user.full_name, reviewerId: user.user_id, reviewee: exchange.partner, revieweeId: exchange.partnerId });
  state.userId = user.user_id;
  state.role = user.role;
  state.profile = { name: user.full_name, course: profileResponse.profile?.course || '', year: yearLabel(profileResponse.profile?.year_level || 1), bio: profileResponse.profile?.bio || '' };
  state.skills = skills;
  state.exchanges = exchanges;
  state.groups = groups;
  state.sessions = calendarResponse.sessions.map(session => ({ id: session.session_id, groupId: session.group_id, exchangeId: session.exchange_id, proposedBy: session.proposer_name, proposedById: session.proposed_by, startAt: session.start_time, endAt: session.end_time, mode: session.mode, location: session.location, status: session.status }));
  state.messages = messagesResponse.messages.map(message => ({ id: message.message_id, exchangeId: message.exchange_id, groupId: message.group_id, sender: message.sender_name, senderId: message.sender_id, body: message.body, createdAt: message.created_at }));
  state.notifications = notificationsResponse.notifications.map(item => ({ id: item.notification_id, kind: item.kind, body: item.body, referenceType: item.reference_type, referenceId: item.reference_id, readAt: item.read_at, createdAt: item.created_at }));
  state.people = peopleResponse.users.map(person => ({ id: person.user_id, name: person.full_name, course: person.course, year: person.year_level, listingCount: person.listing_count }));
  state.peopleCourses = peopleResponse.courses;
  state.peopleYears = peopleResponse.years;
  state.syncVersion = versionResponse.version;
  state.reviews = reviews;
  state.reports = reportsResponse.reports.map(report => ({ id: report.report_id, skillId: report.skill_id, reason: report.reason, reporter: report.reporter_name, status: report.status, date: dateLabel(report.created_at) }));
  state.users = usersResponse.users.map(account => ({ id: account.user_id, name: account.full_name, email: account.email, initials: initialsOf(account.full_name), avatar: avatarTone(account.user_id), role: account.role, active: account.is_active }));
  state.stats = statsResponse.stats || { users: 0, skills: 0, exchanges: 0, pending_reports: 0 };
  state.authenticated = true;
}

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

function selectField({ name, value, options, kind = '', userId = '', id = '', extra = '' }) {
  const current = options.find(option => option.value === value) || options[0];
  return `<div class="cselect ${extra}" ${id ? `id="${id}"` : ''} data-kind="${kind}" ${userId ? `data-user-id="${userId}"` : ''}>
    <input type="hidden" name="${name}" value="${safe(current.value)}">
    <button type="button" class="cselect-trigger" data-action="cselect-toggle" aria-haspopup="listbox" aria-expanded="false"><span class="cselect-value">${safe(current.label)}</span>${icon('caret-down')}</button>
    <div class="cselect-menu" role="listbox" hidden>${options.map(option => `<button type="button" role="option" aria-selected="${option.value === current.value}" class="cselect-option ${option.value === current.value ? 'selected' : ''}" data-action="cselect-pick" data-value="${safe(option.value)}" data-label="${safe(option.label)}"><span>${safe(option.label)}</span>${option.value === current.value ? icon('check') : ''}</button>`).join('')}</div>
  </div>`;
}

function openSelect(wrap) {
  const trigger = wrap.querySelector('.cselect-trigger');
  const menu = wrap.querySelector('.cselect-menu');
  wrap.classList.add('open');
  trigger.setAttribute('aria-expanded', 'true');
  menu.hidden = false;
  const rect = trigger.getBoundingClientRect();
  const height = menu.offsetHeight;
  let top = rect.bottom + 6;
  if (top + height > window.innerHeight - 8) top = Math.max(8, rect.top - height - 6);
  menu.style.top = `${top}px`;
  menu.style.left = `${rect.left}px`;
  menu.style.width = `${Math.max(rect.width, 170)}px`;
}

function closeSelects() {
  document.querySelectorAll('.cselect.open').forEach(wrap => {
    wrap.classList.remove('open');
    wrap.querySelector('.cselect-trigger').setAttribute('aria-expanded', 'false');
    wrap.querySelector('.cselect-menu').hidden = true;
  });
}
const skillById = id => state.skills.find(skill => skill.id === Number(id));
const activeSkills = () => state.skills.filter(skill => skill.status === 'active');
const currentStudent = () => state.profile.name;
const groupById = id => state.groups.find(group => group.id === Number(id));
const sessionById = id => state.sessions.find(session => session.id === Number(id));
const dateLabel = value => new Date(value).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const localInputDate = value => {
  const date = new Date(value);
  const pad = number => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};
const studentNav = [
  ['dashboard', 'house', 'Home'], ['discover', 'compass', 'Discover'], ['skills', 'squares-four', 'My Skills'],
  ['people', 'magnifying-glass', 'People'], ['exchanges', 'arrows-left-right', 'Exchanges'], ['messages', 'chat', 'Messages'], ['notifications', 'bell', 'Notifications'], ['calendar', 'calendar', 'Calendar'], ['groups', 'users-three', 'Circles'], ['profile', 'user-circle', 'Profile']
];
const staffNav = role => [
  ['dashboard', 'house', 'Overview'], ['discover', 'compass', 'Listings'], ['exchanges', 'arrows-left-right', 'Exchanges'], ['calendar', 'calendar', 'Calendar'], ['groups', 'users-three', 'Circles'], ['moderation', 'shield-check', 'Moderation'],
  ...(role === 'admin' ? [['admin', 'users-three', 'Accounts']] : [])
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
        <div class="side-tip"><span class="side-tip-icon">${icon('lightbulb')}</span><strong>Knowledge looks better shared.</strong><p>Find someone new to learn with today.</p></div>
        <button class="side-logout" data-action="logout" aria-label="Log out" title="Log out">${icon('sign-out')} <span>Log out</span></button>
      </div>
    </aside>
    <div class="workspace">
      <header class="topbar">
        <button class="brand compact-brand" data-action="navigate" data-page="dashboard" aria-label="SkillSwap home"><span class="brand-mark">${icon('arrows-left-right')}</span><span>Skill<span class="brand-accent">Swap</span></span></button>
        <div class="topbar-start"><span class="topbar-label">Student skill exchange</span><span class="topbar-divider"></span><span class="demo-pill"><span class="demo-dot"></span> Connected</span></div>
        <div class="topbar-actions">
          <button class="icon-button search-trigger" data-action="search" aria-label="Search skills">${icon('magnifying-glass')}</button>
          <button class="icon-button notification-trigger" data-action="navigate" data-page="notifications" aria-label="Notifications${state.notifications.some(item => !item.readAt) ? ` (${state.notifications.filter(item => !item.readAt).length} unread)` : ''}">${icon('bell')}${state.notifications.some(item => !item.readAt) ? '<span class="notification-dot"></span>' : ''}</button>
          <span class="account-role">${safe(state.role)}</span>
          <button class="top-avatar" data-action="navigate" data-page="${state.role === 'student' ? 'profile' : 'dashboard'}" aria-label="View account">${avatar(initials, state.role === 'student' ? 'orange' : 'blue')}</button>
          <button class="topbar-logout" data-action="logout" aria-label="Log out" title="Log out">${icon('sign-out')}<span>Log out</span></button>
        </div>
      </header>
      <main class="content" id="main-content">${pageContent()}</main>
    </div>
    ${state.mobileMenuOpen ? `<div class="mobile-menu-backdrop" data-action="close-mobile-menu"></div><nav class="mobile-more-menu" id="mobile-more-menu" aria-label="More pages">${mobileMore.map(([page, glyph, label]) => `<button class="mobile-more-item ${state.page === page ? 'active' : ''}" data-action="navigate" data-page="${page}">${icon(glyph)}<span>${label}</span></button>`).join('')}<button class="mobile-more-item mobile-logout" data-action="logout">${icon('sign-out')}<span>Log out</span></button></nav>` : ''}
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
    case 'moderation': return moderationPage();
    case 'admin': return adminPage();
    default: return dashboardPage();
  }
}

function pageHeader(eyebrow, heading, description, action = '') {
  return `<div class="page-header"><div><p class="eyebrow">${eyebrow}</p><h1>${heading}</h1><p class="page-description">${description}</p></div>${action}</div>`;
}

function dashboardPage() {
  const pending = state.exchanges.filter(exchange => exchange.status === 'pending').length;
  const active = state.exchanges.filter(exchange => exchange.status === 'accepted').length;
  const completed = state.exchanges.filter(exchange => exchange.status === 'completed').length;
  const suggestions = activeSkills().filter(skill => !skill.own).slice(0, 3);
  return `${pageHeader('YOUR DASHBOARD', `Good morning,<br><em>${safe(state.profile.name.split(' ')[0])}.</em>`, 'A little curiosity can take you somewhere new today.', `<button class="button button-dark header-action" data-action="open-skill">${icon('plus')} Post a skill</button>`)}
    <section class="hero-grid" aria-label="Your SkillSwap overview">
      <div class="hero-card"><div class="hero-content"><span class="hero-eyebrow">THE CAMPUS IS YOUR CLASSROOM</span><h2>What will you<br>learn <span>next?</span></h2><p>Trade what you know for something you want to know. Good things happen when skills meet.</p><button class="button button-white" data-action="navigate" data-page="discover">Explore skills ${icon('arrow-up-right')}</button></div>
        <div class="hero-art" aria-hidden="true"><span class="orbit orbit-one"></span><span class="orbit orbit-two"></span><span class="art-icon art-code">${icon('code')}</span><span class="art-icon art-pen">${icon('pen-nib')}</span><span class="art-icon art-book">${icon('book-open')}</span><span class="art-star">✳</span></div>
      </div>
      <div class="snapshot-card"><div class="snapshot-top"><span class="overline">YOUR EXCHANGE SNAPSHOT</span><span class="snapshot-arrow">${icon('arrow-up-right')}</span></div><h3>Small steps.<br><span>Big progress.</span></h3><div class="snapshot-counts"><div><strong>${active}</strong><span>Active exchange${active === 1 ? '' : 's'}</span></div><div><strong>${pending}</strong><span>Pending request${pending === 1 ? '' : 's'}</span></div><div><strong>${completed}</strong><span>Completed</span></div></div><button class="text-link light" data-action="navigate" data-page="exchanges">View exchanges ${icon('arrow-right')}</button></div>
    </section>
    <section class="section-block"><div class="section-heading"><div><p class="eyebrow">FIND YOUR NEXT SPARK</p><h2>Skills you might love</h2></div><button class="text-link" data-action="navigate" data-page="discover">Browse all skills ${icon('arrow-right')}</button></div><div class="suggestion-grid">${suggestions.map((skill, index) => skillCard(skill, index === 0)).join('')}</div></section>
    <section class="lower-grid"><div class="panel recent-panel"><div class="panel-title"><div><p class="eyebrow">KEEP IT MOVING</p><h2>Your exchanges</h2></div><button class="round-link" data-action="navigate" data-page="exchanges" aria-label="View all exchanges">${icon('arrow-up-right')}</button></div>${state.exchanges.slice(0, 2).map(exchange => compactExchange(exchange)).join('')}</div><div class="next-card"><span class="next-icon">${icon('sparkle')}</span><div><p class="eyebrow">A GOOD PLACE TO START</p><h2>Have a skill to share?</h2><p>Your next learning partner could be looking for exactly what you know.</p></div><button class="button button-dark" data-action="open-skill">Create a listing ${icon('arrow-up-right')}</button></div></section>`;
}

function skillCard(skill, featured = false) {
  const isOwn = skill.own && state.role === 'student';
  return `<article class="skill-card ${featured ? 'featured' : ''}"><div class="skill-visual tone-${safe(skill.avatar)}"><span class="visual-ring"></span><span class="skill-visual-icon">${icon(skill.icon)}</span><span class="visual-spark">✳</span></div><div class="skill-card-body"><div class="card-meta"><span class="type-badge ${skill.type}">${skill.type === 'offer' ? 'Offering' : 'Looking to learn'}</span><span class="category-label">${safe(skill.category)}</span></div><h3>${safe(skill.title)}</h3><p>${safe(skill.description)}</p><div class="skill-card-footer"><div class="person">${avatar(skill.initials, skill.avatar)}<span><strong>${safe(skill.author)}</strong><small>${safe(skill.posted)}</small></span></div><button class="round-link ${featured ? 'light-round' : ''}" data-action="${isOwn ? 'open-edit' : 'open-request'}" data-id="${skill.id}" aria-label="${isOwn ? 'Edit' : 'Request exchange for'} ${safe(skill.title)}">${icon(isOwn ? 'pencil-simple' : 'arrow-up-right')}</button></div></div></article>`;
}

function compactExchange(exchange) {
  const skill = skillById(exchange.skillId);
  return `<div class="compact-exchange">${avatar(exchange.initials, exchange.avatar)}<div class="compact-info"><strong>${safe(skill?.title || 'Skill exchange')}</strong><span>with ${safe(exchange.partner)} · ${safe(exchange.date)}</span></div><span class="status ${exchange.status}">${safe(exchange.status)}</span></div>`;
}

function filteredSkills() {
  const query = state.query.trim().toLowerCase();
  const available = state.role === 'student' ? activeSkills() : state.skills.filter(skill => skill.status !== 'archived');
  return available.filter(skill =>
    (state.category === 'All skills' || skill.category === state.category) &&
    (state.type === 'all' || skill.type === state.type) &&
    (!query || `${skill.title} ${skill.category} ${skill.author} ${skill.description}`.toLowerCase().includes(query))
  );
}

function discoverPage() {
  return `${pageHeader('EXPLORE THE COMMUNITY', 'Find something <em>new.</em>', 'Browse skills from students around you. Every exchange starts with a hello.', state.role === 'student' ? `<button class="button button-dark header-action" data-action="open-skill">${icon('plus')} Post a skill</button>` : '')}
    <div class="discover-toolbar"><label class="search-field">${icon('magnifying-glass')}<input id="skill-search" type="search" placeholder="Search skills, people, or interests" value="${safe(state.query)}" aria-label="Search skill listings"></label><div class="segmented" role="group" aria-label="Listing type">${[['all','All'],['offer','Offers'],['request','Requests']].map(([value,label]) => `<button class="${state.type === value ? 'selected' : ''}" data-action="set-type" data-type="${value}">${label}</button>`).join('')}</div></div>
    <div class="category-row" aria-label="Skill categories">${categories.map(category => `<button class="category-chip ${state.category === category ? 'selected' : ''}" data-action="set-category" data-category="${safe(category)}">${safe(category)}</button>`).join('')}</div>
    <div class="list-heading"><h2>Explore listings</h2><span id="skill-count">${filteredSkills().length} skills found</span></div><div id="skill-results" class="browse-grid">${skillResults()}</div>`;
}

function skillResults() {
  const skills = filteredSkills();
  return skills.length ? skills.map(skill => `<article class="browse-card">
    <div class="browse-card-top"><div class="browse-icon tone-${safe(skill.avatar)}">${icon(skill.icon)}</div>${skill.status === 'hidden' ? '<span class="status cancelled">Hidden</span>' : `<span class="type-badge ${skill.type}">${skill.type === 'offer' ? 'Offering' : 'Wanted'}</span>`}</div>
    <div class="browse-category">${safe(skill.category)}</div><h3>${safe(skill.title)}</h3><p>${safe(skill.description)}</p>
    <div class="browse-footer"><div class="person">${avatar(skill.initials, skill.avatar)}<span><strong>${safe(skill.author)}</strong><small>${safe(skill.posted)}</small></span></div>
      <div class="browse-actions">${state.role === 'student' && !skill.own ? `<button class="report-button" data-action="open-report" data-id="${skill.id}" aria-label="Report ${safe(skill.title)}" title="Report listing">${icon('flag')}</button>` : ''}
      <button class="round-link" data-action="${skill.own && state.role === 'student' ? 'open-edit' : state.role === 'student' ? 'open-request' : 'toggle-listing'}" data-id="${skill.id}" aria-label="${state.role === 'student' ? skill.own ? 'Edit' : 'Request exchange for' : skill.status === 'hidden' ? 'Restore' : 'Hide'} ${safe(skill.title)}">${icon(state.role === 'student' ? skill.own ? 'pencil-simple' : 'arrow-up-right' : skill.status === 'hidden' ? 'eye' : 'eye-slash')}</button></div></div></article>`).join('') : `<div class="empty-state">${icon('magnifying-glass')}<h3>No skills found</h3><p>Try another search or choose a different category.</p><button class="button button-dark" data-action="clear-filters">Clear filters</button></div>`;
}

function mySkillsPage() {
  const mine = state.skills.filter(skill => skill.own && (state.myFilter === 'all' || skill.type === state.myFilter));
  return `${pageHeader('YOUR CONTRIBUTIONS', 'My <em>skills.</em>', 'Show what you can teach, or share what you are curious to learn.', `<button class="button button-dark header-action" data-action="open-skill">${icon('plus')} Add a skill</button>`)}
    <div class="stat-strip"><div><strong>${state.skills.filter(skill => skill.own && skill.type === 'offer').length}</strong><span>Skills offered</span></div><div><strong>${state.skills.filter(skill => skill.own && skill.type === 'request').length}</strong><span>Learning goals</span></div><div><strong>${state.exchanges.filter(exchange => exchange.status === 'completed').length}</strong><span>Exchanges completed</span></div></div>
    <div class="list-heading"><h2>Your listings</h2><div class="segmented compact">${[['all','All'],['offer','Offering'],['request','Learning']].map(([value,label]) => `<button class="${state.myFilter === value ? 'selected' : ''}" data-action="set-my-filter" data-filter="${value}">${label}</button>`).join('')}</div></div>
    <div class="my-skill-list">${mine.length ? mine.map(skill => `<article class="my-skill-row"><div class="browse-icon tone-${safe(skill.avatar)}">${icon(skill.icon)}</div><div class="my-skill-details"><div><span class="type-badge ${skill.type}">${skill.type === 'offer' ? 'Offering' : 'Learning'}</span><span class="category-label">${safe(skill.category)}</span></div><h3>${safe(skill.title)}</h3><p>${safe(skill.description)}</p></div><div class="row-actions"><span class="status ${skill.status === 'active' ? 'accepted' : 'cancelled'}">${safe(skill.status)}</span><button class="icon-button" data-action="open-edit" data-id="${skill.id}" aria-label="Edit ${safe(skill.title)}">${icon('pencil-simple')}</button><button class="icon-button" data-action="delete-skill" data-id="${skill.id}" aria-label="Remove ${safe(skill.title)}">${icon('trash')}</button></div></article>`).join('') : `<div class="empty-state">${icon('books')}<h3>Nothing here yet</h3><p>Add a skill to get started.</p><button class="button button-dark" data-action="open-skill">Add a skill</button></div>`}</div>`;
}

function exchangesPage() {
  const list = state.exchanges.filter(exchange => state.exchangeFilter === 'all' || exchange.status === state.exchangeFilter);
  return `${pageHeader('LEARN TOGETHER', 'Your <em>exchanges.</em>', 'Keep track of the connections you have made and the skills you are sharing.')}
    ${exchangeSummary()}
    <div class="list-heading"><h2>Exchange activity</h2><div class="segmented compact">${[['all','All'],['pending','Pending'],['accepted','Accepted'],['completed','Completed']].map(([value,label]) => `<button class="${state.exchangeFilter === value ? 'selected' : ''}" data-action="set-exchange-filter" data-filter="${value}">${label}</button>`).join('')}</div></div>
    <div class="exchange-list">${list.length ? list.map(exchange => exchangeCard(exchange)).join('') : `<div class="empty-state">${icon('arrows-left-right')}<h3>No exchanges here</h3><p>Explore skills and start a new connection.</p><button class="button button-dark" data-action="navigate" data-page="discover">Explore skills</button></div>`}</div>`;
}

function exchangeCard(exchange) {
  const skill = skillById(exchange.skillId);
  const activeSession = state.sessions.find(session => session.exchangeId === exchange.id && ['proposed', 'confirmed'].includes(session.status));
  const hasChat = state.messages.some(message => message.exchangeId === exchange.id);
  const reviewed = state.reviews.some(review => review.exchangeId === exchange.id && review.reviewerId === state.userId);
  const featureActions = `${exchange.status === 'accepted' || hasChat ? `<button class="button button-outline" data-action="open-chat" data-id="${exchange.id}">${icon('chat')} Chat</button>` : ''}
    ${exchange.status === 'accepted' ? `<button class="button button-outline" data-action="${activeSession ? 'navigate' : 'open-session'}" ${activeSession ? 'data-page="calendar"' : `data-id="${exchange.id}" data-scope="exchange"`}>${icon('calendar')} ${activeSession ? 'View session' : 'Plan session'}</button>` : ''}
    ${exchange.status === 'completed' && !reviewed ? `<button class="button button-outline" data-action="open-review" data-id="${exchange.id}">${icon('star')} Leave review</button>` : ''}
    ${exchange.status === 'completed' && reviewed ? '<span class="feature-note">Your review is in</span>' : ''}`;
  const statusActions = exchange.status === 'pending' && exchange.direction === 'incoming' ? `<button class="button button-orange" data-action="exchange-status" data-status="accepted" data-id="${exchange.id}">Accept ${icon('check')}</button><button class="button button-outline" data-action="exchange-status" data-status="rejected" data-id="${exchange.id}">Decline</button>` : exchange.status === 'pending' ? `<button class="button button-outline" data-action="exchange-status" data-status="cancelled" data-id="${exchange.id}">Cancel request</button>` : exchange.status === 'accepted' ? `<button class="button button-orange" data-action="exchange-status" data-status="completed" data-id="${exchange.id}">Mark completed ${icon('check')}</button><button class="button button-outline" data-action="exchange-status" data-status="cancelled" data-id="${exchange.id}">Cancel</button>` : `<span class="finished-label">${icon('check-circle')} ${exchange.status === 'completed' ? 'Exchange completed' : 'Request closed'}</span>`;
  return `<article class="exchange-card"><div class="exchange-card-main"><div class="exchange-card-head"><span class="type-badge ${exchange.direction === 'incoming' ? 'request' : 'offer'}">${exchange.direction === 'incoming' ? 'Incoming request' : 'You requested'}</span><span class="status ${exchange.status}">${safe(exchange.status)}</span></div><h3>${safe(skill?.title || 'Skill exchange')}</h3><p class="exchange-message">“${safe(exchange.message)}”</p>${exchangeOfferLine(exchange)}<div class="exchange-person">${avatar(exchange.initials, exchange.avatar)}<span><strong>${safe(exchange.partner)}</strong><small>${safe(exchange.date)}</small></span></div></div><div class="exchange-actions">${statusActions}<div class="exchange-feature-actions">${featureActions}</div></div></article>`;
}

function exchangeSummary() {
  const count = status => state.exchanges.filter(item => item.status === status).length;
  return `<div class="exchange-summary"><div class="summary-tile"><span class="summary-icon orange">${icon('hourglass')}</span><strong>${count('pending')}</strong><span>Pending</span></div><div class="summary-tile"><span class="summary-icon black">${icon('arrows-left-right')}</span><strong>${count('accepted')}</strong><span>In progress</span></div><div class="summary-tile"><span class="summary-icon cream">${icon('check-circle')}</span><strong>${count('completed')}</strong><span>Completed</span></div></div>`;
}

function exchangeOfferLine(exchange) {
  const offered = exchange.offeredSkillId ? skillById(exchange.offeredSkillId) : null;
  if (!offered) return '';
  return `<p class="exchange-offer">${icon('arrows-left-right')} ${exchange.direction === 'incoming' ? 'They offer' : 'You offer'}: <strong>${safe(offered.title)}</strong></p>`;
}

function staffExchangesPage() {
  const list = state.exchanges.filter(exchange => state.exchangeFilter === 'all' || exchange.status === state.exchangeFilter);
  return `${pageHeader('ACTIVITY MONITOR', 'Exchange <em>records.</em>', 'A read-only view of every exchange across the community.')}
    ${exchangeSummary()}
    <div class="list-heading"><h2>All exchanges</h2><div class="segmented compact">${[['all','All'],['pending','Pending'],['accepted','Accepted'],['completed','Completed']].map(([value,label]) => `<button class="${state.exchangeFilter === value ? 'selected' : ''}" data-action="set-exchange-filter" data-filter="${value}">${label}</button>`).join('')}</div></div>
    <div class="exchange-list">${list.length ? list.map(staffExchangeCard).join('') : `<div class="empty-state">${icon('arrows-left-right')}<h3>No exchanges here</h3><p>Nothing matches this filter yet.</p></div>`}</div>`;
}

function staffExchangeCard(exchange) {
  const skill = skillById(exchange.skillId);
  const offered = exchange.offeredSkillId ? skillById(exchange.offeredSkillId) : null;
  return `<article class="exchange-card"><div class="exchange-card-main"><div class="exchange-card-head"><span class="status ${exchange.status}">${safe(exchange.status)}</span><small class="exchange-date">${safe(exchange.date)}</small></div><h3>${safe(skill?.title || 'Skill exchange')}</h3><p class="exchange-route">${safe(exchange.sender)} ${icon('arrow-right')} ${safe(exchange.receiver)}</p>${offered ? `<p class="exchange-offer">${icon('arrows-left-right')} In return: <strong>${safe(offered.title)}</strong></p>` : ''}<p class="exchange-message">“${safe(exchange.message)}”</p></div></article>`;
}

function profilePage() {
  return `${pageHeader('ALL ABOUT YOU', 'Your <em>profile.</em>', 'Let other students know who you are and what makes you curious.')}
    <div class="profile-grid"><div class="profile-intro"><div class="profile-cover"><span class="profile-cover-spark">✳</span></div><div class="profile-intro-body">${avatar(initialsOf(state.profile.name), 'orange', 'profile-avatar')}<h2>${safe(state.profile.name)}</h2><p>${safe(state.profile.course)} · ${safe(state.profile.year)}</p><span class="profile-tag">${icon('seal-check', true)} Student member</span><div class="profile-divider"></div><p class="profile-bio">${safe(state.profile.bio)}</p></div></div><div class="panel profile-form-panel"><div class="panel-title"><div><p class="eyebrow">MAKE IT YOURS</p><h2>Edit profile</h2></div>${icon('pencil-simple')}</div><form id="profile-form" class="form-grid"><label>Full name<input name="name" value="${safe(state.profile.name)}" required maxlength="100"></label><label>Course<input name="course" value="${safe(state.profile.course)}" required maxlength="100"></label><div class="field"><span>Year level</span>${selectField({ name: 'year', value: state.profile.year, options: ['1st year', '2nd year', '3rd year', '4th year', '5th year'].map(year => ({ value: year, label: year })) })}</div><label class="wide">About me<textarea name="bio" rows="5" maxlength="350">${safe(state.profile.bio)}</textarea></label><button class="button button-dark form-submit" type="submit">Save changes ${icon('arrow-up-right')}</button></form></div></div>${profileReviewsSection()}`;
}

function profileReviewsSection() {
  const received = state.reviews.filter(review => review.revieweeId === state.userId);
  const average = received.length ? (received.reduce((total, review) => total + review.rating, 0) / received.length).toFixed(1) : '—';
  return `<section class="section-block"><div class="section-heading"><div><p class="eyebrow">KIND WORDS</p><h2>Reviews from partners</h2></div><span class="rating-summary">${icon('star', true)} ${average} <small>from ${received.length} review${received.length === 1 ? '' : 's'}</small></span></div><div class="review-grid">${received.length ? received.map(review => `<article class="panel review-card"><div class="review-stars" aria-label="${review.rating} out of 5 stars">${'★'.repeat(review.rating)}${'☆'.repeat(5 - review.rating)}</div><p>“${safe(review.comment || 'A great learning exchange.')}”</p><div class="person">${avatar(initialsOf(review.reviewer), 'peach')}<span><strong>${safe(review.reviewer)}</strong><small>${dateLabel(review.createdAt)}</small></span></div></article>`).join('') : '<div class="empty-state">No reviews yet. Reviews are optional after a completed exchange.</div>'}</div></section>`;
}

function staffDashboard() {
  const isAdmin = state.role === 'admin';
  const pendingReports = state.stats.pending_reports;
  return `${pageHeader(isAdmin ? 'ADMIN OVERVIEW' : 'MODERATOR OVERVIEW', `Good morning,<br><em>${safe(state.profile.name.split(' ')[0])}.</em>`, isAdmin ? 'A clear view of the people and activity across SkillSwap.' : 'Keep the student community safe and welcoming.')}
    <div class="staff-hero"><div><span class="hero-eyebrow">COMMUNITY AT A GLANCE</span><h2>${isAdmin ? 'A better campus, together.' : 'Make space for good exchanges.'}</h2><p>${isAdmin ? 'Explore accounts, listings, and exchange activity from one place.' : 'Review reported listings and help the community stay on track.'}</p><button class="button button-white" data-action="navigate" data-page="${isAdmin ? 'admin' : 'moderation'}">${isAdmin ? 'Manage accounts' : 'Review reports'} ${icon('arrow-up-right')}</button></div><span class="staff-hero-art" aria-hidden="true">${icon(isAdmin ? 'users-three' : 'shield-check')}</span></div>
    <div class="staff-stats"><div class="staff-stat"><span>${icon('users-three')}</span><strong>${state.stats.users}</strong><small>Registered users</small></div><div class="staff-stat"><span>${icon('stack')}</span><strong>${state.stats.skills}</strong><small>Active listings</small></div><div class="staff-stat"><span>${icon('arrows-left-right')}</span><strong>${state.stats.exchanges}</strong><small>Exchanges</small></div><div class="staff-stat"><span>${icon('flag')}</span><strong>${pendingReports}</strong><small>Open reports</small></div></div>
    <div class="section-heading staff-section"><div><p class="eyebrow">NEEDS ATTENTION</p><h2>Recent reports</h2></div><button class="text-link" data-action="navigate" data-page="moderation">Review all ${icon('arrow-right')}</button></div><div class="report-list">${state.reports.filter(report => report.status === 'pending').slice(0, 2).map(reportCard).join('') || `<div class="empty-state">${icon('check-circle')}<h3>All caught up</h3><p>There are no pending reports.</p></div>`}</div>`;
}

function moderationPage() {
  return `${pageHeader('COMMUNITY CARE', 'Moderation <em>queue.</em>', 'Review reports and manage listings that need attention.')}
    <div class="staff-stats small"><div class="staff-stat"><span>${icon('flag')}</span><strong>${state.reports.filter(report => report.status === 'pending').length}</strong><small>Pending reports</small></div><div class="staff-stat"><span>${icon('eye-slash')}</span><strong>${state.skills.filter(skill => skill.status === 'hidden').length}</strong><small>Hidden listings</small></div><div class="staff-stat"><span>${icon('check-circle')}</span><strong>${state.reports.filter(report => report.status !== 'pending').length}</strong><small>Reviewed reports</small></div></div>
    <div class="list-heading"><h2>Reported listings</h2><span>${state.reports.length} total</span></div><div class="report-list">${state.reports.map(reportCard).join('') || `<div class="empty-state"><h3>No reports yet</h3></div>`}</div>`;
}

function reportCard(report) {
  const skill = skillById(report.skillId);
  return `<article class="report-card"><span class="report-symbol">${icon('flag')}</span><div class="report-content"><div class="report-top"><span class="status ${report.status === 'pending' ? 'pending' : 'completed'}">${safe(report.status)}</span><small>${safe(report.date)}</small></div><h3>${safe(skill?.title || 'Removed listing')}</h3><p>${safe(report.reason)}</p><small>Reported by ${safe(report.reporter)} · ${safe(skill?.author || 'Unknown')}</small></div><div class="report-actions">${report.status === 'pending' ? `<button class="button button-dark" data-action="report-status" data-id="${report.id}" data-status="resolved">Resolve</button><button class="button button-outline" data-action="report-status" data-id="${report.id}" data-status="dismissed">Dismiss</button>` : `<span class="finished-label">${icon('check-circle')} Reviewed</span>`}${skill ? `<button class="text-link subtle" data-action="toggle-listing" data-id="${skill.id}">${skill.status === 'hidden' ? 'Restore listing' : 'Hide listing'}</button>` : ''}</div></article>`;
}

function adminPage() {
  return `${pageHeader('PEOPLE & PERMISSIONS', 'Manage <em>accounts.</em>', 'A simple overview of the people in the SkillSwap community.')}
    <div class="staff-stats small"><div class="staff-stat"><span>${icon('users-three')}</span><strong>${state.users.length}</strong><small>Total accounts</small></div><div class="staff-stat"><span>${icon('graduation-cap')}</span><strong>${state.users.filter(user => user.role === 'student').length}</strong><small>Students</small></div><div class="staff-stat"><span>${icon('shield-check')}</span><strong>${state.users.filter(user => user.role === 'moderator').length}</strong><small>Moderators</small></div></div>
    <div class="list-heading"><h2>All accounts</h2><span>${state.users.length} people</span></div><div class="users-table-wrap"><table class="users-table"><thead><tr><th>Person</th><th>Role</th><th>Status</th><th>Action</th></tr></thead><tbody>${state.users.map(user => `<tr><td><div class="person">${avatar(user.initials, user.avatar)}<span><strong>${safe(user.name)}</strong><small>${safe(user.email)}</small></span></div></td><td>${selectField({ name: 'user-role', value: user.role, kind: 'user-role', userId: user.id, extra: 'table-cselect', options: [['student', 'Student'], ['moderator', 'Moderator'], ['admin', 'Admin']].map(([value, label]) => ({ value, label })) })}</td><td><span class="status ${user.active ? 'accepted' : 'cancelled'}">${user.active ? 'Active' : 'Inactive'}</span></td><td><button class="text-link subtle" data-action="toggle-user" data-id="${user.id}">${user.active ? 'Deactivate' : 'Activate'}</button></td></tr>`).join('')}</tbody></table></div>`;
}

function visibleSessions() {
  if (state.role !== 'student') return state.sessions;
  return state.sessions.filter(session => (session.exchangeId && state.exchanges.some(exchange => exchange.id === session.exchangeId)) || (session.groupId && groupById(session.groupId)?.memberIds.includes(state.userId)));
}

function sessionTitle(session) {
  return session.groupId ? groupById(session.groupId)?.title || 'Study circle' : skillById(state.exchanges.find(exchange => exchange.id === session.exchangeId)?.skillId)?.title || 'Skill exchange';
}

function sessionCard(session) {
  const group = session.groupId ? groupById(session.groupId) : null;
  const exchange = session.exchangeId ? state.exchanges.find(item => item.id === session.exchangeId) : null;
  const mine = session.proposedById === state.userId;
  const canConfirm = state.role === 'student' && session.status === 'proposed' && (group ? group.status === 'open' && group.hostId === state.userId : exchange?.status === 'accepted' && !mine);
  const canManage = state.role === 'student' && (group ? group.status === 'open' && group.hostId === state.userId : exchange?.status === 'accepted');
  const actions = session.status === 'proposed' ? canConfirm ? `<button class="button button-orange" data-action="session-status" data-id="${session.id}" data-status="confirmed">Confirm</button>${!mine ? `<button class="button button-outline" data-action="open-session" data-session-id="${session.id}">Suggest another time</button>` : ''}<button class="text-link subtle" data-action="session-status" data-id="${session.id}" data-status="cancelled">${mine ? 'Cancel' : 'Decline'}</button>` : mine ? `<button class="button button-outline" data-action="session-status" data-id="${session.id}" data-status="cancelled">Cancel proposal</button>` : '' : session.status === 'confirmed' && canManage ? `${new Date(session.endAt) <= new Date() ? `<button class="button button-orange" data-action="session-status" data-id="${session.id}" data-status="completed">Mark completed</button>` : ''}<button class="button button-outline" data-action="session-status" data-id="${session.id}" data-status="cancelled">Cancel</button>` : '';
  return `<article class="session-card"><div class="session-date"><strong>${new Date(session.startAt).toLocaleDateString('en-US', { day: 'numeric' })}</strong><span>${new Date(session.startAt).toLocaleDateString('en-US', { month: 'short' })}</span></div><div class="session-details"><div class="session-top"><span class="type-badge ${group ? 'request' : 'offer'}">${group ? 'Study circle' : '1:1 exchange'}</span><span class="status ${session.status === 'confirmed' ? 'accepted' : session.status === 'proposed' ? 'pending' : session.status}">${session.status === 'proposed' ? 'Awaiting confirmation' : safe(session.status)}</span></div><h3>${safe(sessionTitle(session))}</h3><p>${icon('clock')} ${dateLabel(session.startAt)} – ${new Date(session.endAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })} <span>·</span> ${icon('pin')} ${safe(session.mode === 'online' ? 'Online' : session.location || 'In person')}</p><small>${session.status === 'proposed' ? `Proposed by ${safe(session.proposedBy)}` : safe(session.location || '')}</small></div>${actions ? `<div class="session-actions">${actions}</div>` : ''}</article>`;
}

function calendarPage() {
  const sessions = visibleSessions();
  const upcoming = sessions.filter(session => ['proposed', 'confirmed'].includes(session.status)).sort((a, b) => new Date(a.startAt) - new Date(b.startAt));
  const history = sessions.filter(session => ['completed', 'cancelled'].includes(session.status)).sort((a, b) => new Date(b.startAt) - new Date(a.startAt));
  return `${pageHeader('MAKE TIME TO LEARN', 'Your <em>calendar.</em>', 'Plan a one-to-one exchange or meet with your study circle.', state.role === 'student' ? `<button class="button button-dark header-action" data-action="navigate" data-page="exchanges">Plan from an exchange ${icon('arrow-up-right')}</button>` : '')}
    <div class="calendar-intro"><div>${icon('calendar')}<span><strong>Good learning starts with a time to meet.</strong><small>Propose a slot, then wait for your partner or circle host to confirm it.</small></span></div><strong>${upcoming.filter(session => session.status === 'confirmed').length} confirmed</strong></div>
    <div class="list-heading"><h2>Upcoming sessions</h2><span>${upcoming.length} scheduled or proposed</span></div><div class="session-list">${upcoming.length ? upcoming.map(sessionCard).join('') : `<div class="empty-state">${icon('calendar')}<h3>Nothing on the calendar yet</h3><p>Open an accepted exchange or a study circle to propose a session.</p></div>`}</div>
    <div class="list-heading section-block"><h2>Past sessions</h2></div><div class="session-list">${history.length ? history.map(sessionCard).join('') : '<div class="empty-state"><h3>No past sessions yet</h3></div>'}</div>`;
}

function groupCard(group) {
  const joined = group.memberIds.includes(state.userId);
  const full = group.members.length >= group.capacity;
  return `<article class="circle-card"><div class="circle-card-top"><span class="circle-icon tone-${safe(group.category === 'Design' ? 'lavender' : group.category === 'Mathematics' ? 'yellow' : 'peach')}">${icon(categoryIcon(group.category))}</span><span class="status ${group.status === 'open' && !full ? 'accepted' : 'cancelled'}">${safe(group.status === 'open' && full ? 'full' : group.status)}</span></div><span class="browse-category">${safe(group.category)}</span><h3>${safe(group.title)}</h3><p>${safe(group.description)}</p><div class="circle-meta">${icon('users-three')} ${group.members.length}/${group.capacity} members <span>·</span> Hosted by ${safe(group.host)}</div><div class="circle-card-footer"><span>${joined ? 'You are a member' : full ? 'Circle is full' : 'A seat is open'}</span><button class="round-link" data-action="open-group" data-id="${group.id}" aria-label="View ${safe(group.title)}">${icon('arrow-up-right')}</button></div></article>`;
}

function messageBubble(message) {
  const mine = message.senderId === state.userId;
  return `<div class="message-row ${mine ? 'mine' : ''}">${!mine ? avatar(initialsOf(message.sender), 'lavender') : ''}<div class="message-bubble"><strong>${safe(message.sender)}</strong><p>${safe(message.body)}</p><small>${new Date(message.createdAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</small></div></div>`;
}

function peoplePage() {
  return `${pageHeader('FIND A STUDENT', 'Meet <em>people.</em>', 'Search students by name and explore what they share.')}
    <div class="people-toolbar"><label class="search-field people-search">${icon('magnifying-glass')}<input id="people-search" type="search" value="${safe(state.peopleQuery)}" placeholder="Search by name" aria-label="Search students by name"></label>
    <label class="people-filter">Year<select id="people-year" aria-label="Filter students by year"><option value="">All years</option>${state.peopleYears.map(year => `<option value="${year}" ${String(year) === state.peopleYear ? 'selected' : ''}>${yearLabel(year)}</option>`).join('')}</select></label>
    <label class="people-filter">Course<select id="people-course" aria-label="Filter students by course"><option value="">All courses</option>${state.peopleCourses.map(course => `<option value="${safe(course)}" ${course === state.peopleCourse ? 'selected' : ''}>${safe(course)}</option>`).join('')}</select></label></div>
    <div class="list-heading"><h2>Students</h2><span id="people-count">${state.people.length} found</span></div>
    <div id="people-results" class="people-grid">${peopleResults()}</div>`;
}

function peopleResults() {
  return state.people.length ? state.people.map(person => `<article class="person-card">${avatar(initialsOf(person.name), avatarTone(person.id))}<div><h3>${safe(person.name)}</h3><p>${safe(person.course || 'Student')}${person.year ? ` · ${yearLabel(person.year)}` : ''}</p><small>${person.listingCount} active listing${person.listingCount === 1 ? '' : 's'}</small></div><button class="button button-outline" data-action="person-skills" data-name="${safe(person.name)}">View skills ${icon('arrow-right')}</button></article>`).join('') : '<div class="empty-state"><h3>No students found</h3><p>Try another name.</p></div>';
}

function conversations() {
  const byPartner = new Map();
  for (const exchange of state.exchanges.filter(item => ['accepted', 'completed', 'cancelled'].includes(item.status))) {
    const existing = byPartner.get(exchange.partnerId) || { id: exchange.partnerId, name: exchange.partner, avatar: exchange.avatar, initials: exchange.initials, exchanges: [] };
    existing.exchanges.push(exchange);
    byPartner.set(exchange.partnerId, existing);
  }
  return [...byPartner.values()].map(person => {
    const ids = new Set(person.exchanges.map(exchange => exchange.id));
    person.messages = state.messages.filter(message => ids.has(message.exchangeId));
    person.activeExchange = person.exchanges.find(exchange => exchange.status === 'accepted');
    person.latest = person.messages.at(-1);
    return person;
  }).sort((a, b) => new Date(b.latest?.createdAt || 0) - new Date(a.latest?.createdAt || 0));
}

function messagesPage() {
  const list = conversations();
  const selected = list.find(item => item.id === state.selectedConversationId) || list[0];
  if (selected && state.selectedConversationId !== selected.id) state.selectedConversationId = selected.id;
  return `${pageHeader('STAY CONNECTED', 'Your <em>messages.</em>', 'All your exchange partners and conversations in one place.')}
    <div class="inbox-layout"><aside class="inbox-contacts" aria-label="Conversations">${list.length ? list.map(person => `<button class="inbox-contact ${person.id === selected.id ? 'active' : ''}" data-action="select-conversation" data-id="${person.id}">${avatar(person.initials, person.avatar)}<span><strong>${safe(person.name)}</strong><small>${safe(person.latest?.body || (person.activeExchange ? 'Start a conversation' : 'No messages yet'))}</small></span>${person.latest ? `<time>${new Date(person.latest.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</time>` : ''}</button>`).join('') : '<div class="empty-state"><h3>No connections yet</h3><p>Accepted exchanges will appear here.</p><button class="button button-dark" data-action="navigate" data-page="discover">Explore skills</button></div>'}</aside>
    <section class="inbox-thread">${selected ? `<div class="inbox-thread-head">${avatar(selected.initials, selected.avatar)}<div><h2>${safe(selected.name)}</h2><small>${selected.activeExchange ? 'Active exchange' : 'Past exchange'}</small></div></div><div class="message-list inbox-messages" id="conversation-messages">${selected.messages.length ? selected.messages.map(messageBubble).join('') : '<div class="empty-state">Say hello to start the conversation.</div>'}</div>${selected.activeExchange ? `<form id="conversation-message-form" class="chat-form"><input type="hidden" name="exchangeId" value="${selected.activeExchange.id}"><input name="body" maxlength="500" required value="${safe(state.chatDrafts[selected.id] || '')}" placeholder="Write a message" aria-label="Message ${safe(selected.name)}"><button class="button button-orange" type="submit" aria-label="Send message">${icon('send')}</button></form>` : '<p class="feature-note">This conversation is read-only.</p>'}` : '<div class="empty-state"><h3>Select a conversation</h3></div>'}</section></div>`;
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

function expansionModalMarkup(modal) {
  let body = '';
  let label = '';
  let wide = false;
  if (modal.kind === 'chat') {
    const exchange = state.exchanges.find(item => item.id === modal.id);
    const messages = state.messages.filter(message => message.exchangeId === modal.id);
    const writable = exchange?.status === 'accepted';
    label = 'Exchange chat';
    wide = true;
    body = `<div class="modal-head"><span class="modal-icon">${icon('chat')}</span><button class="modal-close" data-action="close-modal" aria-label="Close dialog">${icon('x')}</button></div><h2>Chat with ${safe(exchange?.partner || 'your partner')}</h2><p class="modal-description">${safe(skillById(exchange?.skillId)?.title || 'Skill exchange')} · ${writable ? 'Make your plans together.' : 'This conversation is read-only.'}</p><div class="message-list modal-messages">${messages.length ? messages.map(messageBubble).join('') : '<div class="empty-state">Say hello to start the conversation.</div>'}</div>${writable ? `<form id="exchange-message-form" class="chat-form"><input type="hidden" name="exchangeId" value="${exchange.id}"><input name="body" maxlength="500" required placeholder="Write a message" aria-label="Message your exchange partner"><button class="button button-orange" type="submit" aria-label="Send message">${icon('send')}</button></form>` : '<p class="feature-note">Chat history stays available after an exchange ends.</p>'}`;
  } else if (modal.kind === 'review') {
    const exchange = state.exchanges.find(item => item.id === modal.id);
    label = 'Leave a review';
    body = `<div class="modal-head"><span class="modal-icon">${icon('star')}</span><button class="modal-close" data-action="close-modal" aria-label="Close dialog">${icon('x')}</button></div><h2>How was the exchange?</h2><p class="modal-description">A review for <strong>${safe(exchange?.partner || 'your partner')}</strong> is optional and can be left after completion.</p><form id="review-form" class="modal-form"><input type="hidden" name="exchangeId" value="${exchange?.id || ''}"><div class="field"><span>Your rating</span>${selectField({ name: 'rating', value: '5', options: [5, 4, 3, 2, 1].map(rating => ({ value: String(rating), label: `${'★'.repeat(rating)} ${rating} star${rating === 1 ? '' : 's'}` })) })}</div><label>Your note (optional)<textarea name="comment" rows="4" maxlength="300" placeholder="What did you enjoy learning together?"></textarea></label><button class="button button-orange modal-submit" type="submit">Post review ${icon('arrow-up-right')}</button></form>`;
  } else if (modal.kind === 'session') {
    const session = modal.sessionId ? sessionById(modal.sessionId) : null;
    const scopeName = session ? sessionTitle(session) : modal.scope === 'group' ? groupById(modal.id)?.title : skillById(state.exchanges.find(exchange => exchange.id === modal.id)?.skillId)?.title;
    label = 'Plan a session';
    body = `<div class="modal-head"><span class="modal-icon">${icon('calendar')}</span><button class="modal-close" data-action="close-modal" aria-label="Close dialog">${icon('x')}</button></div><h2>${session ? 'Suggest another time' : 'Plan a session'}</h2><p class="modal-description">${safe(scopeName || 'Learning session')} · The other participant or circle host will confirm your proposal.</p><form id="session-form" class="modal-form"><input type="hidden" name="scope" value="${session ? session.groupId ? 'group' : 'exchange' : safe(modal.scope)}"><input type="hidden" name="scopeId" value="${session ? session.groupId || session.exchangeId : modal.id}"><input type="hidden" name="sessionId" value="${session?.id || ''}"><div class="form-two"><label>Starts<input name="startAt" type="datetime-local" required value="${localInputDate(session?.startAt || demoDate(2, 14))}"></label><label>Ends<input name="endAt" type="datetime-local" required value="${localInputDate(session?.endAt || demoDate(2, 15))}"></label></div><div class="field"><span>Meet-up type</span>${selectField({ name: 'mode', value: session?.mode || 'in_person', options: [{ value: 'in_person', label: 'In person' }, { value: 'online', label: 'Online' }] })}</div><label>Room or meeting link<input name="location" maxlength="150" placeholder="e.g. Library room 4" value="${safe(session?.location || '')}"></label><button class="button button-orange modal-submit" type="submit">${session ? 'Send new proposal' : 'Propose session'} ${icon('arrow-up-right')}</button></form>`;
  } else if (modal.kind === 'group-create') {
    label = 'Create a study circle';
    body = `<div class="modal-head"><span class="modal-icon">${icon('users-three')}</span><button class="modal-close" data-action="close-modal" aria-label="Close dialog">${icon('x')}</button></div><h2>Start a study circle</h2><p class="modal-description">Bring a few curious students together around one topic. You will be the host.</p><form id="group-form" class="modal-form"><label>Circle name<input name="title" required maxlength="100" placeholder="e.g. Weekend makers lab"></label><div class="form-two"><div class="field"><span>Category</span>${selectField({ name: 'category', value: 'Programming', options: categories.slice(1).map(category => ({ value: category, label: category })) })}</div><label>Capacity (including you)<input name="capacity" type="number" min="2" max="20" value="6" required></label></div><label>What will your circle explore?<textarea name="description" required maxlength="300" rows="4" placeholder="Tell students what to expect"></textarea></label><button class="button button-orange modal-submit" type="submit">Create circle ${icon('arrow-up-right')}</button></form>`;
  }
  return `<div class="modal-backdrop" data-action="close-modal"><div class="modal-dialog ${wide ? 'modal-wide' : ''}" role="dialog" aria-modal="true" aria-label="${label}">${body}</div></div>`;
}

function modalMarkup() {
  const modal = state.modal;
  if (['chat', 'review', 'session', 'group-create'].includes(modal.kind)) return expansionModalMarkup(modal);
  let body = '';
  if (modal.kind === 'skill') {
    const skill = modal.id ? skillById(modal.id) : null;
    body = `<div class="modal-head"><span class="modal-icon">${icon(skill ? 'pencil-simple' : 'plus')}</span><button class="modal-close" data-action="close-modal" aria-label="Close dialog">${icon('x')}</button></div><h2>${skill ? 'Edit your skill' : 'Share a skill'}</h2><p class="modal-description">${skill ? 'Update the details students will see.' : 'Tell the community what you can teach or what you want to learn.'}</p><form id="skill-form" class="modal-form"><input type="hidden" name="id" value="${skill?.id || ''}"><label>What is the skill?<input name="title" required maxlength="100" placeholder="e.g. Web design basics" value="${safe(skill?.title || '')}"></label><div class="form-two"><div class="field"><span>Category</span>${selectField({ name: 'category', value: skill?.category || categories[1], options: categories.slice(1).map(category => ({ value: category, label: category })) })}</div><div class="field"><span>Listing type</span>${selectField({ name: 'type', value: skill?.type || 'offer', options: [{ value: 'offer', label: 'I can teach this' }, { value: 'request', label: 'I want to learn this' }] })}</div></div><label>Tell us more<textarea name="description" required maxlength="300" rows="4" placeholder="What would a session together look like?">${safe(skill?.description || '')}</textarea></label><button class="button button-orange modal-submit" type="submit">${skill ? 'Save changes' : 'Publish listing'} ${icon('arrow-up-right')}</button></form>`;
  } else if (modal.kind === 'request') {
    const skill = skillById(modal.id);
    body = `<div class="modal-head"><span class="modal-icon">${icon('arrows-left-right')}</span><button class="modal-close" data-action="close-modal" aria-label="Close dialog">${icon('x')}</button></div><h2>${skill?.type === 'request' ? 'Offer your help' : 'Start an exchange'}</h2><p class="modal-description">Send ${safe(skill?.author || 'this student')} a note about <strong>${safe(skill?.title || 'this skill')}</strong>.</p><form id="request-form" class="modal-form"><input type="hidden" name="skillId" value="${skill?.id || ''}"><label>Your message<textarea name="message" required maxlength="300" rows="5" placeholder="${skill?.type === 'request' ? 'Hi! I can help with this. Let’s arrange a session.' : 'Hi! I would love to learn this. I can share something in return, too.'}"></textarea></label><div class="field"><span>Offer a skill in return (optional)</span>${selectField({ name: 'offeredSkillId', value: '', options: [{ value: '', label: 'No offer — one-way session' }, ...state.skills.filter(item => item.own && item.type === 'offer' && item.status === 'active').map(item => ({ value: String(item.id), label: item.title }))] })}</div><div class="modal-note">${icon('info')} Sessions are arranged directly between students outside SkillSwap.</div><button class="button button-orange modal-submit" type="submit">${skill?.type === 'request' ? 'Offer to teach' : 'Send request'} ${icon('arrow-up-right')}</button></form>`;
  } else if (modal.kind === 'report') {
    const skill = skillById(modal.id);
    body = `<div class="modal-head"><span class="modal-icon">${icon('flag')}</span><button class="modal-close" data-action="close-modal" aria-label="Close dialog">${icon('x')}</button></div><h2>Report a listing</h2><p class="modal-description">Tell the moderation team what needs a closer look in <strong>${safe(skill?.title || 'this listing')}</strong>.</p><form id="report-form" class="modal-form"><input type="hidden" name="skillId" value="${skill?.id || ''}"><label>Reason<textarea name="reason" required maxlength="300" rows="4" placeholder="Describe the concern..."></textarea></label><button class="button button-orange modal-submit" type="submit">Submit report ${icon('arrow-up-right')}</button></form>`;
  }
  return `<div class="modal-backdrop" data-action="close-modal"><div class="modal-dialog" role="dialog" aria-modal="true" aria-label="${modal.kind === 'skill' ? 'Skill listing' : modal.kind === 'request' ? 'Exchange request' : 'Report listing'}">${body}</div></div>`;
}

function authPage() {
  const register = state.authMode === 'register';
  return `<div class="auth-page"><div class="auth-brand-panel"><button class="brand" data-action="auth-login"><span class="brand-mark">${icon('arrows-left-right')}</span><span>Skill<span class="brand-accent">Swap</span></span></button><div class="auth-panel-copy"><span class="hero-eyebrow">GOOD SKILLS ARE MEANT TO TRAVEL</span><h1>Teach a little.<br>Learn a lot<span>.</span></h1><p>A place for students to exchange what they know, discover what they love, and grow together.</p><div class="auth-orbit" aria-hidden="true"><span>${icon('code')}</span><span>${icon('pen-nib')}</span><span>${icon('book-open')}</span></div></div><small>Made for curious minds on campus.</small></div><div class="auth-form-side"><div class="auth-mobile-brand"><span class="brand-mark">${icon('arrows-left-right')}</span> Skill<span>Swap</span></div><div class="auth-form-wrap"><p class="eyebrow">WELCOME TO SKILLSWAP</p><h2>${register ? 'Join the exchange.' : 'Welcome back.'}</h2><p>${register ? 'Create a student account to start sharing.' : 'Sign in to keep learning together.'}</p><form id="auth-form" class="modal-form">${register ? `<label>Full name<input name="name" autocomplete="name" required placeholder="Your name"></label>` : ''}<label>Email address<input name="email" type="email" autocomplete="email" required placeholder="you@campus.edu"></label><label>Password<input name="password" type="password" autocomplete="${register ? 'new-password' : 'current-password'}" required minlength="8" placeholder="At least 8 characters"></label><button type="submit" class="button button-orange modal-submit">${register ? 'Create account' : 'Sign in'} ${icon('arrow-up-right')}</button></form><p class="auth-switch">${register ? 'Already have an account?' : 'New to SkillSwap?'} <button data-action="${register ? 'auth-login' : 'auth-register'}">${register ? 'Sign in' : 'Create an account'}</button></p><div class="demo-notice">${icon('shield-check')} Your account and activity are saved securely.</div></div></div></div>`;
}

let lastPage = '';
let lastRole = '';
let lastAuth = false;

function countUpStats(scope) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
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
  $app.innerHTML = state.authenticated ? shell() : `${authPage()}${state.toast ? `<div class="toast show" role="alert">${safe(state.toast)}</div>` : ''}`;
  document.body.classList.toggle('modal-open', Boolean(state.modal));
  const entering = state.authenticated && (state.page !== lastPage || state.role !== lastRole || !lastAuth);
  lastPage = state.page; lastRole = state.role; lastAuth = state.authenticated;
  const content = document.querySelector('.content');
  if (content && entering) { content.classList.add('animate-in'); countUpStats(content); }
}

let toastTimer;
function notify(message) {
  clearTimeout(toastTimer);
  state.toast = message;
  render();
  toastTimer = setTimeout(() => { state.toast = ''; const toast = document.querySelector('.toast'); if (toast) toast.classList.remove('show'); }, 3500);
}

document.addEventListener('click', async event => {
  if (!event.target.closest('.cselect')) closeSelects();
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
      const wrap = button.closest('.cselect');
      const value = button.dataset.value;
      const hidden = wrap.querySelector('input[type="hidden"]');
      if (hidden) hidden.value = value;
      wrap.querySelector('.cselect-value').textContent = button.dataset.label;
      wrap.querySelectorAll('.cselect-option').forEach(opt => {
        const sel = opt === button;
        opt.classList.toggle('selected', sel);
        opt.setAttribute('aria-selected', String(sel));
        opt.innerHTML = `<span>${safe(opt.dataset.label)}</span>${sel ? icon('check') : ''}`;
      });
      closeSelects();
      if (wrap.dataset.kind === 'user-role') await save(`/admin/users/${wrap.dataset.userId}`, 'PATCH', { role: value }, 'Role updated');
      break;
    }
    case 'navigate': state.page = page; state.selectedGroupId = null; state.modal = null; state.mobileMenuOpen = false; render(); window.scrollTo(0, 0); break;
    case 'toggle-mobile-menu': state.mobileMenuOpen = !state.mobileMenuOpen; render(); break;
    case 'close-mobile-menu': state.mobileMenuOpen = false; render(); break;
    case 'person-skills': state.query = name; state.page = 'discover'; render(); window.scrollTo(0, 0); break;
    case 'select-conversation': state.selectedConversationId = Number(id); render(); break;
    case 'read-all-notifications': await save('/notifications/read-all', 'POST', {}, 'Notifications marked read'); break;
    case 'open-notification': {
      const item = state.notifications.find(notification => notification.id === Number(id));
      if (!item) break;
      if (!item.readAt) await api(`/notifications/${id}/read`, { method: 'PATCH' });
      if (item.referenceType === 'exchange') {
        const exchange = state.exchanges.find(value => value.id === item.referenceId);
        if (item.kind === 'message' && exchange && ['accepted', 'completed', 'cancelled'].includes(exchange.status)) {
          state.selectedConversationId = exchange.partnerId;
          state.page = 'messages';
        } else state.page = 'exchanges';
      } else if (item.referenceType === 'group') {
        state.page = 'groups'; state.selectedGroupId = item.referenceId;
      } else if (item.referenceType === 'session') state.page = 'calendar';
      await loadState(); render(); break;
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
    case 'logout': clearToken(); state.authenticated = false; state.authMode = 'login'; state.modal = null; state.mobileMenuOpen = false; state.selectedGroupId = null; state.selectedConversationId = null; state.chatDrafts = {}; render(); break;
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
    state.people = result.users.map(person => ({ id: person.user_id, name: person.full_name, course: person.course, year: person.year_level, listingCount: person.listing_count }));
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
  } else if (event.target.name === 'body' && event.target.closest('#conversation-message-form')) {
    state.chatDrafts[state.selectedConversationId] = event.target.value;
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
  if (!['skill-form', 'request-form', 'report-form', 'profile-form', 'auth-form', 'exchange-message-form', 'conversation-message-form', 'group-message-form', 'review-form', 'session-form', 'group-form'].includes(formId)) return;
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
  } else if (formId === 'conversation-message-form') {
    const result = await save(`/exchanges/${values.exchangeId}/messages`, 'POST', { body: values.body }, 'Message sent');
    if (result) { delete state.chatDrafts[state.selectedConversationId]; render(); }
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
  if (event.key === 'Escape') { closeSelects(); if (state.modal || state.mobileMenuOpen) { state.modal = null; state.mobileMenuOpen = false; render(); } }
});

document.addEventListener('scroll', closeSelects, true);
window.addEventListener('resize', closeSelects);

function categoryIcon(category) {
  return ({ Programming: 'code', Engineering: 'circuitry', Design: 'pen-nib', Mathematics: 'function', Communication: 'microphone-stage', Multimedia: 'camera' })[category] || 'sparkle';
}

render();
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
if (getToken()) {
  loadState().then(render).catch(error => {
    clearToken();
    state.authenticated = false;
    notify(error.message);
  });
}
