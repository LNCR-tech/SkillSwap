import { state } from '../state.js';
import { icon, safe, avatar, initialsOf, dateLabel, selectField, pageHeader } from '../ui.js';

export function profilePage() {
  return `${pageHeader('ALL ABOUT YOU', 'Your <em>profile.</em>', 'Let other students know who you are and what makes you curious.')}
    <div class="profile-grid">
      <div class="profile-intro"><div class="profile-cover"><span class="profile-cover-spark">✳</span></div>
        <div class="profile-intro-body">${avatar(initialsOf(state.profile.name), 'orange', 'profile-avatar', state.profile.hasAvatar ? state.userId : null)}
          <h2>${safe(state.profile.name)}</h2><p>${safe(state.profile.course)} · ${safe(state.profile.year)}</p>
          <span class="profile-tag">${icon('seal-check', true)} Student member</span>
          <div class="profile-divider"></div><p class="profile-bio">${safe(state.profile.bio)}</p>
        </div>
      </div>
      <div class="profile-edit-stack">
        <section class="panel avatar-upload"><div class="panel-title"><div><p class="eyebrow">YOUR PHOTO</p><h2>Profile picture</h2></div>${icon('image-up')}</div>
          <form id="avatar-form"><input type="file" name="avatar" accept="image/png,image/jpeg,image/webp" aria-label="Choose profile picture" required><button class="button button-orange" type="submit">Upload photo</button></form>
          <small>PNG, JPEG, or WebP, up to 512 KB.</small>
          ${state.profile.hasAvatar ? '<button class="text-link" data-action="remove-avatar">Remove photo</button>' : ''}
        </section>
        <section class="panel profile-form-panel"><div class="panel-title"><div><p class="eyebrow">MAKE IT YOURS</p><h2>Edit profile</h2></div>${icon('pencil-simple')}</div>
          <form id="profile-form" class="form-grid">
            <label>Full name<input name="name" value="${safe(state.profile.name)}" required maxlength="100"></label>
            <label>Course<input name="course" value="${safe(state.profile.course)}" required maxlength="100"></label>
            <div class="field"><span>Year level</span>${selectField({ name: 'year', value: state.profile.year, options: ['1st year', '2nd year', '3rd year', '4th year', '5th year'].map(year => ({ value: year, label: year })) })}</div>
            <label class="wide">About me<textarea name="bio" rows="5" maxlength="350">${safe(state.profile.bio)}</textarea></label>
            <button class="button button-dark form-submit" type="submit">Save changes ${icon('arrow-up-right')}</button>
          </form>
        </section>
      </div>
    </div>${profileReviewsSection()}`;
}

function profileReviewsSection() {
  const received = state.reviews.filter(review => review.revieweeId === state.userId);
  const average = received.length ? (received.reduce((total, review) => total + review.rating, 0) / received.length).toFixed(1) : '—';
  return `<section class="section-block"><div class="section-heading"><div><p class="eyebrow">KIND WORDS</p><h2>Reviews from partners</h2></div><span class="rating-summary">${icon('star', true)} ${average} <small>from ${received.length} review${received.length === 1 ? '' : 's'}</small></span></div><div class="review-grid">${received.length ? received.map(review => `<article class="panel review-card"><div class="review-stars" aria-label="${review.rating} out of 5 stars">${'★'.repeat(review.rating)}${'☆'.repeat(5 - review.rating)}</div><p>“${safe(review.comment || 'A great learning exchange.')}”</p><div class="person">${avatar(initialsOf(review.reviewer), 'peach')}<span><strong>${safe(review.reviewer)}</strong><small>${dateLabel(review.createdAt)}</small></span></div></article>`).join('') : '<div class="empty-state">No reviews yet. Reviews are optional after a completed exchange.</div>'}</div></section>`;
}
