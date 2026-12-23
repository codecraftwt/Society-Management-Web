import API from "./api";

const unwrap = (res) => res?.data?.data ?? res?.data;

export const submitDeactivationRequest = (payload = {}) =>
  API.post("/account-deactivation-requests", payload).then(unwrap);

export const getMyDeactivationRequests = (params = {}) =>
  API.get("/account-deactivation-requests/me", { params }).then(unwrap);

export const cancelMyDeactivationRequest = (params = {}) =>
  API.delete("/account-deactivation-requests/me", { params }).then(unwrap);

export const getAdminDeactivationRequests = (params = {}) =>
  API.get("/admin/account-deactivation-requests", { params }).then(unwrap);

export const getAdminDeactivationRequestDetail = (id) =>
  API.get(`/admin/account-deactivation-requests/${id}`).then(unwrap);

export const approveDeactivationRequest = (id) =>
  API.put(`/admin/account-deactivation-requests/${id}/approve`).then(unwrap);

export const rejectDeactivationRequest = (id, reason) =>
  API.put(`/admin/account-deactivation-requests/${id}/reject`, { reason }).then(unwrap);
