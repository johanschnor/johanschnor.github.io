"use strict";
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;" }[c]));
const TYPES = ["WEB", "PAGE", "GIT", "MCP", "NPM", "ZIP", "MAIL"];
const KEY = "copy-my-landingpage";
const HINTS = { mail:"you@example.com", linkedin:"linkedin.com/in/you", github:"github.com/you", mcp:"Link to your MCP" };

const START = () => ({
  name:"",
  links:["Mail", "LinkedIn", "GitHub", "MCP"].map(label => ({ label, url:"" })),
  folders:["Project 1", "Project 2", "Project 3"].map(name => ({ name, meta:"", desc:"", files:[] })),
});

/* ---------- State, kept in this browser so a reload loses nothing ---------- */
let state = START();
try {
  const saved = JSON.parse(localStorage.getItem(KEY));
  if (saved && Array.isArray(saved.links) && Array.isArray(saved.folders)) state = saved;
} catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };

/* ---------- Links ---------- */
// People write "github.com/me" or an email address. Turn it into a link that works.
function toLink(raw) {
  const s = raw.trim();
  if (!s) return "";
  if (/^(https?:\/\/|mailto:|tel:)/i.test(s)) return s;
  if (/^(\/|\.\.?\/|#)/.test(s)) return s;
  if (/^[^\/:]+\.(html?|pdf|zip|png|jpe?g)$/i.test(s)) return encodeURI(s); // a file next to index.html
  if (/^[^\s@\/]+@[^\s@\/]+$/.test(s)) return "mailto:" + s;
  if (/^[a-z][a-z0-9+.-]*:(?!\d)/i.test(s)) return ""; // javascript: and the like
  return "https://" + s;
}
function guessType(raw) {
  const s = toLink(raw).toLowerCase();
  if (s.startsWith("mailto:")) return "MAIL";
  if (/\.(zip|mcpb)([?#]|$)/.test(s)) return "ZIP";
  if (/^https?:\/\/(www\.)?(github|gitlab)\.com\//.test(s)) return "GIT";
  if (/^https?:\/\/(www\.)?npmjs\.com\//.test(s)) return "NPM";
  if (/^https?:\/\/([^/]*\.)?mcp|\/mcp([/?#]|$)/.test(s)) return "MCP";
  if (s && !/^(https?|tel):/.test(s)) return "PAGE";
  return "WEB";
}

/* ---------- The page ---------- */
function renderGrid() {
  $("empty").hidden = state.folders.length > 0;
  $("grid").innerHTML = state.folders.map((f, i) =>
    `<li><button class="item" type="button" data-i="${i}" aria-haspopup="dialog">
       <svg viewBox="0 0 96 76" aria-hidden="true"><use href="#folder"/></svg><span>${esc(f.name || "New folder")}</span></button></li>`).join("");
}
function renderLinks() {
  $("links").innerHTML = state.links.map((l, i) =>
    `<li data-i="${i}"><input data-k="label" aria-label="Link name" placeholder="Name" value="${esc(l.label)}">
       <input data-k="url" aria-label="Address for ${esc(l.label || "link")}" placeholder="${esc(HINTS[l.label.trim().toLowerCase()] || "example.com")}" value="${esc(l.url)}" autocapitalize="off" spellcheck="false">
       <button class="x" type="button" aria-label="Remove ${esc(l.label || "link")}">×</button></li>`).join("");
}
$("links").addEventListener("input", e => {
  state.links[e.target.closest("li").dataset.i][e.target.dataset.k] = e.target.value; save();
});
$("links").addEventListener("click", e => {
  if (!e.target.closest(".x")) return;
  const i = +e.target.closest("li").dataset.i, [gone] = state.links.splice(i, 1);
  save(); renderLinks();
  toast(`${gone.label || "Link"} removed`, () => { state.links.splice(i, 0, gone); save(); renderLinks(); });
});
$("add-link").addEventListener("click", () => {
  state.links.push({ label:"", url:"" }); save(); renderLinks();
  $("links").lastElementChild.querySelector("input").focus();
});
$("name").addEventListener("input", e => { state.name = e.target.value; save(); });

/* ---------- + menu ---------- */
function menu(show) { $("menu").hidden = !show; $("add").setAttribute("aria-expanded", show); }
$("add").addEventListener("click", () => { menu($("menu").hidden); if (!$("menu").hidden) $("new-folder").focus(); });
document.addEventListener("click", e => { if (!e.target.closest(".top")) menu(false); });
document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("menu").hidden) { menu(false); $("add").focus(); } });
$("new-folder").addEventListener("click", () => {
  menu(false);
  state.folders.push({ name:"", meta:"", desc:"", files:[] }); save(); renderGrid();
  openFolder(state.folders.length - 1);
});

/* ---------- Dialogs ---------- */
document.querySelectorAll("dialog").forEach(d => {
  let downOnBackdrop = false; // selecting text and letting go outside must not close the window
  d.addEventListener("pointerdown", e => { downOnBackdrop = e.target === d; });
  d.addEventListener("click", e => {
    if (e.target.closest("[data-close]") || (e.target === d && downOnBackdrop)) d.close();
  });
});

/* ---------- One folder ---------- */
let at = -1;
function openFolder(i) {
  at = i;
  const f = state.folders[i];
  $("ftitle").textContent = f.name || "New folder";
  $("f-name").value = f.name; $("f-desc").value = f.desc; $("f-meta").value = f.meta;
  renderFiles(); arrows();
  if (!$("folder-dialog").open) $("folder-dialog").showModal();
  $("f-name").focus();
}
function arrows() { $("left").disabled = at === 0; $("right").disabled = at === state.folders.length - 1; }
function renderFiles() {
  $("files").innerHTML = state.folders[at].files.map((x, i) =>
    `<li data-i="${i}"><input data-k="label" aria-label="File name" placeholder="Name" value="${esc(x.label)}">
       <input data-k="url" aria-label="File link" placeholder="Link" value="${esc(x.url)}" autocapitalize="off" spellcheck="false">
       <select data-k="type" aria-label="File badge">${TYPES.map(t => `<option${t === x.type ? " selected" : ""}>${t}</option>`).join("")}</select>
       <button class="x" type="button" aria-label="Remove ${esc(x.label || "file")}">×</button></li>`).join("");
}
$("grid").addEventListener("click", e => { const b = e.target.closest(".item"); if (b) openFolder(+b.dataset.i); });
for (const k of ["name", "desc", "meta"]) $("f-" + k).addEventListener("input", e => {
  state.folders[at][k] = e.target.value; save();
  if (k === "name") { $("ftitle").textContent = e.target.value || "New folder"; renderGrid(); }
});
$("f-name").addEventListener("keydown", e => { if (e.key === "Enter") $("folder-dialog").close(); });
$("files").addEventListener("input", e => {
  const li = e.target.closest("li"), x = state.folders[at].files[li.dataset.i], k = e.target.dataset.k;
  x[k] = e.target.value;
  if (k === "type") x.picked = true;
  if (k === "url" && !x.picked) li.querySelector("select").value = x.type = guessType(x.url);
  save();
});
$("files").addEventListener("click", e => {
  if (!e.target.closest(".x")) return;
  state.folders[at].files.splice(+e.target.closest("li").dataset.i, 1); save(); renderFiles();
  $("add-file").focus();
});
$("add-file").addEventListener("click", () => {
  state.folders[at].files.push({ label:"", url:"", type:"WEB" }); save(); renderFiles();
  $("files").lastElementChild.querySelector("input").focus();
});
function move(by) {
  const to = at + by, a = state.folders;
  if (to < 0 || to >= a.length) return;
  [a[at], a[to]] = [a[to], a[at]]; at = to; save(); renderGrid(); arrows();
}
$("left").addEventListener("click", () => move(-1));
$("right").addEventListener("click", () => move(1));
$("del").addEventListener("click", () => {
  const i = at, [gone] = state.folders.splice(i, 1);
  save(); renderGrid(); $("folder-dialog").close();
  toast(`${gone.name || "New folder"} deleted`, () => { state.folders.splice(i, 0, gone); save(); renderGrid(); });
});

/* ---------- Projects from GitHub ---------- */
let repos = [], search = 0;
$("from-github").addEventListener("click", () => { menu(false); renderRepos(); $("github-dialog").showModal(); $("gh-user").focus(); });
$("find").addEventListener("submit", async e => {
  e.preventDefault();
  const user = $("gh-user").value.trim().replace(/^(https?:\/\/)?(www\.)?github\.com\//i, "").replace(/^@/, "").split("/")[0];
  if (!user) return;
  const mine = ++search;
  repos = []; renderRepos();
  $("gh-status").textContent = "Looking…"; $("gh-find").disabled = true;
  let message;
  try {
    const r = await fetch(`https://api.github.com/users/${encodeURIComponent(user)}/repos?per_page=100&sort=pushed`);
    if (r.status === 404) message = `GitHub has no user named ${user}.`;
    else if (r.status === 403 || r.status === 429) message = "GitHub allows only a limited number of searches per hour. Try again later.";
    else if (!r.ok) message = "GitHub did not answer. Try again.";
    else {
      const found = await r.json();
      if (mine !== search) return;
      repos = found.sort((a, b) => a.fork - b.fork); // own projects first
      message = !found.length ? `${user} has no public projects.`
        : found.length === 100 ? "The 100 most recently updated projects. Choose the ones you want."
        : "Choose the ones you want.";
    }
  } catch { message = "Could not reach GitHub. Check your connection and try again."; }
  if (mine !== search) return;
  $("gh-find").disabled = false;
  $("gh-status").textContent = message;
  renderRepos();
});
function renderRepos() {
  const have = new Set(state.folders.flatMap(f => f.files.map(x => toLink(x.url).toLowerCase())));
  $("repos").innerHTML = repos.map((r, i) => {
    const used = have.has(r.html_url.toLowerCase());
    return `<li><label><input type="checkbox" value="${i}"${used ? " disabled" : ""}><span>${esc(r.name)}${used ? " (already added)" : r.fork ? " (fork)" : ""}<small>${esc(r.description || "")}</small></span></label></li>`;
  }).join("");
  countRepos();
}
const chosen = () => [...$("repos").querySelectorAll("input:checked")].map(x => repos[x.value]);
function countRepos() {
  const n = chosen().length;
  $("gh-add").disabled = !n;
  $("gh-add").textContent = n ? `Add ${n} folder${n > 1 ? "s" : ""}` : "Add folders";
}
$("repos").addEventListener("change", countRepos);
$("gh-add").addEventListener("click", () => {
  const picked = chosen();
  // The three untouched example folders have done their job once real projects arrive.
  state.folders = state.folders.filter(f => !(/^Project [123]$/.test(f.name) && !f.desc && !f.meta && !f.files.length));
  for (const r of picked) {
    const files = [];
    if (r.homepage && toLink(r.homepage)) files.push({ label:"Website", url:r.homepage, type:"WEB" });
    files.push({ label:"GitHub", url:r.html_url, type:"GIT" });
    state.folders.push({ name:r.name, desc:r.description || "", meta:[r.language, r.pushed_at && r.pushed_at.slice(0, 4)].filter(Boolean).join(" · "), files });
  }
  const gh = state.links.find(l => l.label.trim().toLowerCase() === "github" && !l.url.trim());
  if (gh) gh.url = picked[0].owner.html_url;
  save(); renderGrid(); renderLinks(); $("github-dialog").close();
});

/* ---------- Build the page ---------- */
let template = "";
function build() {
  const ids = new Set(), skipped = [];
  const projects = state.folders.map(f => {
    const name = f.name.trim() || "New folder";
    const base = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "folder";
    let id = base;
    for (let n = 2; ids.has(id); n++) id = `${base}-${n}`;
    ids.add(id);
    const files = [];
    for (const x of f.files) {
      const href = toLink(x.url), label = x.label.trim();
      if (href) files.push([label || href.replace(/^(https?:\/\/|mailto:|tel:)/i, ""), href, x.type]);
      else if (label || x.url.trim()) skipped.push(`${label || x.url.trim()} in ${name}`);
    }
    return { id, name, meta:f.meta.trim(), desc:f.desc.trim(), files };
  });
  const links = [];
  for (const l of state.links) {
    const href = toLink(l.url), label = l.label.trim();
    if (href) links.push([label || href.replace(/^(https?:\/\/|mailto:|tel:)/i, ""), href]);
    else if (label || l.url.trim()) skipped.push(label || l.url.trim());
  }
  const anchor = ([label, href]) => `<a href="${esc(href)}"${/^https?:/i.test(href) ? ' target="_blank" rel="noreferrer"' : ""}>${esc(label)}</a>`;
  const names = projects.map(p => p.name).join(", ");
  const fill = {
    NAME: esc(state.name.trim() || "Your name"),
    DESCRIPTION: esc(names ? `Selected projects: ${names}.` : "Selected projects."),
    LINKS: links.map(l => "      " + anchor(l)).join("\n"),
    NOSCRIPT: [...projects.map(p => p.files[0] ? anchor([p.name, p.files[0][1]]) : esc(p.name)), ...links.map(anchor)].join(" · "),
    // "<" is escaped so that no text can end the script tag.
    PROJECTS: JSON.stringify(projects, null, 2).replace(/</g, "\\u003c"),
  };
  // One pass, so text the user wrote is never treated as a placeholder.
  return { html:template.replace(/__(NAME|DESCRIPTION|LINKS|NOSCRIPT|PROJECTS)__/g, (_, k) => fill[k]), skipped };
}

const README = `# My landing page

index.html is the whole page. There is nothing to install or build.

## Change it
Open index.html in a text editor. Your folders are in the list called PROJECTS,
and your links and name are in the footer.

## Put it online with GitHub Pages
1. Create a public repository named your-username.github.io
2. Upload index.html and favicon.svg to it
3. Wait a minute and open https://your-username.github.io
`;

/* ---------- Zip, uncompressed ---------- */
const CRC = Uint32Array.from({ length:256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc32 = b => { let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function zip(files) {
  const enc = new TextEncoder(), out = [], dir = [], d = new Date();
  const time = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1;
  const date = (d.getFullYear() - 1980) << 9 | (d.getMonth() + 1) << 5 | d.getDate();
  const pack = parts => { // [size in bytes, value], little endian
    const b = new Uint8Array(parts.reduce((n, p) => n + p[0], 0)), v = new DataView(b.buffer);
    let o = 0;
    for (const [size, value] of parts) { size === 2 ? v.setUint16(o, value, true) : v.setUint32(o, value, true); o += size; }
    return b;
  };
  let offset = 0, dirSize = 0;
  for (const [path, text] of files) {
    const name = enc.encode(path), data = enc.encode(text);
    const common = [[2, 20], [2, 0x800], [2, 0], [2, time], [2, date], [4, crc32(data)], [4, data.length], [4, data.length], [2, name.length], [2, 0]];
    const head = pack([[4, 0x04034b50], ...common]);
    const entry = pack([[4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, offset]]);
    out.push(head, name, data); dir.push(entry, name);
    offset += head.length + name.length + data.length; dirSize += entry.length + name.length;
  }
  const end = pack([[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, dirSize], [4, offset], [2, 0]]);
  return new Blob([...out, ...dir, end], { type:"application/zip" });
}

/* ---------- Payment ---------- */
// The Stripe Payment Link (https://buy.stripe.com/...). Empty means downloads are free.
const BUY = "https://buy.stripe.com/7sYaEW1Gy08Z5oL6wFgjC0b";
const CHECK = "https://offlist.onrender.com/api/landingpage/tjek?session_id=";
const PAID = KEY + "-purchase";
const SESSION = /^cs_(test|live)_[A-Za-z0-9]{10,200}$/;
const store = {
  get: () => { try { return localStorage.getItem(PAID); } catch { return null; } },
  set: id => { try { id ? localStorage.setItem(PAID, id) : localStorage.removeItem(PAID); } catch {} },
};
// buy: not paid. checking: asking Stripe. paid. retry: could not get an answer. waiting: payment not through yet.
let pay = BUY ? "buy" : "free", purchase = null, notFound = false;

async function checkPayment() {
  pay = "checking"; notFound = false; renderPay();
  try {
    const r = await fetch(CHECK + encodeURIComponent(purchase), { signal:AbortSignal.timeout(90000) });
    const answer = await r.json();
    if (answer.betalt === true) { pay = "paid"; store.set(purchase); }
    else if (r.status === 402) pay = "waiting";
    else if ([400, 403, 404].includes(r.status)) { pay = "buy"; notFound = true; if (store.get() === purchase) store.set(null); purchase = null; }
    else pay = "retry";
  } catch { pay = "retry"; }
  renderPay();
}

/* ---------- Done ---------- */
const FAVICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect x="4" y="4" width="24" height="24" fill="#fff" stroke="#e5e5e5" stroke-width="1"/></svg>\n';
let downloaded = false;
function download() {
  const url = URL.createObjectURL(zip([["index.html", build().html], ["favicon.svg", FAVICON], ["README.md", README]]));
  const a = Object.assign(document.createElement("a"), { href:url, download:"landingpage.zip" });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  downloaded = true; renderPay();
}
function renderPay() {
  const open = pay === "free" || pay === "paid";
  $("pay-text").textContent = {
    buy: (notFound ? "We could not find that purchase. If you have paid, write to contact.offlist@gmail.com. " : "") + "Pay once with Stripe: $1, or $1.25 including VAT in the EU. Your page is saved here while you pay, and you can change it and download it again afterwards.",
    checking: "Checking your payment… This can take up to a minute.",
    waiting: "Your payment has not gone through yet. Try again in a moment.",
    retry: "We could not check your payment right now. Try again in a moment.",
    paid: downloaded ? "landingpage.zip has been downloaded. Open index.html to see your page." : "Thank you. Your page is ready to download.",
    free: "landingpage.zip has been downloaded. Open index.html to see your page.",
  }[pay];
  $("get").textContent = { buy:"Download for $1", checking:"Checking…" }[pay] || (open ? (downloaded ? "Download again" : "Download") : "Try again");
  $("get").disabled = pay === "checking";
  $("publish").hidden = !(open && downloaded);
  $("price").hidden = open;
}
$("get").addEventListener("click", () => {
  if (pay === "buy") { save(); location.href = BUY; }
  else if (pay === "waiting" || pay === "retry") checkPayment();
  else download();
});
let previewUrl;
function showDone() {
  const { html, skipped } = build();
  $("skipped").hidden = !skipped.length;
  $("skipped").textContent = `Left out because the link is missing or not valid: ${skipped.join(", ")}.`;
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = URL.createObjectURL(new Blob([html], { type:"text/html" }));
  $("preview").contentWindow.location.replace(previewUrl);
  renderPay();
  if (!$("done-dialog").open) $("done-dialog").showModal();
}
$("done").addEventListener("click", () => {
  menu(false);
  if (!state.name.trim()) { $("name").focus(); return toast("Write your name first"); }
  downloaded = false;
  if (pay === "free" || pay === "paid") download();
  showDone();
});

/* ---------- Toast ---------- */
let toastTimer;
function toast(text, undo) {
  const [span, button] = $("toast").children;
  span.textContent = text; button.hidden = !undo;
  button.onclick = () => { undo(); $("toast").hidden = true; };
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $("toast").hidden = true; }, undo ? 8000 : 3000);
}

/* ---------- Start: borrow the look and the folder icon from the template ---------- */
(async () => {
  try {
    const r = await fetch("template.html");
    if (!r.ok) throw new Error(r.status);
    template = await r.text();
  } catch {
    $("empty").hidden = false;
    $("empty").textContent = "The editor could not load. Reload the page to try again.";
    $("add").disabled = $("done").disabled = true;
    return;
  }
  const doc = new DOMParser().parseFromString(template, "text/html");
  $("editor-style").before(doc.querySelector("style"));
  document.body.prepend(doc.querySelector("body > svg"));
  $("name").value = state.name;
  renderGrid(); renderLinks(); renderPay();

  // Back from Stripe, or opened from the link in the receipt mail.
  const id = new URLSearchParams(location.search).get("session_id");
  if (id) history.replaceState(null, "", location.pathname);
  if (!BUY) return;
  const back = SESSION.test(id || "");
  purchase = back ? id : store.get();
  if (!purchase) return;
  if (back) { store.set(id); if (state.name.trim()) showDone(); }
  await checkPayment();
  if (back && pay === "paid" && !$("done-dialog").open) toast("Thank you. Press Done to download your page.");
})();
