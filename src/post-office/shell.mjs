// Tyler-only studio. Without owner mode this is the public Closed Beta page.
import { renderPostClosed } from "../ui.mjs";
import { pageChrome } from "../ui.mjs";
import { ownerBootTag } from "./owner.mjs";

const EMPTY = "Open any card and tap Make a post.";

export function renderStudio({ owner = false } = {}) {
  const boot = ownerBootTag();
  if (!owner) {
    const closed = renderPostClosed({});
    if (closed.includes("</body>")) return closed.replace("</body>", boot + "</body>");
    return closed + boot;
  }
  const body = `<main id="main" tabindex="-1" class="wrap po-studio">
<h1>Post Office</h1>
<p class="po-empty">${EMPTY}</p>
</main>`;
  const page = pageChrome("Post Office", body, "Post Office", "", "", false);
  if (page.includes("</body>")) return page.replace("</body>", boot + "</body>");
  return page + boot;
}
