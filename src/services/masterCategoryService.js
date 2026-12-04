import API from "./api";

function withSociety(societyId, params = {}) {
  const headers = societyId ? { "x-society-id": societyId } : {};
  return {
    headers,
    params: societyId ? { ...params, society_id: societyId } : params,
  };
}

export const MASTER_ENDPOINTS = {
  property: "/property-categories",
  parking: "/parking-categories",
  expense: "/expense-categories",
  meeting: "/meeting-minutes/categories",
  shift_place: "/guard-shift/places",
  notice: "/notice-categories",
  rule: "/rule-categories",
};

export const listMasterCategories = async (type, { societyId, activeOnly = false, search = "" } = {}) => {
  const endpoint = MASTER_ENDPOINTS[type];
  const params = {};
  if (activeOnly) {
    if (type === "shift_place") params.activeOnly = "true";
    else if (type === "expense") params.include_inactive = "false";
    else params.active_only = "true";
  } else if (type === "expense") {
    params.include_inactive = "true";
  }
  if (search) params.search = search;

  const res = await API.get(endpoint, withSociety(societyId, params));
  const raw = res.data?.data || res.data?.categories || res.data?.places || (Array.isArray(res.data) ? res.data : []);
  return raw;
};

export const createMasterCategory = async (type, payload, societyId) => {
  const endpoint = MASTER_ENDPOINTS[type];
  const body = societyId ? { ...payload, society_id: societyId } : payload;
  const res = await API.post(endpoint, body, withSociety(societyId));
  return res.data;
};

export const updateMasterCategory = async (type, id, payload, societyId) => {
  const endpoint = MASTER_ENDPOINTS[type];
  const body = societyId ? { ...payload, society_id: societyId } : payload;
  const res = await API.put(`${endpoint}/${id}`, body, withSociety(societyId));
  return res.data;
};

export const deleteMasterCategory = async (type, id, societyId) => {
  const endpoint = MASTER_ENDPOINTS[type];
  const res = await API.delete(`${endpoint}/${id}`, withSociety(societyId));
  return res.data;
};

export const getPublicPropertyCategories = async (societyId) => {
  const res = await API.get(`/public/societies/${societyId}/property-categories`);
  return res.data?.data || res.data?.categories || [];
};
