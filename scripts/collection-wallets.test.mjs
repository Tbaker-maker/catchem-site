// Sub-wallets inside Collection assistance: named piles under the main
// collection, each with its own rows, totals and stats, private by
// default, shareable as its own read-only page only when the owner
// creates the link. Deleting a wallet sends its items back to Main.
import { signSession } from "../src/quota.mjs";
import { resetJsonCache } from "../src/data.mjs";
import { handleMe, normalizeHolding, normalizeWallet, walletIdFor, renderCollection, renderWalletShare } from "../src/member.mjs";
import { pageKind } from "../src/index.mjs";

let fail = 0;
const t = (name, ok, detail) => {
  console.log((ok ? "ok   " : "FAIL ") + name);
  if (!ok) {
    fail++;
    console.log("::error::collection-wallets " + name + (detail ? " " + detail : ""));
  }
};

function mem() {
  const box = new Map();
  return {
    async get(key, type) {
      if (!box.has(key)) return null;
      const value = box.get(key);
      return type === "json" ? JSON.parse(value) : value;
    },
    async put(key, value) { box.set(key, String(value)); },
    async delete(key) { box.delete(key); },
  };
}

// No price files on offer: repricing honestly returns null prices, which
// is enough to prove the wallet plumbing end to end.
const noFetch = async () => new Response("no", { status: 404 });
globalThis.fetch = noFetch;

const secret = "wallet-test-secret";
const store = mem();
const env = { SESSION_SECRET: secret, FEED_KV: store };
const cookie = "ce_session=" + encodeURIComponent(await signSession({ sub: "d:7", premium: false, name: "Blu", avatar: "abc" }, secret));

function me(body) {
  return handleMe(new Request("https://catchemtcg.com/api/me", {
    method: "POST",
    headers: { cookie, "content-type": "application/json" },
    body: JSON.stringify(body),
  }), env);
}
function meGet() {
  return handleMe(new Request("https://catchemtcg.com/api/me", { headers: { cookie } }), env);
}

// Pure helpers.
t("holding keeps a valid wallet id", normalizeHolding({ sku: "tcgcsv-1", wallet: "sell-pile" }).wallet === "sell-pile");
t("holding drops a bad wallet id", normalizeHolding({ sku: "tcgcsv-1", wallet: "Bad Wallet!" }).wallet === "");
t("holding defaults to the main collection", normalizeHolding({ sku: "tcgcsv-1" }).wallet === "");
t("wallet normalizes kind and share", (() => { const w = normalizeWallet({ id: "sell-pile", name: "  Sell   pile ", kind: "sell", share: "0123456789abcdef01234567" }); return w.name === "Sell pile" && w.kind === "sell" && w.share === "0123456789abcdef01234567"; })());
t("wallet with a bad id is refused", normalizeWallet({ id: "Bad!", name: "X" }) === null);
t("wallet ids slug and dedupe", walletIdFor("Sell Pile!", new Set()) === "sell-pile" && walletIdFor("Sell Pile!", new Set(["sell-pile"])) === "sell-pile-2" && walletIdFor("!!!", new Set()) === "wallet");

// Seed two holdings.
resetJsonCache();
await me({ action: "holding", sku: "tcgcsv-101", name: "Alpha Card", kind: "single", qty: 1, price: 10 });
await me({ action: "holding", sku: "tcgcsv-102", name: "Beta Box", kind: "sealed", qty: 1, price: 20 });

// Create a sell wallet.
const created = await (await me({ action: "wallet-create", name: "Sell pile", kind: "sell" })).json();
t("wallet-create answers ok with the wallet", created.ok === true && created.wallets.length === 1 && created.wallets[0].id === "sell-pile" && created.wallets[0].kind === "sell");
t("a fresh wallet is private", created.wallets[0].share === "");
const dup = await (await me({ action: "wallet-create", name: "Sell pile", kind: "custom" })).json();
t("a second wallet with the same name gets its own id", dup.ok === true && dup.wallets.length === 2 && dup.wallets[1].id === "sell-pile-2");

