import { api } from './api.js';
import { state, peoplePath } from './state.js';
import { initialsOf, avatarTone, categoryIcon, dateLabel, yearLabel } from './ui.js';

export async function loadState() {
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
      partnerHasAvatar: outgoing ? exchange.receiver_has_avatar : exchange.sender_has_avatar,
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
  if (state.favoritesLoadedFor !== user.user_id) {
    try {
      const saved = JSON.parse(localStorage.getItem(`skillswap-chat-favorites-${user.user_id}`) || '[]');
      state.favoriteConversationIds = Array.isArray(saved) ? saved.filter(Number.isSafeInteger) : [];
    } catch { state.favoriteConversationIds = []; }
    state.favoritesLoadedFor = user.user_id;
  }
  state.role = user.role;
  state.profile = { name: user.full_name, course: profileResponse.profile?.course || '', year: yearLabel(profileResponse.profile?.year_level || 1), bio: profileResponse.profile?.bio || '', hasAvatar: Boolean(profileResponse.profile?.has_avatar) };
  state.skills = skills;
  state.exchanges = exchanges;
  state.groups = groups;
  state.sessions = calendarResponse.sessions.map(session => ({ id: session.session_id, groupId: session.group_id, exchangeId: session.exchange_id, groupTitle: session.group_title, skillTitle: session.skill_title, proposedBy: session.proposer_name, proposedById: session.proposed_by, startAt: session.start_time, endAt: session.end_time, mode: session.mode, location: session.location, status: session.status }));
  state.messages = messagesResponse.messages.map(message => ({
    id: message.message_id, exchangeId: message.exchange_id, groupId: message.group_id, recipientId: message.recipient_id,
    sender: message.sender_name, senderId: message.sender_id, recipient: message.recipient_name,
    senderHasAvatar: message.sender_has_avatar, recipientHasAvatar: message.recipient_has_avatar,
    body: message.body, createdAt: message.created_at,
  }));
  state.notifications = notificationsResponse.notifications.map(item => ({ id: item.notification_id, kind: item.kind, body: item.body, referenceType: item.reference_type, referenceId: item.reference_id, readAt: item.read_at, createdAt: item.created_at }));
  state.people = peopleResponse.users.map(person => ({
    id: person.user_id, name: person.full_name, course: person.course, year: person.year_level,
    listingCount: person.listing_count, averageRating: person.average_rating,
    reviewCount: person.review_count, hasAvatar: person.has_avatar,
  }));
  state.peopleCourses = peopleResponse.courses;
  state.peopleYears = peopleResponse.years;
  state.syncVersion = versionResponse.version;
  state.reviews = reviews;
  state.reports = reportsResponse.reports.map(report => ({ id: report.report_id, skillId: report.skill_id, reason: report.reason, reporter: report.reporter_name, status: report.status, date: dateLabel(report.created_at) }));
  state.users = usersResponse.users.map(account => ({ id: account.user_id, name: account.full_name, email: account.email, initials: initialsOf(account.full_name), avatar: avatarTone(account.user_id), role: account.role, active: account.is_active }));
  state.stats = statsResponse.stats || { users: 0, skills: 0, exchanges: 0, pending_reports: 0 };
  state.authenticated = true;
}
