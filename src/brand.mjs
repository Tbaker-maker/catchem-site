// One public mark. Paper, ink, gold. A system font. Rounded corners.
// IMAGE_HOSTS in index.mjs is the same two hosts. Do not add a host here.

import { TOKENS } from "./design.mjs";

export const BRAND = Object.freeze({
  get paper() { return TOKENS.paper; },
  get ink() { return TOKENS.ink; },
  get gold() { return TOKENS.gold; },
  get dim() { return TOKENS.dim; },
  get line() { return TOKENS.line; },
  get up() { return TOKENS.up; },
  wordmark: "catch'em",
  get font() { return TOKENS.display; },
  radius: 20,
});

export const ALLOWED_IMAGE_HOSTS = Object.freeze([
  "images.pokemontcg.io",
  "tcgplayer-cdn.tcgplayer.com",
]);

export function allowedImageUrl(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  let url;
  try {
    url = new URL(raw);
  } catch {
    return "";
  }
  if (url.protocol !== "https:") return "";
  if (!ALLOWED_IMAGE_HOSTS.includes(url.hostname)) return "";
  return url.href;
}
