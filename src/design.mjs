// Shared tokens and components. Hex colors live only in TOKENS.
// Pages pass real dated rows. A missing price date or a one point series stays off.

import { allowedImageUrl } from "./brand.mjs";

export const TOKENS = Object.freeze({
  paper: "#F7F5F0",
  surface: "#FFFFFF",
  raised: "#F1EEE7",
  line: "#E4E0D6",
  ink: "#161616",
  dim: "#5C564C",
  brand: "#FFD23F",
  brandInk: "#161616",
  gold: "#FFD23F",
  goldInk: "#161616",
  up: "#0B7A43",
  down: "#C2261D",
  accent: "#161616",
  upBg: "#E2F5EA",
  downBg: "#FDE7E4",
  heatU3: "#0B7A43",
  heatU3Ink: "#FFFFFF",
  heatU2: "#5DBB85",
  heatU2Ink: "#08311C",
  heatU1: "#CDEBD8",
  heatU1Ink: "#0B4A2A",
  heatFlat: "#EEEBE4",
  heatFlatInk: "#545A6E",
  heatD1: "#F9D3CE",
  heatD1Ink: "#7A1710",
  heatD2: "#EC8A80",
  heatD2Ink: "#4A0D08",
  heatD3: "#C2261D",
  heatD3Ink: "#FFFFFF",
  shadow: "0 18px 40px rgba(22,22,22,.14)",
  focus: "0 0 0 3px #161616",
  veil: "rgba(22,22,22,.06)",
  scrim: "rgba(247,245,240,.92)",
  radiusSm: "8px",
  radiusMd: "18px",
  radiusLg: "20px",
  space1: "4px",
  space2: "8px",
  space3: "12px",
  space4: "16px",
  space5: "24px",
  space6: "32px",
  space7: "48px",
  size1: "13px",
  size2: "15px",
  size3: "17px",
  size4: "22px",
  size5: "28px",
  size6: "40px",
  sans: "Inter, system-ui, sans-serif",
  display: '"Space Grotesk", system-ui, sans-serif',
});

const T = TOKENS;

export const ROOT_CSS = `:root{--paper:${T.paper};--surface:${T.surface};--raised:${T.raised};--line:${T.line};--ink:${T.ink};--dim:${T.dim};--brand:${T.brand};--brand-ink:${T.brandInk};--gold:${T.brand};--gold-ink:${T.brandInk};--up:${T.up};--down:${T.down};--accent:${T.accent};--up-bg:${T.upBg};--down-bg:${T.downBg};--heat-u3:${T.heatU3};--heat-u3-ink:${T.heatU3Ink};--heat-u2:${T.heatU2};--heat-u2-ink:${T.heatU2Ink};--heat-u1:${T.heatU1};--heat-u1-ink:${T.heatU1Ink};--heat-flat:${T.heatFlat};--heat-flat-ink:${T.heatFlatInk};--heat-d1:${T.heatD1};--heat-d1-ink:${T.heatD1Ink};--heat-d2:${T.heatD2};--heat-d2-ink:${T.heatD2Ink};--heat-d3:${T.heatD3};--heat-d3-ink:${T.heatD3Ink};--shadow:${T.shadow};--focus:${T.focus};--veil:${T.veil};--scrim:${T.scrim};--radius-md:${T.radiusMd};--radius-lg:${T.radiusLg};--bg:var(--paper);--panel:var(--surface);--panel-2:var(--raised);--text:var(--ink);--txt:var(--ink);--soft:var(--dim);--faint:var(--dim);--green:var(--up);--red:var(--down);--blue:var(--accent);--serif:var(--display);--display:${T.display};--sans:${T.sans};--r-md:${T.radiusMd};--r-lg:${T.radiusLg};--line-2:var(--line);--card:var(--surface);--muted:var(--dim)}
.logo{display:inline-flex;align-items:center;gap:0;font-family:"Bricolage Grotesque",var(--display);font-weight:800;font-size:1.5rem;letter-spacing:-.055em;text-decoration:none;line-height:1;white-space:nowrap;background:var(--paper);color:var(--ink);border:2.5px solid var(--ink);border-radius:999px;padding:7px 14px 8px 15px;box-shadow:3px 3px 0 var(--ink)}
.logo:hover,.logo:visited,.logo:active{color:var(--ink);text-decoration:none}
.logo-word{flex:none;color:var(--ink);background:none;letter-spacing:inherit;font-weight:inherit}
.logo-em{background:none;padding:0;margin:0}
.logo-dot{flex:none;width:.30em;height:.30em;border-radius:50%;background:var(--brand);border:2px solid currentColor;margin-left:.14em;align-self:flex-end;margin-bottom:.14em}
.logo-apos{flex:none;width:.60em;height:auto;overflow:visible;transform:translateY(-.36em);margin:0 -.13em 0 -.05em;position:relative;z-index:1}`.trim();

