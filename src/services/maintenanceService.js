import API from "./api";

/* Maintenance configuration (rates) */
export const getMaintenanceConfigs = () =>
  API.get("/maintenance/config").then((r) => r.data);

export const saveMaintenanceConfig = (payload) =>
  API.post("/maintenance/config", payload).then((r) => r.data);

export const deleteMaintenanceConfig = (id) =>
  API.delete(`/maintenance/config/${id}`).then((r) => r.data);

export const getMaintenanceFlatTypes = () =>
  API.get("/maintenance/flat-types").then((r) => r.data.flat_types || []);
export const getPropertyGroups = (params) => API.get("/maintenance/property-groups", { params }).then((r) => r.data);
export const savePropertyGroup = (payload) => API.post("/maintenance/property-groups", payload).then((r) => r.data);
export const saveBulkPropertyGroupConfig = (payload) => API.post("/maintenance/property-groups/bulk-config", payload).then((r) => r.data);
export const updatePropertyGroupStatus = (id, is_active) => API.patch(`/maintenance/property-groups/${id}/status`, { is_active }).then((r) => r.data);
export const assignFlatsToPropertyGroup = (id, flat_ids) => API.put(`/maintenance/property-groups/${id}/flats`, { flat_ids }).then((r) => r.data);
export const getPropertyGroupFlats = (id, params) => API.get(`/maintenance/property-groups/${id}/flats`, { params }).then((r) => r.data);

/* Bill preview */
export const previewMaintenanceBills = (payload) =>
  API.post("/maintenance/preview", payload).then((r) => r.data);

/* Bill generation */
export const generateMaintenanceBills = (payload) =>
  API.post("/maintenance/generate", payload).then((r) => r.data);

/* Generated maintenance bills */
export const getMaintenanceBills = (params) =>
  API.get("/maintenance/bills", { params }).then((r) => r.data);

export const getMaintenanceBillDetail = (id) =>
  API.get(`/maintenance/bills/${id}`).then((r) => r.data);

/* Late payment charges */
export const getLateFeeConfig = () =>
  API.get("/maintenance/late-fee-config").then((r) => r.data);

export const saveLateFeeConfig = (payload) =>
  API.post("/maintenance/late-fee-config", payload).then((r) => r.data);

export const waiveLateFee = (billId, payload) =>
  API.post(`/maintenance/bills/${billId}/waive-late-fee`, payload).then((r) => r.data);

export default {
  getMaintenanceConfigs,
  saveMaintenanceConfig,
  deleteMaintenanceConfig,
  getMaintenanceFlatTypes,
  getPropertyGroups,
  savePropertyGroup,
  saveBulkPropertyGroupConfig,
  updatePropertyGroupStatus,
  assignFlatsToPropertyGroup,
  getPropertyGroupFlats,
  previewMaintenanceBills,
  generateMaintenanceBills,
  getMaintenanceBills,
  getMaintenanceBillDetail,
  getLateFeeConfig,
  saveLateFeeConfig,
  waiveLateFee,
};
