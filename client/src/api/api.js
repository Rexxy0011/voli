import axios from 'axios';

const baseURL = (import.meta.env.VITE_API_URL || '').trim();

const api = axios.create({
  baseURL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

const TOKEN_KEY = 'builder_ai_token';

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY);
}

let billingHandlers = {
  onBillingUpdate: null,
  onBillingBlocked: null,
};

export function registerBillingHandlers(handlers) {
  billingHandlers = { ...billingHandlers, ...handlers };
}

api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    const nextBilling = response?.data?.billing || response?.data?.user?.billing;
    if (nextBilling && billingHandlers.onBillingUpdate) {
      billingHandlers.onBillingUpdate(nextBilling);
    }
    return response;
  },
  (error) => {
    const status = error?.response?.status;
    const data = error?.response?.data;
    if (data?.billing && billingHandlers.onBillingUpdate) {
      billingHandlers.onBillingUpdate(data.billing);
    }
    if (status === 402 && billingHandlers.onBillingBlocked) {
      billingHandlers.onBillingBlocked(data);
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  register: (payload) => api.post('/api/auth/register', payload).then((r) => r.data),
  login: (payload) => api.post('/api/auth/login', payload).then((r) => r.data),
  logout: () => api.post('/api/auth/logout').then((r) => r.data),
  me: () => api.get('/api/auth/me').then((r) => r.data),
};

export const billingAPI = {
  getPlans: () => api.get('/api/billing/plans').then((r) => r.data),
  getMe: () => api.get('/api/billing/me').then((r) => r.data),
  subscribe: (payload) => api.post('/api/billing/subscribe', payload).then((r) => r.data),
  topup: (packId) => api.post('/api/billing/topup', { packId }).then((r) => r.data),
};

export const projectAPI = {
  getSystemStatus: () => api.get('/api/project/system/status').then((r) => r.data),
  enhancePrompt: (payload) =>
    api.post('/api/project/enhance-prompt', payload).then((r) => r.data),
  list: () => api.get('/api/project').then((r) => r.data),
  create: (payload) => api.post('/api/project', payload).then((r) => r.data),
  getById: (id) => api.get(`/api/project/${id}`).then((r) => r.data),
  rename: (id, title) => api.patch(`/api/project/${id}`, { title }).then((r) => r.data),
  duplicate: (id) => api.post(`/api/project/${id}/duplicate`).then((r) => r.data),
  cancelBuild: (id) => api.post(`/api/project/${id}/cancel`).then((r) => r.data),
  updateFiles: (id, payload) =>
    api.put(`/api/project/${id}/files`, payload).then((r) => r.data),
  updateSeo: (id, payload) =>
    api.put(`/api/project/${id}/seo`, payload).then((r) => r.data),
  updateIntegrations: (id, payload) =>
    api.put(`/api/project/${id}/integrations`, payload).then((r) => r.data),
  getAppData: (id) => api.get(`/api/project/${id}/data`).then((r) => r.data),
  createAppDataRecord: (id, collection, payload) =>
    api.post(`/api/project/${id}/data/${encodeURIComponent(collection)}`, payload).then((r) => r.data),
  deleteAppDataRecord: (id, collection, recordId) =>
    api
      .delete(`/api/project/${id}/data/${encodeURIComponent(collection)}/${encodeURIComponent(recordId)}`)
      .then((r) => r.data),
  deleteAppDataCollection: (id, collection) =>
    api.delete(`/api/project/${id}/data/${encodeURIComponent(collection)}`).then((r) => r.data),
  chat: (id, payload) => api.post(`/api/project/${id}/chat`, payload).then((r) => r.data),
  discuss: (id, payload) =>
    api.post(`/api/project/${id}/discuss`, payload).then((r) => r.data),
  fixError: (id, payload) =>
    api.post(`/api/project/${id}/fix-error`, payload).then((r) => r.data),
  updateTheme: (id, payload) =>
    api.post(`/api/project/${id}/theme`, payload).then((r) => r.data),
  visualEdit: (id, payload) =>
    api.post(`/api/project/${id}/visual-edit`, payload).then((r) => r.data),
  addPage: (id, payload) =>
    api.post(`/api/project/${id}/pages`, payload).then((r) => r.data),
  updateVoiceWidget: (id, payload) =>
    api.post(`/api/project/${id}/voice-widget`, payload).then((r) => r.data),
  securityScan: (id) =>
    api.post(`/api/project/${id}/security-scan`).then((r) => r.data),
  securityFix: (id, payload = {}) =>
    api.post(`/api/project/${id}/security-fix`, payload).then((r) => r.data),
  githubPush: (id, payload) =>
    api.post(`/api/project/${id}/github-push`, payload).then((r) => r.data),
  vercelDeploy: (id, payload) =>
    api.post(`/api/project/${id}/vercel-deploy`, payload).then((r) => r.data),
  togglePublish: (id, isPublished) =>
    api.post(`/api/project/${id}/publish`, { isPublished }).then((r) => r.data),
  getPublic: (id) => api.get(`/api/project/public/${id}`).then((r) => r.data),
  trackPublicAnalytics: (id, payload) =>
    api.post(`/api/project/public/${id}/track`, payload).then((r) => r.data),
  getPublicReview: (id) => api.get(`/api/project/public/${id}/review`).then((r) => r.data),
  createPublicReviewPin: (id, payload) =>
    api.post(`/api/project/public/${id}/review/pins`, payload).then((r) => r.data),
  replyPublicReviewPin: (id, pinId, payload) =>
    api.post(`/api/project/public/${id}/review/pins/${pinId}/reply`, payload).then((r) => r.data),
  approvePublicReview: (id, payload) =>
    api.post(`/api/project/public/${id}/review/approve`, payload).then((r) => r.data),
  updateReviewSettings: (id, payload) =>
    api.put(`/api/project/${id}/review/settings`, payload).then((r) => r.data),
  updateReviewPin: (id, pinId, payload) =>
    api.patch(`/api/project/${id}/review/pins/${pinId}`, payload).then((r) => r.data),
  deleteReviewPin: (id, pinId) =>
    api.delete(`/api/project/${id}/review/pins/${pinId}`).then((r) => r.data),
  applyReviewPin: (id, pinId, payload = {}) =>
    api.post(`/api/project/${id}/review/pins/${pinId}/apply`, payload).then((r) => r.data),
  applyAllReviewPins: (id, payload = {}) =>
    api.post(`/api/project/${id}/review/apply-all`, payload).then((r) => r.data),
  restoreVersion: (id, versionNumber) =>
    api.post(`/api/project/${id}/versions/${versionNumber}/restore`).then((r) => r.data),
  retry: (id, provider, model) =>
    api.post(`/api/project/${id}/retry`, { provider, model }).then((r) => r.data),
  remove: (id) => api.delete(`/api/project/${id}`).then((r) => r.data),
};

export const voiceAPI = {
  listVoices: () => api.get('/api/voice/voices').then((r) => r.data),
  mintCoBuilderToken: (payload) =>
    api.post('/api/voice/co-builder/token', payload).then((r) => r.data),
};

export default api;