export function emailColors(html) {
  const map = {
    paper: T.paper, surface: T.surface, raised: T.raised, line: T.line, ink: T.ink, dim: T.dim,
    brand: T.brand, "brand-ink": T.brandInk, gold: T.brand, "gold-ink": T.brandInk,
    up: T.up, down: T.down, accent: T.accent, "up-bg": T.upBg, "down-bg": T.downBg,
    bg: T.paper, panel: T.surface, "panel-2": T.raised, text: T.ink, txt: T.ink, soft: T.dim, faint: T.dim,
    green: T.up, red: T.down, blue: T.accent, card: T.surface, muted: T.dim, "line-2": T.line,
    sans: T.sans, display: T.display, serif: T.display,
  };
  return String(html || "").replace(/var\(--([a-z0-9-]+)\)/g, (full, name) => map[name] || full);
}

export const FONT_HREF = "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@800&family=Inter:wght@400;500;600;700&family=Space+Grotesk:wght@500;700&display=swap";

// The old equal-square heatmap. Kept so the before page stays the before page.
export const LEGACY_HEAT_CSS = `
.lg-page{margin:0;background:#0c0d10;color:#f4f4f6;font:12px/1.3 "Segoe UI",sans-serif;padding:12px}
.lg-heat{display:grid;grid-template-columns:120px repeat(var(--m), minmax(54px,1fr));gap:3px;min-width:520px}
.lg-h{color:#9a9aa3;font-size:11px;min-height:18px}
.lg-name{display:flex;gap:6px;align-items:center;font-size:11px}
.lg-name img{height:36px;width:36px;object-fit:cover;border-radius:8px}
.lg-c{min-height:28px;border-radius:8px;font-size:11px;display:flex;align-items:center;justify-content:center;background:rgba(255,255,255,.04)}
.lg-up{background:#3ddc84;color:#06210f}
.lg-down{background:#ff7b72;color:#2a0606}
`.trim();
export const HEAD_LINKS = `<link rel="icon" href="/favicon.ico" sizes="32x32"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><meta name="theme-color" content="${T.paper}"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="preload" as="style" href="${FONT_HREF}" onload="this.onload=null;this.rel='stylesheet'">`;
const LOGO_APOS = `<svg class="logo-apos" viewBox="0 0 32 38" aria-hidden="true" focusable="false"><path d="M16 10 V5" stroke="#161616" stroke-width="3" stroke-linecap="round"/><path d="M15 6 C10 1 4 1 2 2 C2 7 7 10 15 8 Z" fill="#5DBB4A" stroke="#161616" stroke-width="2.2" stroke-linejoin="round"/><path d="M17 6 C22 1 28 1 30 2 C30 7 25 10 17 8 Z" fill="#5DBB4A" stroke="#161616" stroke-width="2.2" stroke-linejoin="round"/><circle cx="16" cy="24" r="11.5" fill="#FFD02E" stroke="#161616" stroke-width="2.6"/><ellipse cx="11.6" cy="23" rx="1.7" ry="2.8" fill="#161616"/><ellipse cx="20.4" cy="23" rx="1.7" ry="2.8" fill="#161616"/><ellipse cx="8.6" cy="27.6" rx="2.1" ry="1.25" fill="#F28BA8"/><ellipse cx="23.4" cy="27.6" rx="2.1" ry="1.25" fill="#F28BA8"/><path d="M12.8 28.4 Q16 30.8 19.2 28.4" fill="none" stroke="#161616" stroke-width="2" stroke-linecap="round"/></svg>`;
export function logoHtml(href = "/") {
  return `<a class="logo" href="${String(href || "/")}" aria-label="Catch'em home"><span class="logo-word">catch</span>${LOGO_APOS}<span class="logo-word logo-em">em</span><span class="logo-dot" aria-hidden="true"></span></a>`;
}
export const FAVICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="${T.paper}"/><g transform="rotate(-8 16 16)"><rect x="8" y="5" width="16" height="22" rx="3" fill="${T.brand}" stroke="${T.ink}" stroke-width="2"/><path d="M12 18 L16 13 L20 18" fill="none" stroke="${T.ink}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`;