// Move one item in, check the payloads.
const moved = await (await me({ action: "move", id: "tcgcsv-102", wallet: "sell-pile" })).json();
t("move lands the item in the wallet", moved.ok === true && moved.collection.find((r) => r.id === "tcgcsv-102").wallet === "sell-pile" && moved.collection.find((r) => r.id === "tcgcsv-101").wallet === "");
const badMove = await me({ action: "move", id: "tcgcsv-101", wallet: "nope" });
t("moving to a wallet that does not exist is refused", badMove.status === 400);
const got = await (await meGet()).json();
t("GET carries the wallets and the row wallet fields", got.wallets.length === 2 && got.collection.find((r) => r.id === "tcgcsv-102").wallet === "sell-pile");

// Rename.
const renamed = await (await me({ action: "wallet-rename", wallet: "sell-pile-2", name: "Keepers" })).json();
t("rename sticks", renamed.ok === true && renamed.wallets.find((w) => w.id === "sell-pile-2").name === "Keepers");

// Share: private until shared, the page renders, unshare kills it.
const before = await renderWalletShare("0123456789abcdef01234567", { kv: store, stamp: "Dec 8, 2026", fetchImpl: noFetch });
t("no share page exists before sharing", before === null);
const shared = await (await me({ action: "wallet-share", wallet: "sell-pile" })).json();
t("share returns the wallet page url", shared.ok === true && /^\/w\/[a-f0-9]{24}$/.test(shared.shareUrl || ""), shared.shareUrl || "");
const token = (shared.shareUrl || "").slice(3);
resetJsonCache();
const page = await renderWalletShare(token, { kv: store, stamp: "Dec 8, 2026", fetchImpl: noFetch });
t("the shared page renders", typeof page === "string" && page.includes("Sell pile"));
t("the shared page frames a sell wallet as items being moved on", page.includes("items being moved on"));
t("the shared page lists the wallet item", page.includes("Beta Box"));
t("the shared page leaves main-collection items out", !page.includes("Alpha Card"));
t("the shared page names its price source", page.includes("TCGplayer market price"));
const unshared = await (await me({ action: "wallet-unshare", wallet: "sell-pile" })).json();
t("unshare clears the token", unshared.ok === true && unshared.wallets.find((w) => w.id === "sell-pile").share === "");
const gone = await renderWalletShare(token, { kv: store, stamp: "Dec 8, 2026", fetchImpl: noFetch });
t("the shared page is gone after unshare", gone === null);

// Delete: items return to Main.
const shared2 = await (await me({ action: "wallet-share", wallet: "sell-pile" })).json();
const token2 = (shared2.shareUrl || "").slice(3);
const deleted = await (await me({ action: "wallet-delete", wallet: "sell-pile" })).json();
t("delete removes the wallet", deleted.ok === true && deleted.wallets.length === 1 && deleted.wallets[0].id === "sell-pile-2");
t("delete returns its items to the main collection", deleted.collection.find((r) => r.id === "tcgcsv-102").wallet === "");
const gone2 = await renderWalletShare(token2, { kv: store, stamp: "Dec 8, 2026", fetchImpl: noFetch });
t("deleting a wallet kills its share page", gone2 === null);

// Page shell and routing.
const shellHtml = renderCollection("Dec 8, 2026");
t("collection page carries the wallet bar", shellHtml.includes('id="wallet-seg"') && shellHtml.includes('id="wallet-new"') && shellHtml.includes('id="wallet-form"'));
t("collection page client paints the wallet bar", shellHtml.includes("paintWalletBar()") && shellHtml.includes("catchem-wallets"));
t("the /w/ route is a wallet share page", pageKind("/w/0123456789abcdef01234567") === "wallet-share");

if (fail) {
  console.log("collection-wallets: " + fail + " failed");
  process.exit(1);
}
console.log("collection-wallets: all ok");
