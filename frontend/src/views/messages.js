import { state } from '../state.js';
import { icon, safe, avatar, initialsOf, avatarTone } from '../ui.js';

export function messageBubble(message) {
  const mine = message.senderId === state.userId;
  return `<div class="message-row ${mine ? 'mine' : ''}">${!mine ? avatar(initialsOf(message.sender), 'lavender', '', message.senderHasAvatar ? message.senderId : null) : ''}
    <div class="message-bubble"><p>${safe(message.body)}</p><small>${new Date(message.createdAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</small></div></div>`;
}

export function conversations() {
  const byPartner = new Map();
  const add = (id, name, hasAvatar = false) => {
    if (!id || id === state.userId) return null;
    const person = byPartner.get(id) || { id, name: name || 'Student', hasAvatar, exchanges: [], messages: [] };
    person.name = name || person.name;
    person.hasAvatar ||= hasAvatar;
    byPartner.set(id, person);
    return person;
  };
  for (const exchange of state.exchanges.filter(item => ['accepted', 'completed', 'cancelled'].includes(item.status))) {
    add(exchange.partnerId, exchange.partner, Boolean(exchange.partnerHasAvatar))?.exchanges.push(exchange);
  }
  for (const message of state.messages) {
    if (message.recipientId) {
      const otherId = message.senderId === state.userId ? message.recipientId : message.senderId;
      const otherName = message.senderId === state.userId ? message.recipient : message.sender;
      const otherHasAvatar = message.senderId === state.userId ? message.recipientHasAvatar : message.senderHasAvatar;
      add(otherId, otherName, Boolean(otherHasAvatar))?.messages.push(message);
    } else if (message.exchangeId) {
      const exchange = state.exchanges.find(item => item.id === message.exchangeId);
      if (exchange) add(exchange.partnerId, exchange.partner, Boolean(exchange.partnerHasAvatar))?.messages.push(message);
    }
  }
  if (state.pendingContact) {
    const contact = state.pendingContact;
    add(contact.id, contact.name, Boolean(contact.hasAvatar));
  }
  return [...byPartner.values()].map(person => {
    person.messages.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    person.activeExchange = person.exchanges.find(exchange => exchange.status === 'accepted');
    person.latest = person.messages.at(-1);
    person.unread = state.notifications.filter(item => !item.readAt && item.kind === 'message' && (
      item.referenceType === 'user' && item.referenceId === person.id ||
      item.referenceType === 'exchange' && person.exchanges.some(exchange => exchange.id === item.referenceId)
    )).length;
    return person;
  }).sort((a, b) => new Date(b.latest?.createdAt || 0) - new Date(a.latest?.createdAt || 0));
}

