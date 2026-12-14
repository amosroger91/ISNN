// Public pages Google needs before the channel's OAuth app can leave "Testing"
// (where refresh tokens die after 7 days): a home page and a privacy policy on
// the desk's own domain. They need no sign-in and carry no desk data.
const CONTACT = "amosroger1994@gmail.com";

function page(title, body) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title} · Wellspring Media Sports</title><style>body{font:17px/1.55 system-ui,sans-serif;max-width:40rem;margin:2rem auto;padding:0 1rem;color:#111}
h1{font-size:1.6rem}h2{font-size:1.15rem;margin-top:1.6rem}nav a{margin-right:1rem}</style></head><body>
<nav><a href="/about">About</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></nav>
<h1>${title}</h1>${body}</body></html>`;
}

export const ABOUT_PAGE = page("Wellspring Media Sports", `
<p>Wellspring Media Sports makes a short daily sports news episode and Shorts for its own YouTube channel.</p>
<p>The <b>Wellspring Media Uploader</b> app signs in to that one channel to upload the episodes, set their thumbnails and reply to comments. It is used only by the channel's owner.</p>
<p>Contact: <a href="mailto:${CONTACT}">${CONTACT}</a></p>`);

export const PRIVACY_PAGE = page("Privacy policy", `
<p>Last updated December 14, 2026.</p>
<h2>What the app accesses</h2>
<p>The Wellspring Media Uploader uses Google's YouTube scopes (<code>youtube.upload</code> and <code>youtube.force-ssl</code>) only for the Wellspring Media Sports channel: to upload videos and thumbnails, edit their details, and read and reply to comments on the channel's own videos.</p>
<h2>What is stored</h2>
<p>The channel owner's sign-in token is stored on the owner's own computer and is never shared. Public comment text is read to write replies and is not sold, shared or used for advertising.</p>
<h2>Google API Services</h2>
<p>The app's use of information received from Google APIs adheres to the <a href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including the Limited Use requirements. YouTube data is also governed by the <a href="https://policies.google.com/privacy">Google Privacy Policy</a>.</p>
<h2>Removing access</h2>
<p>Access can be revoked at any time at <a href="https://myaccount.google.com/permissions">myaccount.google.com/permissions</a>.</p>
<p>Questions: <a href="mailto:${CONTACT}">${CONTACT}</a></p>`);

export const TERMS_PAGE = page("Terms of service", `
<p>Last updated December 14, 2026.</p>
<p>The Wellspring Media Uploader is a private tool used only by the owner of the Wellspring Media Sports YouTube channel. It is provided as is, without warranty. Use of YouTube through it is subject to the <a href="https://www.youtube.com/t/terms">YouTube Terms of Service</a>.</p>
<p>Contact: <a href="mailto:${CONTACT}">${CONTACT}</a></p>`);

export function mountPublicPages(app) {
  const send = (html) => (_req, res) => res.set("Cache-Control", "public, max-age=3600").type("html").send(html);
  app.get("/about", send(ABOUT_PAGE));
  app.get("/privacy", send(PRIVACY_PAGE));
  app.get("/terms", send(TERMS_PAGE));
}
