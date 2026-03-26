const BASE_URL = import.meta.env.VITE_API_URL || '';
const API = `${BASE_URL}/api`;

function getToken() {
  return localStorage.getItem('token');
}

async function request(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(API + path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

async function upload(path, formData, method = 'POST') {
  const token = getToken();
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(API + path, { method, headers, body: formData });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Upload failed');
  return data;
}

export const auth = {
  login: (username, password) => request('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
  me: () => request('/auth/me'),
  resetPassword: (currentPassword, newPassword) =>
    request('/auth/reset-password', { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) }),
  adminResetPassword: (userId, newPassword) =>
    request(`/auth/admin/reset-password/${userId}`, { method: 'POST', body: JSON.stringify({ newPassword }) }),
};

export const users = {
  list: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return request('/users' + (q ? '?' + q : ''));
  },
  create: (data) => request('/users', { method: 'POST', body: JSON.stringify(data) }),
  update: (id, data) => request(`/users/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id) => request(`/users/${id}`, { method: 'DELETE' }),
  addPettyCash: (id, formData) => upload(`/users/${id}/add-petty-cash`, formData),
  deactivate: (id) => request(`/users/${id}/deactivate`, { method: 'PATCH' }),
  activate: (id) => request(`/users/${id}/activate`, { method: 'PATCH' }),
};

export const expenses = {
  list: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return request('/expenses' + (q ? '?' + q : ''));
  },
  create: (formData) => upload('/expenses', formData),
  get: (id) => request(`/expenses/${id}`),
  approve: (id) => request(`/expenses/${id}/approve`, { method: 'PATCH' }),
  reject: (id, reason) => request(`/expenses/${id}/reject`, { method: 'PATCH', body: JSON.stringify({ reason }) }),
  markPaid: (id, formData) => upload(`/expenses/${id}/paid`, formData, 'PATCH'),
  employeeMarkPaid: (id, formData) => upload(`/expenses/${id}/employee-paid`, formData, 'PATCH'),
};

export const reports = {
  summary: () => request('/reports/summary'),
  monthly: (year) => request(`/reports/monthly?year=${year || new Date().getFullYear()}`),
  employeeWise: () => request('/reports/employee-wise'),
  exportExcel: (params) => {
    const q = new URLSearchParams(params).toString();
    return `${API}/reports/export/excel${q ? '?' + q : ''}`;
  },
  downloadExcel: async (params = {}) => {
    const q = new URLSearchParams(params).toString();
    const res = await fetch(API + '/reports/export/excel' + (q ? '?' + q : ''), {
      headers: { Authorization: `Bearer ${getToken()}` },
    });
    if (!res.ok) throw new Error('Download failed');
    const blob = await res.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'my-expenses.xlsx';
    a.click();
    URL.revokeObjectURL(a.href);
  },
  exportPdf: (params) => {
    const q = new URLSearchParams(params).toString();
    return `${API}/reports/export/pdf${q ? '?' + q : ''}`;
  },
};
