// Em avatar: transparent master, tab icons, and the default share image.
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import worker from "../src/index.mjs";
import { ICON_LINKS } from "../src/design.mjs";
import { addShareMeta } from "../src/seo.mjs";
import { renderFeed, renderCard } from "../src/ui.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
let fail = 0;
const t = (name, ok) => { console.log((ok ? "  ok " : "  FAIL") + " " + name); if (!ok) fail++; };

function decodePng(bytes) {
  const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (u[0] !== 137 || u[1] !== 80 || u[2] !== 78 || u[3] !== 71) throw new Error("not a png");
  let i = 8;
  let width = 0, height = 0, color = 0;
  const idats = [];
  while (i + 12 <= u.length) {
    const len = (u[i] << 24) | (u[i + 1] << 16) | (u[i + 2] << 8) | u[i + 3];
    const type = String.fromCharCode(u[i + 4], u[i + 5], u[i + 6], u[i + 7]);
    const data = u.subarray(i + 8, i + 8 + len);
    if (type === "IHDR") {
      width = (data[0] << 24) | (data[1] << 16) | (data[2] << 8) | data[3];
      height = (data[4] << 24) | (data[5] << 16) | (data[6] << 8) | data[7];
      color = data[9];
    } else if (type === "IDAT") idats.push(data);
    else if (type === "IEND") break;
    i += 12 + len;
  }
  const packed = new Uint8Array(idats.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const part of idats) { packed.set(part, o); o += part.length; }
  const raw = inflateSync(packed);
  const bpp = color === 6 ? 4 : color === 2 ? 3 : 0;
  if (!bpp) throw new Error("unsupported png color " + color);
  const stride = width * bpp;
  const out = new Uint8Array(height * stride);
  let prev = new Uint8Array(stride);
  let pos = 0;
  const paeth = (left, up, ul) => {
    const p = left + up - ul;
    const pa = Math.abs(p - left), pb = Math.abs(p - up), pc = Math.abs(p - ul);
    if (pa <= pb && pa <= pc) return left;
    if (pb <= pc) return up;
    return ul;
  };
  for (let y = 0; y < height; y++) {
    const filter = raw[pos++];
    const row = raw.subarray(pos, pos + stride);
    pos += stride;
    const cur = out.subarray(y * stride, (y + 1) * stride);
    for (let x = 0; x < stride; x++) {
      const left = x >= bpp ? cur[x - bpp] : 0;
      const up = prev[x];
      const ul = x >= bpp ? prev[x - bpp] : 0;
      let v = row[x];
      if (filter === 1) v += left;
      else if (filter === 2) v += up;
      else if (filter === 3) v += (left + up) >> 1;
      else if (filter === 4) v += paeth(left, up, ul);
      cur[x] = v & 255;
    }
    prev = cur;
  }
  return { width, height, color, bpp, data: out };
}

function pixel(img, x, y) {
  const i = (y * img.width + x) * img.bpp;
  const d = img.data;
  return [d[i], d[i + 1], d[i + 2], img.bpp === 4 ? d[i + 3] : 255];
}

function hasGreen(img) {
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const [r, g, b, a] = pixel(img, x, y);
      if (a > 80 && g > 90 && g > r + 12 && g > b + 12) return true;
    }
  }
  return false;
}

function hasYellow(img) {
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const [r, g, b, a] = pixel(img, x, y);
      if (a > 80 && r > 200 && g > 160 && b < 140) return true;
    }
  }
  return false;
}

function hasEyeWhite(img) {
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const [r, g, b, a] = pixel(img, x, y);
      if (a > 200 && r > 245 && g > 245 && b > 245) return true;
    }
  }
  return false;
}

function blueCount(img) {
  let n = 0;
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      const [r, g, b, a] = pixel(img, x, y);
      if (a > 40 && b > 80 && b > r + 25 && b > g + 15) n++;
    }
  }
  return n;
}

const home = readFileSync(join(root, "index.html"), "utf8");
t("home links the Em favicon files", home.includes(ICON_LINKS) && !home.includes("/favicon.svg"));
t("home default og and twitter image stay on og.png", home.includes('property="og:image" content="https://catchemtcg.com/og.png"') && home.includes('name="twitter:image" content="https://catchemtcg.com/og.png"') && home.includes('property="og:image:width" content="1200"') && home.includes('property="og:image:height" content="630"'));

