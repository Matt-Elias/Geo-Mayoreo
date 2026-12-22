export const PLACE_PHOTOS_BUCKET = "place-photos";
export const PLACE_PHOTO_MAX_BYTES = 10 * 1024 * 1024;
export const PLACE_PHOTO_URL_TTL_SECONDS = 60 * 60 * 24;
export const ALLOWED_PLACE_PHOTO_TYPES: readonly string[] = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
];
