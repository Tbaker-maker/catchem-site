// Copy check before copy or schedule. Advice phrases come from the shared list.
// House rules here are the Post Office rules, not a second advice list.
import ADVICE from "../advice-phrases.mjs";
import { makeChecker } from "../advice-intent.mjs";
import { flagLine } from "../advice-rules.mjs";

export function checkCopy(text, opts = {}) {
  const listingsSold = /\blistings?\b[^.?\n]{0,48}\bsold\b|\bsold\b[^.?\n]{0,48}\blistings?\b/i;
  const sealedCondition = /\b(?:NM|LP|MP|HP|DMG)\b|\bnear mint\b|\blightly played\b|\bmoderately played\b|\bheavily played\b|\bdamaged\b/i;
  const urgency = /\b(?:last chance|act now|don't miss|do not miss|hurry|limited time|going fast|today only)\b/i;
  const hiddenGem = /\bhidden gem\b/i;
  const line = String(text || "");
  if (!line.trim()) return [];
  const personal = !!opts.personal;
  const kind = opts.kind || "";
  const flagger = opts.flagLine || flagLine;
  const flags = [];
  const push = (rule, reason, phrase) => flags.push({ line, rule, reason, phrase: phrase || line, personal });
  for (const flag of flagger(line)) push(flag.rule, flag.reason, flag.phrase);
  if (listingsSold.test(line)) push("listings", "Say listings counted. Do not call a listing sold.", "sold");
  if (kind === "sealed" && sealedCondition.test(line)) push("condition", "Sealed copy does not use a condition label.", "condition");
  if (urgency.test(line)) push("urgency", "No urgency.", "urgency");
  if (hiddenGem.test(line)) push("hidden-gem", "Do not call it a hidden gem.", "hidden gem");
  if (line.includes("No data")) push("no-data", "Do not write No data.", "No data");
  if (/\bnull\b/i.test(line)) push("null", "Do not write null.", "null");
  if (/\bNaN\b/.test(line)) push("nan", "Do not write NaN.", "NaN");
  if (line.includes("0.0%")) push("zero-pct", "Do not write 0.0%.", "0.0%");
  return flags;
}

export function copyGate({ generated = "", personal = "", kind = "", override = false } = {}) {
  const brand = checkCopy(generated, { kind, personal: false });
  const mine = checkCopy(personal, { kind, personal: true });
  const flags = override ? brand.slice() : brand.concat(mine);
  return { ok: flags.length === 0, flags, brand, personal: mine };
}

export function checkerClientJs() {
  return [
    "const ADVICE = " + JSON.stringify(ADVICE) + ";",
    makeChecker.toString(),
    "const CHECKER = makeChecker(ADVICE);",
    "function flagLine(input, opts){ return CHECKER.flagLine(input, opts || {}); }",
    checkCopy.toString(),
    copyGate.toString(),
  ].join("\n");
}