const feed = renderFeed({});
t("feed links the Em favicon files", feed.includes(ICON_LINKS) && !feed.includes("/favicon.svg"));
t("feed default og and twitter image stay on og.png", feed.includes('property="og:image" content="https://catchemtcg.com/og.png"') && feed.includes('name="twitter:image" content="https://catchemtcg.com/og.png"'));

const card = renderCard({ id: "base1-4", name: "Charizard", number: "4", setName: "Base", kind: "card" });
t("a card page links the Em favicon files", card.includes(ICON_LINKS) && !card.includes("/favicon.svg"));

const product = addShareMeta("<html><head><title>Lost Origin Elite Trainer Box · Catch'em</title></head><body></body></html>", "/p/tcgcsv-277335", "product");
t("a product page still uses its own share image", product.includes('og:image" content="https://catchemtcg.com/og/product/tcgcsv-277335.png"') && product.includes('twitter:image" content="https://catchemtcg.com/og/product/tcgcsv-277335.png"') && !product.includes('og:image" content="https://catchemtcg.com/og.png"'));

const master = decodePng(readFileSync(join(root, "img/em/em-approved-avatar-transparent.png")));
const corners = [[0, 0], [master.width - 1, 0], [0, master.height - 1], [master.width - 1, master.height - 1]].map(([x, y]) => pixel(master, x, y));
t("transparent master corners are clear", master.width === 1600 && master.height === 1600 && corners.every((p) => p[3] === 0));
t("transparent master still has the character", hasYellow(master) && hasGreen(master) && hasEyeWhite(master));

const og = decodePng(Buffer.from(readFileSync(join(root, "og.png.b64"), "utf8").replace(/\s+/g, ""), "base64"));
const ogCorner = pixel(og, 0, 0);
t("default og.png is 1200x630 on paper", og.width === 1200 && og.height === 630 && ogCorner[0] === 247 && ogCorner[1] === 245 && ogCorner[2] === 240);
t("default og.png is Em with no blue", hasYellow(og) && hasGreen(og) && blueCount(og) === 0);

const env = { ASSETS: { fetch: async () => new Response("", { status: 404 }) } };
const icoRes = await worker.fetch(new Request("https://catchemtcg.com/favicon.ico"), env);
const png32Res = await worker.fetch(new Request("https://catchemtcg.com/favicon-32.png"), env);
const png16Res = await worker.fetch(new Request("https://catchemtcg.com/favicon-16.png"), env);
const appleRes = await worker.fetch(new Request("https://catchemtcg.com/apple-touch-icon.png"), env);
const svgRes = await worker.fetch(new Request("https://catchemtcg.com/favicon.svg"), env);
const ico = new Uint8Array(await icoRes.arrayBuffer());
const png32 = decodePng(new Uint8Array(await png32Res.arrayBuffer()));
const png16 = decodePng(new Uint8Array(await png16Res.arrayBuffer()));
const apple = decodePng(new Uint8Array(await appleRes.arrayBuffer()));
const svgBytes = new Uint8Array(await svgRes.arrayBuffer());
t("favicon.ico is a 32px Em png", icoRes.status === 200 && icoRes.headers.get("content-type") === "image/x-icon" && ico[0] === 0 && ico[2] === 1 && ico[22] === 137 && ico[23] === 80 && hasGreen(decodePng(ico.subarray(22))));
t("favicon 32 and 16 are Em", png32Res.status === 200 && png32.width === 32 && png32.height === 32 && hasGreen(png32) && hasYellow(png32) && png16Res.status === 200 && png16.width === 16 && png16.height === 16 && hasGreen(png16));
t("apple touch is the 180 Em png", appleRes.status === 200 && apple.width === 180 && apple.height === 180 && hasGreen(apple) && hasYellow(apple) && blueCount(apple) === 0);
t("legacy favicon.svg path serves the 32px Em png", svgRes.status === 200 && svgRes.headers.get("content-type") === "image/png" && svgBytes[0] === 137 && decodePng(svgBytes).width === 32);

const realBuffer = globalThis.Buffer;
globalThis.Buffer = undefined;
let built = false;
try {
  const design = await import("../src/design.mjs?em-icons");
  const ico2 = design.faviconIco();
  const apple2 = design.appleTouchPng();
  built = ico2[22] === 137 && apple2[0] === 137 && apple2.length > 100;
} catch {
  built = false;
}
globalThis.Buffer = realBuffer;
t("icons still build when Buffer is missing", built);

if (fail) { console.log(fail + " failed"); process.exit(1); }
console.log("em avatar icons ok");
