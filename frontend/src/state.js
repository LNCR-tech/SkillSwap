export const state = {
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
  messageThreadOpen: false,
  messageQuery: '',
  messageFilter: 'all',
  favoriteConversationIds: [],
  favoritesLoadedFor: null,
  pendingContact: null,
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
  profile: { name: '', course: '', year: '1st year', bio: '', hasAvatar: false },
  settings: { fontSize: 'normal', reduceMotion: false, highContrast: false },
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

export const peoplePath = () => `/users?${new URLSearchParams({ name: state.peopleQuery, year: state.peopleYear, course: state.peopleCourse })}`;

export const skillById = id => state.skills.find(skill => skill.id === Number(id));
export const activeSkills = () => state.skills.filter(skill => skill.status === 'active');
export const currentStudent = () => state.profile.name;
export const groupById = id => state.groups.find(group => group.id === Number(id));
export const sessionById = id => state.sessions.find(session => session.id === Number(id));
export const dateLabel = value => new Date(value).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
export const localInputDate = value => {
  const date = new Date(value);
  const pad = number => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};
