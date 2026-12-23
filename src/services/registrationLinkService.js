import API from "./api";

const unwrap = (res) => res?.data?.data ?? res?.data;

export const generateRegistrationLink = (payload = {}) =>
  API.post("/admin/registration-links", payload).then(unwrap);

export const listRegistrationLinks = (params = {}) =>
  API.get("/admin/registration-links", { params }).then(unwrap);

export const revokeRegistrationLink = (id, params = {}) =>
  API.put(`/admin/registration-links/${id}/revoke`, params).then(unwrap);

export const activateRegistrationLink = (id, params = {}) =>
  API.put(`/admin/registration-links/${id}/activate`, params).then(unwrap);

export const deleteRegistrationLink = (id, params = {}) =>
  API.delete(`/admin/registration-links/${id}`, { params }).then(unwrap);

export const validateRegistrationLink = ({ slug, token }) =>
  API.post(
    "/public/registration-links/validate",
    { slug, token: token || undefined },
    { withCredentials: true }
  ).then(unwrap);
