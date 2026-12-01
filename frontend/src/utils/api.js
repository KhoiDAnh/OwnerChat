const JSON_HEADERS = { 'Content-Type': 'application/json' };

async function request(url, options = {}) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  getHealth: () => request('/api/health'),

  authOwner: (passcode) =>
    request('/api/owner/auth', {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ passcode }),
    }),

  enterChat: ({ name, sessionId }) =>
    request('/api/chat/enter', {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ name, sessionId }),
    }),

  listOwnerConversations: () => request('/api/owner/conversations'),

  getConversation: (conversationId) => request(`/api/conversations/${conversationId}`),

  sendMessage: (conversationId, { senderRole, content }) =>
    request(`/api/conversations/${conversationId}/messages`, {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ senderRole, content }),
    }),

  togglePinMessage: (conversationId, messageId, role) =>
    request(`/api/conversations/${conversationId}/messages/${messageId}/pin`, {
      method: 'PATCH',
      headers: JSON_HEADERS,
      body: JSON.stringify({ role }),
    }),

  searchMessages: (conversationId, query) =>
    request(`/api/conversations/${conversationId}/messages/search?q=${encodeURIComponent(query)}`),

  updateNickname: (conversationId, { role, nickname }) =>
    request(`/api/conversations/${conversationId}/nickname`, {
      method: 'PATCH',
      headers: JSON_HEADERS,
      body: JSON.stringify({ role, nickname }),
    }),

  shareNote: (conversationId, { role, content }) =>
    request(`/api/conversations/${conversationId}/notes`, {
      method: 'PUT',
      headers: JSON_HEADERS,
      body: JSON.stringify({ role, content }),
    }),

  clearNote: (conversationId, role) =>
    request(`/api/conversations/${conversationId}/notes/${role}`, {
      method: 'DELETE',
    }),

  uploadAvatar: (conversationId, role, file) => {
    const formData = new FormData();
    formData.append('role', role);
    formData.append('file', file);
    return request(`/api/conversations/${conversationId}/avatar`, {
      method: 'POST',
      body: formData,
    });
  },

  updateSettings: (conversationId, { fontSize, fontFamily }) =>
    request(`/api/conversations/${conversationId}/settings`, {
      method: 'PATCH',
      headers: JSON_HEADERS,
      body: JSON.stringify({ fontSize, fontFamily }),
    }),
};
