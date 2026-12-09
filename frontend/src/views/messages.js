import { state } from '../state.js';
import { icon, safe, avatar, initialsOf, avatarTone, pageHeader } from '../ui.js';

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

export function messagesPage() {
  const list = conversations();
  const selected = list.find(item => item.id === state.selectedConversationId) || list[0];
  if (selected && state.selectedConversationId !== selected.id) state.selectedConversationId = selected.id;
  return `${pageHeader('STAY CONNECTED', 'Your <em>messages.</em>', 'Keep every conversation in one place.')}
    <div class="inbox-layout">
      <aside class="inbox-contacts" aria-label="Conversations">
        <div class="inbox-list-head"><span class="eyebrow">YOUR CONVERSATIONS</span><strong>${list.length}</strong></div>
        ${list.length ? list.map(person => `<button class="inbox-contact ${person.id === selected?.id ? 'active' : ''}" data-action="select-conversation" data-id="${person.id}" aria-current="${person.id === selected?.id ? 'true' : 'false'}">
          ${avatar(initialsOf(person.name), avatarTone(person.id), '', person.hasAvatar ? person.id : null)}
          <span class="inbox-contact-copy"><strong>${safe(person.name)}</strong><small>${safe(person.latest?.body || 'Say hello to start chatting')}</small></span>
          <span class="inbox-contact-end">${person.latest ? `<time>${new Date(person.latest.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</time>` : ''}${person.unread ? `<b class="inbox-unread">${person.unread}</b>` : ''}</span>
        </button>`).join('') : '<div class="empty-state"><h3>No conversations yet</h3><p>Find a student in People and send a message.</p><button class="button button-dark" data-action="navigate" data-page="people">Find people</button></div>'}
      </aside>
      <section class="inbox-thread" aria-label="Message thread">
        ${selected ? `<div class="inbox-thread-head">${avatar(initialsOf(selected.name), avatarTone(selected.id), '', selected.hasAvatar ? selected.id : null)}<div><h2>${safe(selected.name)}</h2><small>${selected.activeExchange ? 'Exchange partner' : 'Student'}</small></div><span class="thread-status"><span class="demo-dot"></span> Conversation</span></div>
          <div class="message-list inbox-messages" id="conversation-messages">${selected.messages.length ? selected.messages.map(messageBubble).join('') : '<div class="empty-state"><h3>Start the conversation</h3><p>A friendly hello is a great first message.</p></div>'}</div>
          <form id="conversation-message-form" class="chat-form"><input type="hidden" name="recipientId" value="${selected.id}"><input type="hidden" name="exchangeId" value="${selected.activeExchange?.id || ''}"><input name="body" maxlength="500" required value="${safe(state.chatDrafts[selected.id] || '')}" placeholder="Write a message…" aria-label="Message ${safe(selected.name)}"><button class="button button-orange" type="submit" aria-label="Send message">${icon('send')}</button></form>
        ` : '<div class="empty-state"><h3>Select a conversation</h3><p>Your messages will appear here.</p></div>'}
      </section>
    </div>`;
}