// Workers have no Buffer (no nodejs_compat), so the icons are built from plain Uint8Array.
const be32 = (a, v, o) => { a[o] = (v >>> 24) & 255; a[o + 1] = (v >>> 16) & 255; a[o + 2] = (v >>> 8) & 255; a[o + 3] = v & 255; };
const le16 = (a, v, o) => { a[o] = v & 255; a[o + 1] = (v >>> 8) & 255; };
const le32 = (a, v, o) => { le16(a, v & 0xffff, o); le16(a, (v >>> 16) & 0xffff, o + 2); };
const joinBytes = (parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out; };
function pngChunk(type, data) {
  const table = pngChunk.crc || (pngChunk.crc = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })());
  const len = data.length;
  const out = new Uint8Array(12 + len);
  be32(out, len, 0);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  let c = 0xffffffff;
  for (let i = 4; i < 8 + len; i++) c = table[(c ^ out[i]) & 255] ^ (c >>> 8);
  be32(out, (c ^ 0xffffffff) >>> 0, 8 + len);
  return out;
}
function hexRgb(hex) {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function drawMark(size) {
  const [pr, pg, pb] = hexRgb(T.paper);
  const [br, bgc, bb] = hexRgb(T.brand);
  const [ir, ig, ib] = hexRgb(T.ink);
  const raw = new Uint8Array(size * size * 3);
  const cx = size / 2, cy = size / 2;
  const ang = 8 * Math.PI / 180;
  const cos = Math.cos(ang), sin = Math.sin(ang);
  const cardW = size * 0.46, cardH = size * 0.66, rad = size * 0.08;
  const border = Math.max(2, Math.round(size * 0.035));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      const lx = dx * cos - dy * sin, ly = dx * sin + dy * cos;
      const ax = Math.abs(lx), ay = Math.abs(ly);
      const box = (w, h, r) => {
        if (ax <= w / 2 - r && ay <= h / 2) return true;
        if (ay <= h / 2 - r && ax <= w / 2) return true;
        const ox = ax - (w / 2 - r), oy = ay - (h / 2 - r);
        return ox >= 0 && oy >= 0 && ox * ox + oy * oy <= r * r;
      };
      const inside = box(cardW, cardH, rad);
      const core = inside && box(cardW - border * 2, cardH - border * 2, Math.max(1, rad - border));
      let r = pr, g = pg, b = pb;
      if (inside && !core) { r = ir; g = ig; b = ib; }
      else if (core) { r = br; g = bgc; b = bb; }
      const y1 = -cardH * 0.02, y2 = cardH * 0.16, x1 = -cardW * 0.22, x2 = cardW * 0.22;
      const thick = Math.max(1.6, size * 0.035);
      const span = x2 - x1;
      const t = (lx - x1) / span;
      if (inside && t >= 0 && t <= 1) {
        const peak = t < 0.5 ? y2 + (y1 - y2) * (t / 0.5) : y1 + (y2 - y1) * ((t - 0.5) / 0.5);
        if (Math.abs(ly - peak) <= thick / 2) { r = ir; g = ig; b = ib; }
      }
      const o = (y * size + x) * 3;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b;
    }
  }
  return raw;
}
function adler32(buf) {
  let a = 1, b = 0;
  const MOD = 65521;
  for (let i = 0; i < buf.length; i++) {
    a += buf[i];
    b += a;
    if ((i & 4095) === 4095) { a %= MOD; b %= MOD; }
  }
  a %= MOD; b %= MOD;
  return ((b << 16) | a) >>> 0;
}
function zlibStore(data) {
  const chunks = [new Uint8Array([0x78, 0x01])];
  const MAX = 65535;
  let off = 0;
  do {
    const n = Math.min(MAX, data.length - off);
    const last = off + n >= data.length;
    const hdr = new Uint8Array(5);
    hdr[0] = last ? 1 : 0;
    le16(hdr, n, 1);
    le16(hdr, (n ^ 0xffff) & 0xffff, 3);
    chunks.push(hdr);
    if (n) chunks.push(data.subarray(off, off + n));
    off += n;
  } while (off < data.length);
  const tail = new Uint8Array(4);
  be32(tail, adler32(data), 0);
  chunks.push(tail);
  return joinBytes(chunks);
}
function encodePng(size, rgb) {
  const ihdr = new Uint8Array(13);
  be32(ihdr, size, 0);
  be32(ihdr, size, 4);
  ihdr[8] = 8; ihdr[9] = 2;
  const rows = new Uint8Array(size * (1 + size * 3));
  for (let y = 0; y < size; y++) {
    const row = y * (1 + size * 3);
    rows[row] = 0;
    rows.set(rgb.subarray(y * size * 3, (y + 1) * size * 3), row + 1);
  }
  const sig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  return joinBytes([sig, pngChunk("IHDR", ihdr), pngChunk("IDAT", zlibStore(rows)), pngChunk("IEND", new Uint8Array(0))]);
}
let applePng, favIco;
export function appleTouchPng() {
  if (!applePng) applePng = encodePng(180, drawMark(180));
  return applePng;
}
export function faviconIco() {
  if (!favIco) {
    const png = encodePng(32, drawMark(32));
    const hdr = new Uint8Array(22);
    le16(hdr, 0, 0); le16(hdr, 1, 2); le16(hdr, 1, 4);
    hdr[6] = 32; hdr[7] = 32;
    le16(hdr, 1, 10); le16(hdr, 32, 12);
    le32(hdr, png.length, 14); le32(hdr, 22, 18);
    favIco = joinBytes([hdr, png]);
  }
  return favIco;
}

