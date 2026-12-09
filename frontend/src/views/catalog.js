import { state, skillById, activeSkills, currentStudent } from '../state.js';
import { icon, safe, avatar, initialsOf, avatarTone, categoryIcon, dateLabel, pageHeader, categories, selectField } from '../ui.js';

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

export { dashboardPage, discoverPage, mySkillsPage, exchangesPage, staffExchangesPage, staffDashboard, moderationPage, adminPage, skillResults, filteredSkills };
