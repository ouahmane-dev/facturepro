import { http } from './http';

export const api = {
  login: (email, password, remember) => http.post('/auth/login', { email, password, remember }),
  logout: () => http.post('/auth/logout'),
  me: () => http.get('/auth/me'),
  bootstrap: () => http.get('/bootstrap'),

  createParty: (kind, data) => http.post(`/${kind}`, data),
  updateParty: (kind, id, data) => http.patch(`/${kind}/${id}`, data),
  deleteParty: (kind, id) => http.del(`/${kind}/${id}`),

  createProduct: (data) => http.post('/catalog', data),
  updateProduct: (id, data) => http.patch(`/catalog/${id}`, data),
  deleteProduct: (id) => http.del(`/catalog/${id}`),
  reorderProducts: (ids) => http.post('/catalog/reorder', { ids }),

  createDocument: (data) => http.post('/documents', data),
  updateDocument: (id, data) => http.patch(`/documents/${id}`, data),
  deleteDocument: (id) => http.del(`/documents/${id}`),
  documentStatus: (id, status, extra) => http.post(`/documents/${id}/status`, { status, ...extra }),
  convertDocument: (id, targetType, newId) => http.post(`/documents/${id}/convert`, { targetType, id: newId }),
  duplicateDocument: (id, newId) => http.post(`/documents/${id}/duplicate`, { id: newId }),
  remind: (id) => http.post(`/documents/${id}/remind`),
  snooze: (id, days) => http.post(`/documents/${id}/snooze`, { days }),

  addPayment: (id, method, date) => http.post(`/documents/${id}/payments`, { method, date }),
  removePayment: (id) => http.del(`/documents/${id}/payments`),

  createMovement: (data) => http.post('/movements', data),

  createTemplate: (data) => http.post('/templates', data),
  updateTemplate: (id, data) => http.patch(`/templates/${id}`, data),
  deleteTemplate: (id) => http.del(`/templates/${id}`),

  createUser: (data) => http.post('/users', data),
  updateUser: (id, data) => http.patch(`/users/${id}`, data),
  deleteUser: (id) => http.del(`/users/${id}`),
  resetUserPassword: (id, password) => http.post(`/users/${id}/password`, { password }),
  updateProfile: (data) => http.patch('/profile', data),
  changePassword: (current, next) => http.post('/profile/password', { current, next }),

  setRolePerm: (role, module, action, enabled) => http.patch(`/roles/${role}`, { module, action, enabled }),
  rolePreset: (role, preset) => http.post(`/roles/${role}/preset`, { preset }),
  clearAudit: () => http.del('/audit'),

  restoreTrash: (ids) => http.post('/trash/restore', { ids }),
  purgeTrash: (ids) => http.post('/trash/purge', { ids }),
  updateSettings: (data) => http.patch('/settings', data),
  importData: (data) => http.post('/import', data),
};