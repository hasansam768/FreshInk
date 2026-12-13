const API_BASE = '/api';

export const api = {
  // Books
  getBooks: async (params = {}) => {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(`${API_BASE}/books?${query}`);
    return res.json();
  },
  getBookById: async (id) => {
    const res = await fetch(`${API_BASE}/books/${id}`);
    return res.json();
  },
  createBook: async (data) => {
    const isFormData = data instanceof FormData;
    const res = await fetch(`${API_BASE}/books`, {
      method: 'POST',
      ...(isFormData
        ? { body: data }
        : {
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
          }),
    });
    return res.json();
  },
  parseStoryDocument: async (file) => {
    const formData = new FormData();
    formData.append('storyFile', file);
    const res = await fetch(`${API_BASE}/books/parse-document`, {
      method: 'POST',
      body: formData,
    });
    return res.json();
  },

  // Recommendations & Ranking
  getPersonalizedRecommendations: async (userId) => {
    if (!userId) {
      return { success: false, message: 'No logged-in user selected.' };
    }
    const res = await fetch(
      `${API_BASE}/recommendations/personalized?user_id=${encodeURIComponent(userId)}&limit=5&_t=${Date.now()}`,
      { cache: 'no-store' }
    );
    return res.json();
  },
  getFairSpotlight: async (limit = 8) => {
    const res = await fetch(`${API_BASE}/recommendations/spotlight?limit=${limit}`);
    return res.json();
  },
  getClusterPeers: async (bookId) => {
    const res = await fetch(`${API_BASE}/recommendations/peers/${bookId}`);
    return res.json();
  },
  recalculateClusters: async () => {
    const res = await fetch(`${API_BASE}/recommendations/recalculate`, {
      method: 'POST',
    });
    return res.json();
  },

  // Users & Authentication
  getUsers: async (limit = 20) => {
    const res = await fetch(`${API_BASE}/users?limit=${limit}`);
    return res.json();
  },
  getUserById: async (userId) => {
    const res = await fetch(`${API_BASE}/users/${userId}`);
    return res.json();
  },
  loginUser: async (userId) => {
    const res = await fetch(`${API_BASE}/users/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: userId }),
    });
    return res.json();
  },
  registerUser: async (data) => {
    const res = await fetch(`${API_BASE}/users/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  updateUserProfile: async (userId, data) => {
    const res = await fetch(`${API_BASE}/users/${userId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },

  // Interactions (Event Log)
  recordInteraction: async (data) => {
    const res = await fetch(`${API_BASE}/interactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (json?.success && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('freshink:interaction-updated', { detail: data }));
    }
    return json;
  },
  getUserBookInteraction: async (userId, bookId) => {
    const res = await fetch(`${API_BASE}/interactions/user/${userId}/book/${bookId}`);
    return res.json();
  },
  getUserInteractions: async (userId) => {
    const res = await fetch(`${API_BASE}/interactions/user/${userId}`);
    return res.json();
  },

  // Writer Analytics (Apriori & Metrics)
  getWriterAnalytics: async (timeRange = '30d', authorId) => {
    const params = new URLSearchParams({ timeRange });
    if (authorId) params.append('author_id', authorId);
    const res = await fetch(`${API_BASE}/analytics/writer-dashboard?${params.toString()}`);
    return res.json();
  },
  getMinedAssociationRules: async (params = {}) => {
    const query = new URLSearchParams(params).toString();
    const res = await fetch(`${API_BASE}/analytics/model-rules?${query}`);
    return res.json();
  },
  getWriterComments: async (bookId = 'all', authorId) => {
    const params = new URLSearchParams({ book_id: bookId });
    if (authorId) params.append('author_id', authorId);
    const res = await fetch(`${API_BASE}/analytics/comments?${params.toString()}`);
    return res.json();
  },

  // Direct ML Model Methods
  predictCluster: async (data) => {
    const res = await fetch(`${API_BASE}/recommendations/predict-cluster`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    return res.json();
  },
  getModelRecommendations: async (clusterId = 0, limit = 8) => {
    const res = await fetch(`${API_BASE}/recommendations/model-recommendations?cluster_id=${clusterId}&limit=${limit}`);
    return res.json();
  },

  // Data Ingestion & Dataset Stats
  getDataStats: async () => {
    const res = await fetch(`${API_BASE}/data/stats`);
    return res.json();
  },
  importUsers: async (users) => {
    const res = await fetch(`${API_BASE}/data/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ users }),
    });
    return res.json();
  },
  importBooks: async (books) => {
    const res = await fetch(`${API_BASE}/data/books`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ books }),
    });
    return res.json();
  },
  importInteractions: async (interactions) => {
    const res = await fetch(`${API_BASE}/data/interactions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ interactions }),
    });
    return res.json();
  },
};

