import { state } from '../state.js';
import { icon, safe, avatar, initialsOf, avatarTone, yearLabel, pageHeader, selectField } from '../ui.js';

export function peoplePage() {
  return `${pageHeader('FIND A STUDENT', 'Meet <em>people.</em>', 'Search students by name, year, or course and say hello.')}
    <div class="people-toolbar"><label class="search-field people-search">${icon('magnifying-glass')}<input id="people-search" type="search" value="${safe(state.peopleQuery)}" placeholder="Search by name" aria-label="Search students by name"></label>
    <div class="people-filter"><span>Year</span>${selectField({ name: 'year', value: state.peopleYear, kind: 'people-year', options: [{ value: '', label: 'All years' }, ...state.peopleYears.map(year => ({ value: String(year), label: yearLabel(Number(year)) }))] })}</div>
    <div class="people-filter"><span>Course</span>${selectField({ name: 'course', value: state.peopleCourse, kind: 'people-course', options: [{ value: '', label: 'All courses' }, ...state.peopleCourses.map(course => ({ value: course, label: course }))] })}</div></div>
    <div class="list-heading"><h2>Students</h2><span id="people-count">${state.people.length} found</span></div>
    <div id="people-results" class="people-grid">${peopleResults()}</div>`;
}

export function peopleResults() {
  return state.people.length ? state.people.map(person => `<article class="person-card">
    ${avatar(initialsOf(person.name), avatarTone(person.id), '', person.hasAvatar ? person.id : null)}
    <div class="person-info"><h3>${safe(person.name)}</h3><p>${safe(person.course || 'Student')}${person.year ? ` · ${yearLabel(Number(person.year))}` : ''}</p>
      <div class="person-meta"><span class="person-rating" aria-label="${person.reviewCount ? `${person.averageRating} out of 5 from ${person.reviewCount} reviews` : 'No reviews yet'}">${icon('star', true)} ${person.reviewCount ? Number(person.averageRating).toFixed(1) : 'New'}${person.reviewCount ? ` <small>(${person.reviewCount})</small>` : ''}</span><span>${person.listingCount} active listing${person.listingCount === 1 ? '' : 's'}</span></div>
    </div>
    <div class="person-actions"><button class="button button-outline" data-action="person-skills" data-name="${safe(person.name)}">View skills</button><button class="button button-orange" data-action="message-person" data-id="${person.id}">${icon('chat')} Message</button></div>
  </article>`).join('') : '<div class="empty-state"><h3>No students found</h3><p>Try another name or filter.</p></div>';
}
