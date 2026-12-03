// Real state of outbound channels. A channel stays off until a sender exists.
// WATCH_ALERTS stays off. This module does not send mail or Discord messages.

export const DISCORD_INVITE = "https://discord.gg/fUSjxDX4Hy";
export const DISCORD_INVITE_WEB = "https://discord.com/invite/fUSjxDX4Hy";

export const CHANNELS = {
  discordDm: { live: false },
  emailDigest: { live: false },
};

export const DISCORD_OFF = "Discord messages from Catch'em are not on yet. Join the server to follow along.";
export const EMAIL_OFF = "Email digests are not on yet.";

const PROMISE = /can go out|will send|Digests can send|comes by Discord DM|will arrive|will use it when they go live|stay short for now/i;

export function channelLive(id) {
  return CHANNELS[id]?.live === true;
}

export function deliveryHtml(id) {
  if (id === "discordDm") {
    if (channelLive("discordDm")) {
      return `<p class="delivery-status" data-channel="discordDm" data-live="1"><a href="/auth/discord">Connect Discord</a> Discord DM is on.</p>`;
    }
    return `<p class="delivery-status" data-channel="discordDm" data-live="0">Discord DM. ${DISCORD_OFF} <a href="${DISCORD_INVITE}">Join the server</a>. <a href="${DISCORD_INVITE_WEB}">Open in browser</a>.</p>`;
  }
  if (id === "emailDigest") {
    if (channelLive("emailDigest")) {
      return `<p class="delivery-status" data-channel="emailDigest" data-live="1">Email digest is on.</p>`;
    }
    return `<p class="delivery-status" data-channel="emailDigest" data-live="0">${EMAIL_OFF}</p>`;
  }
  return "";
}

export function inviteWithBrowser(label = "Join the Discord") {
  return `<a href="${DISCORD_INVITE}" rel="noopener">${label}</a> <a href="${DISCORD_INVITE_WEB}">Open in browser</a>`;
}

export function promisesOffChannel(html) {
  if (channelLive("discordDm") && channelLive("emailDigest")) return false;
  return PROMISE.test(String(html || ""));
}
