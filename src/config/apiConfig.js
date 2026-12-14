const API_BASE =
  import.meta.env.VITE_API_BASE_URL ||
  import.meta.env.VITE_API_URL ||
  "https://api.smartesociety.com/api";

const BASE_URL = API_BASE.replace(/\/api\/?$/, "");

export function resolveMediaUrl(value) {
  if (!value || typeof value !== "string") return "";
  const raw = value.trim();
  if (!raw) return "";

  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//i.test(raw)) {
    return BASE_URL ? raw.replace(/^https?:\/\/[^/]+/i, BASE_URL) : raw;
  }

  if (/^(https?:|data:|blob:)/i.test(raw)) {
    return raw;
  }

  return BASE_URL ? `${BASE_URL}${raw.startsWith("/") ? "" : "/"}${raw}` : raw;
}

export function isPrivateMediaUrl(value) {
  if (!value || typeof value !== "string") return false;
  return (
    value.includes("/api/files/private/") ||
    value.includes("/uploads/private/") ||
    value.includes("/api/download")
  );
}

export function getAuthHeaders() {
  try {
    const token = localStorage.getItem("token");
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

export { API_BASE, BASE_URL };