function chatTime(value) {
  if (!value) return '';
  const date = new Date(value);
  if (date.toDateString() === new Date().toDateString()) return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function filteredConversations(list = conversations()) {
  const query = state.messageQuery.trim().toLocaleLowerCase();
  return list.filter(person => {
    if (state.messageFilter === 'unread' && !person.unread) return false;
    if (state.messageFilter === 'favorites' && !state.favoriteConversationIds.includes(person.id)) return false;
    return !query || person.name.toLocaleLowerCase().includes(query) || person.latest?.body.toLocaleLowerCase().includes(query);
  });
}

export function messageContacts(list = filteredConversations(), selectedId = state.selectedConversationId) {
  return list.length ? list.map(person => `<div class="chat-list-row ${person.id === selectedId ? 'active' : ''}">
    <button class="inbox-contact" data-action="select-conversation" data-id="${person.id}" aria-current="${person.id === selectedId ? 'true' : 'false'}">
      ${avatar(initialsOf(person.name), avatarTone(person.id), '', person.hasAvatar ? person.id : null)}
      <span class="inbox-contact-copy"><strong>${safe(person.name)}</strong><small>${safe(person.latest?.body || 'Say hello to start chatting')}</small></span>
      <span class="inbox-contact-end">${person.latest ? `<time>${chatTime(person.latest.createdAt)}</time>` : ''}${person.unread ? `<b class="inbox-unread">${person.unread}</b>` : ''}</span>
    </button>
    <button class="chat-favorite ${state.favoriteConversationIds.includes(person.id) ? 'active' : ''}" data-action="toggle-favorite-chat" data-id="${person.id}" aria-label="${state.favoriteConversationIds.includes(person.id) ? 'Remove' : 'Add'} ${safe(person.name)} ${state.favoriteConversationIds.includes(person.id) ? 'from' : 'to'} favorites" aria-pressed="${state.favoriteConversationIds.includes(person.id)}">${icon('star', state.favoriteConversationIds.includes(person.id))}</button>
  </div>`).join('') : `<div class="chat-list-empty"><h3>${state.messageFilter === 'unread' ? 'No unread chats' : state.messageFilter === 'favorites' ? 'No favorites yet' : 'No conversations found'}</h3><p>${state.messageFilter === 'favorites' ? 'Tap the star beside a chat to save it here.' : state.messageQuery ? 'Try a different search.' : 'Find a student and start a conversation.'}</p>${state.messageFilter === 'all' && !state.messageQuery ? '<button class="button button-dark" data-action="navigate" data-page="people">Find people</button>' : ''}</div>`;
}

export function messagesPage() {
  const list = conversations();
  const selected = list.find(item => item.id === state.selectedConversationId) || list[0];
  if (selected && state.selectedConversationId !== selected.id) state.selectedConversationId = selected.id;
  const visible = filteredConversations(list);
  const counts = { all: list.length, unread: list.filter(person => person.unread).length, favorites: list.filter(person => state.favoriteConversationIds.includes(person.id)).length };
  return `<div class="inbox-layout ${state.messageThreadOpen ? 'thread-open' : ''}">
    <aside class="inbox-contacts" aria-label="Conversations">
      <div class="chat-list-heading"><div><p class="eyebrow">STAY CONNECTED</p><h1>Chats<span>.</span></h1></div><button class="chat-new" data-action="navigate" data-page="people" aria-label="Start a new chat">${icon('plus')}</button></div>
      <label class="chat-search">${icon('magnifying-glass')}<input id="message-search" type="search" value="${safe(state.messageQuery)}" placeholder="Search conversations" aria-label="Search conversations"></label>
      <div class="chat-filters" role="group" aria-label="Filter conversations">${[['all', 'All'], ['unread', 'Unread'], ['favorites', 'Favorites']].map(([filter, label]) => `<button class="chat-filter ${state.messageFilter === filter ? 'active' : ''}" data-action="message-filter" data-filter="${filter}" aria-pressed="${state.messageFilter === filter}">${label}<span>${counts[filter]}</span></button>`).join('')}</div>
      <div class="chat-list" id="inbox-contact-list">${messageContacts(visible, selected?.id)}</div>
    </aside>
    <section class="inbox-thread" aria-label="Message thread">
      ${selected ? `<div class="inbox-thread-head"><button class="thread-back" data-action="back-to-chats" aria-label="Back to chats">${icon('chevron-left')}</button>${avatar(initialsOf(selected.name), avatarTone(selected.id), '', selected.hasAvatar ? selected.id : null)}<div><h2>${safe(selected.name)}</h2><small>${selected.activeExchange ? 'Exchange partner' : 'Student'}</small></div></div>
        <div class="message-list inbox-messages" id="conversation-messages">${selected.messages.length ? selected.messages.map(messageBubble).join('') : `<div class="chat-thread-empty"><span class="chat-empty-icon">${icon('chat')}</span><h3>Start the conversation</h3><p>A friendly hello is a great first message.</p></div>`}</div>
        <form id="conversation-message-form" class="chat-form"><input type="hidden" name="recipientId" value="${selected.id}"><input type="hidden" name="exchangeId" value="${selected.activeExchange?.id || ''}"><input name="body" maxlength="500" required value="${safe(state.chatDrafts[selected.id] || '')}" placeholder="Write a message…" aria-label="Message ${safe(selected.name)}"><button class="button button-orange" type="submit" aria-label="Send message">${icon('send')}</button></form>
      ` : `<div class="chat-thread-empty"><span class="chat-empty-icon">${icon('chat')}</span><h3>Your messages belong here</h3><p>Start a chat with someone from People.</p></div>`}
    </section>
  </div>`;
}
