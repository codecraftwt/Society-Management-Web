import React, { useEffect, useState } from "react";
import { getAuthHeaders, isPrivateMediaUrl, resolveMediaUrl } from "../../config/apiConfig";

export function useAuthorizedMediaUrl(rawSrc) {
  const resolved = resolveMediaUrl(rawSrc);
  const needsAuth = isPrivateMediaUrl(resolved);
  const [blobUrl, setBlobUrl] = useState("");

  useEffect(() => {
    let active = true;
    let createdUrl = "";

    if (!resolved || !needsAuth) {
      setBlobUrl("");
      return () => {};
    }

    fetch(resolved, { headers: getAuthHeaders(), mode: "cors" })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.blob();
      })
      .then((blob) => {
        if (!active) return;
        createdUrl = URL.createObjectURL(blob);
        setBlobUrl(createdUrl);
      })
      .catch(() => {
        if (active) setBlobUrl("");
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [resolved, needsAuth]);

  return needsAuth ? blobUrl : resolved;
}

export function AuthImage({ src, alt = "", ...rest }) {
  const effectiveSrc = useAuthorizedMediaUrl(src);
  if (!effectiveSrc) return null;
  return <img src={effectiveSrc} alt={alt} {...rest} />;
}

export function AuthIframe({ src, title = "Document", ...rest }) {
  const effectiveSrc = useAuthorizedMediaUrl(src);
  if (!effectiveSrc) return null;
  return <iframe src={effectiveSrc} title={title} {...rest} />;
}

export async function openAuthorizedMedia(rawUrl) {
  const resolved = resolveMediaUrl(rawUrl);
  if (!resolved) return;
  if (!isPrivateMediaUrl(resolved)) {
    window.open(resolved, "_blank", "noopener,noreferrer");
    return;
  }
  const res = await fetch(resolved, { headers: getAuthHeaders(), mode: "cors" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const blob = await res.blob();
  const objUrl = URL.createObjectURL(blob);
  window.open(objUrl, "_blank", "noopener,noreferrer");
  setTimeout(() => URL.revokeObjectURL(objUrl), 60000);
}

export async function downloadAuthorizedMedia(rawUrl, filename = "attachment") {
  const resolved = resolveMediaUrl(rawUrl);
  if (!resolved) return;
  const res = await fetch(resolved, { headers: getAuthHeaders(), mode: "cors" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const blob = await res.blob();
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = objUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
}
