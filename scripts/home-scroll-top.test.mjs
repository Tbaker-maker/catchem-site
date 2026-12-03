// Regression for the live iPhone / Facebook in-app bug: the page could not
// reach the real top, so the sticky header and the first line of the h1
// ("The Pokédex of") sat out of view and "card prices." was the first line.
import { readFileSync } from "node:fs";
const index = readFileSync(new URL("../index.html", import.meta.url), "utf8");
let fail = 0;
const t = (n, ok) => { console.log((ok ? "ok   " : "FAIL ") + n); if (!ok) fail++; };

t("the skip target is main#top and still points there",
  index.includes('<a class="skip" href="#top">Skip to content</a>') &&
  index.includes('<main id="top">'));

t("main#top has a scroll margin that covers the sticky bar and the top safe area",
  /#top\{scroll-margin-top:calc\(56px \+ env\(safe-area-inset-top,\s*0px\)\)\}/.test(index));

t("the sticky header pads and sizes for the top safe area",
  /\.site-bar\{[^}]*padding:env\(safe-area-inset-top,\s*0px\) 16px 0;height:calc\(56px \+ env\(safe-area-inset-top,\s*0px\)\)/.test(index) &&
  /viewport-fit=cover/.test(index));

t("the Menu sheet is pinned to the bottom of the bar, not a fixed 56px",
  (index.match(/\.site-bar nav\{display:none;position:absolute;top:100%;/g) || []).length >= 1 &&
  !/\.site-bar nav\{display:none;position:absolute;top:56px;/.test(index));

t("html and body clip sideways overflow instead of using hidden, which iOS treats as a scrollport",
  /html\{[^}]*overflow-x:clip/.test(index) &&
  /body\{[^}]*overflow-x:clip/.test(index) &&
  !/html\{[^}]*overflow-x:hidden/.test(index) &&
  !/antialiased;overflow-x:hidden/.test(index));

t("the skip link and the email honeypot do not use a large negative left offset",
  !/\.skip\{[^}]*left:-9999px/.test(index) &&
  !/\.hp\{[^}]*left:-5000px/.test(index) &&
  /\.skip\{[^}]*clip:rect\(0 0 0 0\)/.test(index) &&
  /\.hp\{[^}]*clip:rect\(0 0 0 0\)/.test(index) &&
  /\.hp\{[^}]*position:fixed/.test(index));

t("body padding still clears the dock, including the bottom safe area",
  /padding-bottom:calc\(88px \+ env\(safe-area-inset-bottom,\s*0px\)\)/.test(index));

if (fail) process.exit(1);
console.log("home-scroll-top: all ok");
