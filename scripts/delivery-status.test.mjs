import { renderAlerts, renderCollection } from "../src/member.mjs";
import { renderReadsPage, saveLine, whereItGoes } from "../src/reads.mjs";
import { CHANNELS, DISCORD_INVITE_WEB, deliveryHtml, promisesOffChannel } from "../src/delivery-status.mjs";
import { readFileSync } from "node:fs";

let fail = 0;
const t = (name, ok, extra = "") => { console.log(`${ok ? "ok  " : "FAIL"} ${name}${ok ? "" : " " + extra}`); if (!ok) fail++; };

const alerts = renderAlerts("");
const collection = renderCollection("");
const reads = renderReadsPage({ picker: true, emailArmed: false, signedIn: false });
const readsOn = renderReadsPage({ picker: true, emailArmed: true, signedIn: false });
const home = readFileSync(new URL("../index.html", import.meta.url), "utf8");

t("discord dm is off", CHANNELS.discordDm.live === false && CHANNELS.emailDigest.live === false);
t("alerts do not promise a discord message", alerts.includes("data-channel=\"discordDm\"") && alerts.includes("data-live=\"0\"") && alerts.includes("Open in browser") && !promisesOffChannel(alerts));
t("collection email is off and the save stays disabled", collection.includes("Email digests are not on yet.") && collection.includes('id="brief-email-save" disabled') && !promisesOffChannel(collection));
t("reads names Discord as off until the email key is set", reads.includes("Discord DM") && reads.includes("Email digests are not on yet.") && !reads.includes('name="email"') && !promisesOffChannel(reads));
t("a keyed reads page can collect an email and still does not promise Discord", readsOn.includes('name="email"') && readsOn.includes("not on yet") && !promisesOffChannel(readsOn));
t("a saved read does not promise a message", saveLine({ saved: true, pipe: true }) === "Saved. Discord messages from Catch'em are not on yet. Join the server to follow along." && !promisesOffChannel(saveLine({ saved: true, pipe: false })));
t("the invite has a web fallback", deliveryHtml("discordDm").includes(DISCORD_INVITE_WEB) && home.includes(DISCORD_INVITE_WEB) && home.includes("Open in browser"));
t("where it goes stays quiet until the email key is set", !whereItGoes({}, { emailArmed: false }).includes("can go out") && whereItGoes({}, { emailArmed: true }).includes('name="email"') && whereItGoes({}, { emailArmed: true }).includes("not on yet"));

if (fail) { console.log(fail + " failed"); process.exit(1); }
console.log("delivery status ok");
