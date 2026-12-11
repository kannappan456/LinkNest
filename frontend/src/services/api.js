const API_BASE_URL = (
  import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000/api' : '/api')
).replace(/\/+$/, '');
const TOKEN_STORAGE_KEY = 'linknest_token';

export function getAuthToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

/**
 * Shared fetch wrapper for calling the LinkNest backend API.
 * Automatically attaches the JWT Bearer token when available.
 */
export async function apiRequest(endpoint, options = {}) {
  const token = getAuthToken();
  const { responseType, ...fetchOptions } = options;
  const isFormData = typeof FormData !== 'undefined' && fetchOptions.body instanceof FormData;

  const headers = {
    ...(!isFormData ? { 'Content-Type': 'application/json' } : {}),
    ...options.headers,
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...fetchOptions,
      headers,
    });
  } catch {
    throw new Error(
      'Unable to reach the LinkNest server. Please check your internet connection or verify the backend is running.'
    );
  }

  const data = response.ok && responseType === 'blob'
    ? null
    : await response.json().catch(() => null);

  if (response.status === 401 && token && !endpoint.startsWith('/auth/login')) {
    setAuthToken(null);
    window.dispatchEvent(new Event('linknest:unauthorized'));
  }

  if (!response.ok) {
    throw new Error(data?.message || `Request failed with status ${response.status}`);
  }

  if (responseType === 'blob') return response.blob();

  return data;
}

export function checkApiHealth() {
  return apiRequest('/health');
}

export const authApi = {
  register: (payload) =>
    apiRequest('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload) =>
    apiRequest('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  me: () => apiRequest('/auth/me'),
};

export const linksApi = {
  getAll: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        query.set(key, value);
      }
    });
    const qs = query.toString();
    return apiRequest(`/links${qs ? `?${qs}` : ''}`);
  },
  getById: (id) => apiRequest(`/links/${id}`),
  create: (payload) =>
    apiRequest('/links', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id, payload) =>
    apiRequest(`/links/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  remove: (id) =>
    apiRequest(`/links/${id}`, {
      method: 'DELETE',
    }),
  toggleFavourite: (id) =>
    apiRequest(`/links/${id}/favourite`, {
      method: 'PATCH',
    }),
};

export const collectionsApi = {
  getAll: () => apiRequest('/collections'),
  getById: (id) => apiRequest(`/collections/${id}`),
  getCover: (id) => apiRequest(`/collections/${id}/cover`, { responseType: 'blob' }),
  getSharedWithMe: () => apiRequest('/collections/shared-with-me'),
  create: (payload) =>
    apiRequest('/collections', {
      method: 'POST',
      body: typeof FormData !== 'undefined' && payload instanceof FormData
        ? payload
        : JSON.stringify(payload),
    }),
  update: (id, payload) =>
    apiRequest(`/collections/${id}`, {
      method: 'PUT',
      body: typeof FormData !== 'undefined' && payload instanceof FormData
        ? payload
        : JSON.stringify(payload),
    }),
  remove: (id) =>
    apiRequest(`/collections/${id}`, {
      method: 'DELETE',
    }),
  getShares: (id) => apiRequest(`/collections/${id}/shares`),
  invite: (id, payload) =>
    apiRequest(`/collections/${id}/shares`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateSharePermission: (id, shareId, permission) =>
    apiRequest(`/collections/${id}/shares/${shareId}`, {
      method: 'PUT',
      body: JSON.stringify({ permission }),
    }),
  revokeShare: (id, shareId) =>
    apiRequest(`/collections/${id}/shares/${shareId}`, {
      method: 'DELETE',
    }),
  leaveShared: (id) =>
    apiRequest(`/collections/${id}/leave`, {
      method: 'DELETE',
    }),
};

export const shortUrlsApi = {
  getAll: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        query.set(key, value);
      }
    });
    const qs = query.toString();
    return apiRequest(`/shorturls${qs ? `?${qs}` : ''}`, { cache: 'no-store' });
  },
  getById: (id) => apiRequest(`/shorturls/${id}`),
  create: (payload) =>
    apiRequest('/shorturls', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id, payload) =>
    apiRequest(`/shorturls/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  remove: (id) =>
    apiRequest(`/shorturls/${id}`, {
      method: 'DELETE',
    }),
};

export const analyticsApi = {
  getSummary: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== '') query.set(key, value);
    });
    const qs = query.toString();
    return apiRequest(`/analytics${qs ? `?${qs}` : ''}`, { cache: 'no-store' });
  },
  getLinkAnalytics: (id, params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value).trim() !== '') query.set(key, value);
    });
    const qs = query.toString();
    return apiRequest(`/analytics/links/${id}${qs ? `?${qs}` : ''}`, { cache: 'no-store' });
  },
};

// ── User / Profile ────────────────────────────────────────────────
export const userApi = {
  getProfile: () => apiRequest('/users/profile'),
  updateProfile: (payload) =>
    apiRequest('/users/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  changePassword: (payload) =>
    apiRequest('/users/change-password', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
};
