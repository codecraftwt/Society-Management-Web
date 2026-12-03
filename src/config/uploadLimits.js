export const UPLOAD_LIMITS = Object.freeze({
  image: 2 * 1024 * 1024,
  video: 30 * 1024 * 1024,
  document: 10 * 1024 * 1024,
});

export const getUploadLimit = (file) => file?.type?.startsWith("image/") ? UPLOAD_LIMITS.image : file?.type?.startsWith("video/") ? UPLOAD_LIMITS.video : UPLOAD_LIMITS.document;
