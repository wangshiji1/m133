import request from '@/utils/request'

export const deviceApi = {
  getDevices: (params) => request.get('/api/device/devices', { params }),
  getDevice: (id) => request.get(`/api/device/devices/${id}`),
  createDevice: (data) => request.post('/api/device/devices', data),
  updateDevice: (id, data) => request.put(`/api/device/devices/${id}`, data),
  deleteDevice: (id) => request.delete(`/api/device/devices/${id}`),
  getDeviceStats: () => request.get('/api/device/devices/statistics/data'),
  getOnlineDevices: () => request.get('/api/device/devices/online'),
  
  getAreas: (params) => request.get('/api/device/areas', { params }),
  getArea: (id) => request.get(`/api/device/areas/${id}`),
  createArea: (data) => request.post('/api/device/areas', data),
  updateArea: (id, data) => request.put(`/api/device/areas/${id}`, data),
  deleteArea: (id) => request.delete(`/api/device/areas/${id}`),
  getAreaStats: () => request.get('/api/device/areas/statistics/data'),
  
  getPipeSections: (params) => request.get('/api/device/pipe-sections', { params }),
  getTopology: () => request.get('/api/device/pipe-sections/topology/data'),
  
  getValves: (params) => request.get('/api/device/valves', { params }),
  controlValve: (data) => request.post('/api/device/valves/control', data)
}

export const collectionApi = {
  collectData: (data) => request.post('/api/collection/data', data),
  collectBatchData: (data) => request.post('/api/collection/data/batch', data),
  getLatestData: (params) => request.get('/api/collection/data/latest', { params }),
  getHistoryData: (params) => request.get('/api/collection/data/history', { params }),
  getStatistics: (params) => request.get('/api/collection/data/statistics', { params }),
  getRealtimeDashboard: () => request.get('/api/collection/dashboard/realtime')
}

export const alertApi = {
  getRules: (params) => request.get('/api/alert/rules', { params }),
  getRule: (id) => request.get(`/api/alert/rules/${id}`),
  createRule: (data) => request.post('/api/alert/rules', data),
  updateRule: (id, data) => request.put(`/api/alert/rules/${id}`, data),
  deleteRule: (id) => request.delete(`/api/alert/rules/${id}`),
  toggleRule: (id, enabled) => request.post(`/api/alert/rules/${id}/toggle`, { enabled }),
  initDefaultRules: () => request.post('/api/alert/rules/init/defaults'),
  
  getAlerts: (params) => request.get('/api/alert/records', { params }),
  getActiveAlerts: (params) => request.get('/api/alert/records/active', { params }),
  getAlertStats: (params) => request.get('/api/alert/records/statistics/data', { params }),
  acknowledgeAlert: (id, data) => request.post(`/api/alert/records/${id}/acknowledge`, data),
  resolveAlert: (id, data) => request.post(`/api/alert/records/${id}/resolve`, data),
  closeAlert: (id) => request.post(`/api/alert/records/${id}/close`),

  getLeakRiskList: () => request.get('/api/alert/leak/risk'),
  getAreaLeakRisk: (areaId, force) => request.get(`/api/alert/leak/risk/${areaId}`, { params: { force } }),
  triggerLeakAnalysis: () => request.post('/api/alert/leak/analyze'),

  getReports: (params) => request.get('/api/alert/reports', { params }),
  getReport: (id) => request.get(`/api/alert/reports/${id}`),
  generateReport: (data) => request.post('/api/alert/reports/generate', data),
  downloadReport: (id) => request.get(`/api/alert/reports/${id}/download`, { responseType: 'blob' }),

  getWorkOrders: (params) => request.get('/api/alert/workorders', { params }),
  getWorkOrder: (id) => request.get(`/api/alert/workorders/${id}`),
  createWorkOrder: (data) => request.post('/api/alert/workorders', data),
  updateWorkOrder: (id, data) => request.put(`/api/alert/workorders/${id}`, data),
  assignWorkOrder: (id, data) => request.post(`/api/alert/workorders/${id}/assign`, data),
  startWorkOrder: (id) => request.post(`/api/alert/workorders/${id}/start`),
  completeWorkOrder: (id, data) => request.post(`/api/alert/workorders/${id}/complete`, data),
  closeWorkOrder: (id, data) => request.post(`/api/alert/workorders/${id}/close`, data),
  getWorkOrderStats: () => request.get('/api/alert/workorders/statistics/data'),
  createWorkOrderFromAlert: (data) => request.post('/api/alert/workorders/from-alert', data)
}