export const DESIGN_CSS = `
${ROOT_CSS}
.ds-page{background:var(--paper);color:var(--ink);font-family:var(--sans)}
.ds-tile{display:grid;grid-template-columns:96px minmax(0,1fr);gap:${T.space3};background:var(--surface);border:1px solid var(--line);border-radius:${T.radiusMd};padding:${T.space3};color:var(--ink);text-decoration:none;box-shadow:var(--shadow)}
.ds-tile img,.ds-fall{width:96px;height:132px;object-fit:contain;border-radius:${T.radiusSm};background:var(--raised)}
.ds-fall{display:flex;align-items:flex-end;padding:${T.space2};box-sizing:border-box;color:var(--ink);font:600 ${T.size1}/1.2 var(--sans)}
.ds-name{margin:0;font:600 ${T.size3}/1.25 var(--display)}
.ds-meta{margin:${T.space1} 0 0;color:var(--dim);font:500 ${T.size1}/1.3 var(--sans)}
.ds-price{margin:${T.space2} 0 0;font:600 ${T.size2}/1.3 var(--sans)}
.ds-chip{display:inline-block;margin-top:${T.space2};border-radius:999px;padding:2px ${T.space2};font:600 ${T.size1}/1.4 var(--sans)}
.ds-chip.up{color:var(--up);background:var(--up-bg)}
.ds-chip.down{color:var(--down);background:var(--down-bg)}
.ds-spark{display:block;width:100%;height:36px;margin-top:${T.space2}}
.ds-section{margin:0 0 ${T.space4}}
.ds-section h2{margin:0;font:600 ${T.size4}/1.2 var(--display);color:var(--ink)}
.ds-note{margin:${T.space1} 0 0;color:var(--dim);font:500 ${T.size2}/1.4 var(--sans)}
.ds-note a{color:var(--ink);text-decoration:underline;text-underline-offset:2px}
.ds-empty{background:var(--surface);border:1px solid var(--line);border-radius:${T.radiusLg};padding:${T.space5};color:var(--ink)}
.ds-empty h2{margin:0 0 ${T.space2};font:600 ${T.size4}/1.2 var(--display)}
.ds-filters{display:flex;flex-wrap:wrap;gap:${T.space2};align-items:center}
.ds-filters a,.ds-filters button,.ds-btn{min-height:44px;min-width:44px;border-radius:999px;padding:0 ${T.space4};font:600 ${T.size2}/44px var(--sans);text-decoration:none;border:1px solid var(--line);background:var(--surface);color:var(--ink)}
.ds-btn-primary,.ds-filters [aria-current="true"]{background:var(--brand);color:var(--brand-ink);border-color:var(--brand)}
.ds-btn:focus-visible,.ds-tile:focus-visible,.ds-filters a:focus-visible{outline:none;box-shadow:var(--focus)}
.ds-sheet{margin-top:${T.space2}}
.ds-sheet summary{min-height:44px;display:flex;align-items:center;cursor:pointer;color:var(--ink)}
@media (min-width:900px){
  .ds-tile{grid-template-columns:120px minmax(0,1fr)}
  .ds-tile img,.ds-fall{width:120px;height:164px}
  .ds-sheet{display:none}
}
`.trim();


