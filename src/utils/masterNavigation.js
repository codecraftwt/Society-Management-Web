export function getMasterBasePath(pathname = "") {
  if (pathname.startsWith("/superadmin")) return "/superadmin/master";
  if (pathname.startsWith("/accountant")) return "/accountant/master";
  return "/admin/master";
}

export function buildMasterUrl(subpath, pathname = "", societyId = "") {
  const base = getMasterBasePath(pathname);
  const url = `${base}/${subpath}`;
  return societyId && pathname.startsWith("/superadmin")
    ? `${url}?societyId=${encodeURIComponent(societyId)}`
    : url;
}
