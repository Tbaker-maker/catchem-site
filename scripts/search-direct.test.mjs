// A direct link to /search?q=... shows the query and a loading state in the first HTML, not "Type at least 2 letters".
import { renderSearch } from "../src/ui.mjs";
let fail = 0;
const t = (n, ok) => { console.log((ok ? "ok   " : "FAIL ") + n); if (!ok) fail++; };
const direct = renderSearch({ q: "fake card name" });
t("the input already holds the query", /<input id="q"[^>]*value="fake card name"/.test(direct));
t("the status line says it is searching, not that letters are needed", direct.includes('id="meta">Searching for fake card name.</p>') && !direct.includes('id="meta">Type at least 2 letters.'));
t("loading rows are in the first HTML", /<div id="list"><div class="skel-row"/.test(direct));
t("the data the search needs is preloaded", direct.includes('rel="preload" href="/data/feed/search/manifest.json" as="fetch"'));
const hostile = renderSearch({ q: '"><script>x</script>' });
t("a hostile query is escaped", !hostile.includes("<script>x</script>") && hostile.includes("&lt;script&gt;"));
const bare = renderSearch({});
t("with no query the page is unchanged", bare.includes('id="meta">Type at least 2 letters.</p><div id="list"></div>') && !/<input id="q"[^>]*value=/.test(bare) && !bare.includes("search/manifest.json\" as=\"fetch\""));
t("one letter is not a query", renderSearch({ q: "a" }).includes("Type at least 2 letters."));
if (fail) process.exit(1);
console.log("search direct ok");
