// POST_OFFICE is off unless the worker env is exactly "on".
// Unset, blank, "off", and anything else keep the tools closed.
// The closed page says what is true: a closed beta, not open to the public, nothing on it works yet.
export const POST_OFFICE_HEADING = "Post Office is in closed beta";
export const POST_OFFICE_LINE = "Closed beta means it is not open to the public. The email and social tools are being rebuilt, and nothing on this page is a working tool yet.";

export const CLOSED_BETA_COPY = "Email and social tools, rebuilt. Closed beta.";

const CLOSED_NAV = '<a class="po-beta-link" href="/post-office" data-po="closed">Post Office <span class="po-beta">Closed Beta</span></a>';
const OPEN_NAV = '<a href="/post-office">Make a post</a>';

const CLOSED_TILE = `    <article class="tile post" id="po-beta-tile">
      <div class="ttl">
        <h3>Post Office</h3>
        <span class="po-beta">Closed Beta</span>
      </div>
      <p>${CLOSED_BETA_COPY}</p>
      <a class="more" href="/post-office">Post Office <span aria-hidden="true">→</span></a>
    </article>`;

const OPEN_TILE = `    <article class="tile post">
      <span class="tag open">Open</span>
      <h3>Post Office</h3>
      <p>Every card and every artist. Pick one and the post is ready for X or Facebook.</p>
      <a class="more" href="/post-office">Make a post <span aria-hidden="true">→</span></a>
    </article>`;

export function postOfficeOn(env) {
  return String(env?.POST_OFFICE || "").trim().toLowerCase() === "on";
}

// The baked home page keeps Post Office out of the nav. Flag on adds the live link.
export function paintHomePostOffice(html, on) {
  const src = String(html || "");
  if (!on) return src;
  let next = src.split(CLOSED_NAV).join(OPEN_NAV).split(CLOSED_TILE).join(OPEN_TILE);
  if (!next.includes('href="/post-office">Make a post</a>') && next.includes('<p class="nav-group">Tools</p>')) {
    next = next.replace('<p class="nav-group">Tools</p>', '<p class="nav-group">Tools</p>' + OPEN_NAV);
  }
  return next;
}