function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => {
    if (ch === "&") return "&" + "amp;";
    if (ch === "<") return "&" + "lt;";
    if (ch === ">") return "&" + "gt;";
    if (ch === '"') return "&" + "quot;";
    return "&#" + "39;";
  });
}

function day(value) {
  const m = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? m[0] : "";
}

function money(n) {
  const v = Number(n);
  if (!(v > 0)) return "";
  return "$" + v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function sparkPoints(points) {
  const out = [];
  for (const row of points || []) {
    const d = day(Array.isArray(row) ? row[0] : row?.d);
    const v = Number(Array.isArray(row) ? row[1] : row?.v);
    if (!d || !(v > 0)) continue;
    if (out.length && out[out.length - 1][0] === d) out[out.length - 1] = [d, v];
    else out.push([d, v]);
  }
  out.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  return out.length >= 2 ? out : [];
}

export function tileSpark(points) {
  const rows = sparkPoints(points);
  if (rows.length < 2) return "";
  const vals = rows.map((row) => row[1]);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const w = 160;
  const h = 36;
  const pts = rows.map((row, i) => {
    const x = rows.length === 1 ? 0 : (i / (rows.length - 1)) * w;
    const y = h - ((row[1] - min) / span) * (h - 4) - 2;
    return x.toFixed(1) + "," + y.toFixed(1);
  });
  const up = rows[rows.length - 1][1] >= rows[0][1];
  const color = up ? T.up : T.down;
  return `<svg class="ds-spark" viewBox="0 0 ${w} ${h}" role="img" aria-label="30 day price"><polyline fill="none" stroke="${color}" stroke-width="2" points="${pts.join(" ")}"/></svg>`;
}

// Pictures this site serves itself: the card picture proxy, the card id picture, and passed sealed cutouts.
// allowedImageUrl only takes absolute https URLs on the two allowed hosts, so these paths need their own check.
export function localImageUrl(value) {
  const raw = String(value || "").trim();
  if (/^\/data\/editor\/tcg\/[a-z0-9]+\/[A-Za-z0-9._-]+$/.test(raw)) return raw;
  if (/^\/api\/card-img\?pid=\d+$/.test(raw)) return raw;
  if (/^\/data\/cutouts\/[A-Za-z0-9._-]+\.(webp|png)$/.test(raw)) return raw;
  return "";
}

function imageHtml(item) {
  const src = localImageUrl(item?.image) || allowedImageUrl(item?.image);
  const name = esc(item?.name || "Item");
  if (!src) return `<div class="ds-fall" role="img" aria-label="${name}">${name}</div>`;
  return `<img src="${esc(src)}" alt="" width="120" height="164">`;
}

export function priceBlock(item) {
  const price = money(item?.price);
  const date = day(item?.priceDate || item?.asOf);
  const source = String(item?.source || "").replace(/\s+/g, " ").trim();
  if (!price || !date || !source) return "";
  return `<p class="ds-price">${esc(price)} <span class="ds-meta">${esc(source)}, ${esc(date)}</span></p>`;
}

export function itemTile(item = {}) {
  const name = String(item.name || "").replace(/\s+/g, " ").trim();
  if (!name) return "";
  const set = String(item.set || "").replace(/\s+/g, " ").trim();
  const num = String(item.number || item.num || "").replace(/\s+/g, " ").trim();
  const meta = [set, num].filter(Boolean).join(" ");
  const pct = Number(item.changePct);
  const window = String(item.changeWindow || "").replace(/\s+/g, " ").trim();
  const chip = Number.isFinite(pct) && window
    ? `<span class="ds-chip ${pct < 0 ? "down" : "up"}">${pct > 0 ? "+" : ""}${pct.toFixed(1)}% ${esc(window)}</span>`
    : "";
  const href = String(item.href || "");
  const inner = `${imageHtml(item)}<div><p class="ds-name">${esc(name)}</p>${meta ? `<p class="ds-meta">${esc(meta)}</p>` : ""}${priceBlock(item)}${tileSpark(item.spark)}${chip}</div>`;
  if (href.startsWith("/")) return `<a class="ds-tile" href="${esc(href)}">${inner}</a>`;
  return `<article class="ds-tile">${inner}</article>`;
}

export function statRow(label, value, note = "") {
  const name = String(label || "").trim();
  const shown = String(value ?? "").trim();
  if (!name || !shown) return "";
  const extra = String(note || "").trim();
  return `<p class="ds-meta"><b>${esc(name)}</b> ${esc(shown)}${extra ? " " + esc(extra) : ""}</p>`;
}

export function sectionHead({ title = "", note = "", href = "", link = "How it's made" } = {}) {
  const head = String(title || "").trim();
  if (!head) return "";
  const line = String(note || "").trim();
  const to = String(href || "");
  const made = to.startsWith("/") ? ` <a href="${esc(to)}">${esc(link)}</a>` : "";
  return `<header class="ds-section"><h2>${esc(head)}</h2>${line || made ? `<p class="ds-note">${esc(line)}${made}</p>` : ""}</header>`;
}

export function emptyState(title, line) {
  const head = String(title || "").trim();
  if (!head) return "";
  const body = String(line || "").trim();
  return `<section class="ds-empty"><h2>${esc(head)}</h2>${body ? `<p class="ds-note">${esc(body)}</p>` : ""}</section>`;
}

export function filterBar({ options = [], active = "", sheet = [] } = {}) {
  const chips = (options || []).map((row) => {
    const href = String(row.href || "");
    if (!href.startsWith("/")) return "";
    const on = row.id === active;
    return `<a href="${esc(href)}"${on ? ' aria-current="true"' : ""}>${esc(row.label || "")}</a>`;
  }).join("");
  const extra = (sheet || []).map((row) => {
    const href = String(row.href || "");
    if (!href.startsWith("/")) return "";
    return `<a href="${esc(href)}">${esc(row.label || "")}</a>`;
  }).join("");
  const panel = extra ? `<details class="ds-sheet"><summary>Filters</summary><div class="ds-filters">${extra}</div></details>` : "";
  return `<div class="ds-filters" role="group">${chips}</div>${panel}`;
}

export function buttonPrimary(label, href) {
  const text = String(label || "").trim();
  const to = String(href || "");
  if (!text || !to.startsWith("/")) return "";
  return `<a class="ds-btn ds-btn-primary" href="${esc(to)}">${esc(text)}</a>`;
}

export function buttonSecondary(label, href) {
  const text = String(label || "").trim();
  const to = String(href || "");
  if (!text || !to.startsWith("/")) return "";
  return `<a class="ds-btn" href="${esc(to)}">${esc(text)}</a>`;
}
