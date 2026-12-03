// X counts each link as 23 characters. The intent link carries text only.

export function xCount(text) {
  const s = String(text || "");
  let n = Array.from(s).length;
  for (const match of s.matchAll(/https?:\/\/[^\s]+/gu)) {
    n -= Array.from(match[0]).length;
    n += 23;
  }
  return n;
}

export function intentUrl(text) {
  return "https://x.com/intent/post?text=" + encodeURIComponent(String(text || ""));
}

export function copyState(text) {
  const count = xCount(text);
  const blocked = count > 280;
  return {
    count,
    blocked,
    message: blocked ? "That is over 280 characters. Shorten the line, then copy." : "",
    intent: blocked ? "" : intentUrl(text),
  };
}
