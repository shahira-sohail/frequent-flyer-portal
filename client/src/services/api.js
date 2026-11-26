const BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

/**
 * Enhanced fetch wrapper with timeout, network detection, and error parsing.
 */
async function request(endpoint, options = {}) {
  const url = `${BASE_URL}${endpoint}`;
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(url, {
      ...options,
      headers,
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const errorMsg = data?.error?.message || data?.message || `Request failed with status ${response.status}`;
      const error = new Error(errorMsg);
      error.status = response.status;
      error.code = data?.error?.code;
      error.data = data;
      throw error;
    }

    return data;
  } catch (err) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') {
      const timeoutError = new Error('Request timed out. Please check your connection.');
      timeoutError.status = 408;
      throw timeoutError;
    }
    throw err;
  }
}

export const api = {
  // Health
  checkHealth: () => request('/health'),

  // Dashboard Stats
  getDashboardStats: () => request('/dashboard/stats'),

  // Members
  getMembers: (params = {}) => {
    const query = new URLSearchParams();
    if (params.search) query.append('search', params.search);
    if (params.tier && params.tier !== 'ALL') query.append('tier', params.tier);
    if (params.status && params.status !== 'ALL') query.append('status', params.status);
    if (params.page) query.append('page', params.page);
    if (params.limit) query.append('limit', params.limit);
    const queryString = query.toString();
    return request(`/members${queryString ? `?${queryString}` : ''}`);
  },

  getMemberById: (id) => request(`/members/${id}`),

  createMember: (memberData) => request('/members', {
    method: 'POST',
    body: JSON.stringify(memberData)
  }),

  updateMember: (id, memberData) => request(`/members/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(memberData)
  }),

  updateMemberStatus: (id, status) => request(`/members/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status })
  }),

  // Points Transactions
  getTransactions: (memberId, params = {}) => {
    const query = new URLSearchParams();
    if (params.page) query.append('page', params.page);
    if (params.limit) query.append('limit', params.limit);
    const queryString = query.toString();
    return request(`/members/${memberId}/transactions${queryString ? `?${queryString}` : ''}`);
  },

  createTransaction: (memberId, transactionData) => request(`/members/${memberId}/transactions`, {
    method: 'POST',
    body: JSON.stringify(transactionData)
  })
};
