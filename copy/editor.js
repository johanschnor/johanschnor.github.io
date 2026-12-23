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
  $("import-start").hidden = !state.folders.every(untouched);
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

/* ---------- Fill in from GitHub, npm and the MCP registry ---------- */
// All three are public and answer the browser directly, so there is nothing to log in to.
const MCP_REGISTRY = "https://registry.modelcontextprotocol.io";
const SOCIAL = { twitter:"X", linkedin:"LinkedIn", mastodon:"Mastodon", bluesky:"Bluesky", instagram:"Instagram", youtube:"YouTube", facebook:"Facebook", reddit:"Reddit", twitch:"Twitch", npm:"npm" };
const PRESELECT = 6;
let found = [], profile = null, search = 0;

function openImport() {
  menu(false); renderFound();
  $("import-dialog").showModal(); $("gh-user").focus();
}
$("import").addEventListener("click", openImport);
$("import-start").addEventListener("click", openImport);

const userFrom = raw => raw.trim().replace(/^(https?:\/\/)?(www\.)?(github\.com|npmjs\.com)\//i, "").replace(/^[@~]/, "").split(/[/?#]/)[0];
// git+https://github.com/me/thing.git, git@github.com:me/thing and .../tree/main/js are all the same project.
function repoKey(url) {
  const m = /github\.com[/:]([^/\s]+)\/([^/\s#?]+)/i.exec(url || "");
  return m ? `${m[1]}/${m[2].replace(/\.git$/i, "")}`.toLowerCase() : "";
}
const onGitHub = url => /^(https?:\/\/)?(www\.)?github\.com\//i.test(url || "");

class Told extends Error {} // an error whose text is written for the person
async function getJson(url) {
  const r = await fetch(url, { signal:AbortSignal.timeout(20000) });
  if (!r.ok) throw Object.assign(new Error("HTTP " + r.status), { status:r.status });
  return r.json();
}
async function fromGitHub(user) {
  const base = `https://api.github.com/users/${encodeURIComponent(user)}`;
  try {
    const [me, repos, social] = await Promise.all([
      getJson(base), getJson(`${base}/repos?per_page=100&sort=pushed`),
      getJson(`${base}/social_accounts`).catch(() => []), // nice to have
    ]);
    return { me, repos, social };
  } catch (e) {
    throw new Told(e.status === 404 ? `GitHub has no user named ${user}.`
      : e.status === 403 || e.status === 429 ? "GitHub allows only a limited number of searches per hour. Try again later."
      : e.status ? "GitHub did not answer. Try again."
      : "Could not reach GitHub. Check your connection and try again.");
  }
}
const fromNpm = async user => (await getJson(`https://registry.npmjs.org/-/v1/search?text=${encodeURIComponent("maintainer:" + user)}&size=250`)).objects.map(o => o.package);
async function fromMcp(user) {
  const space = `io.github.${user}/`.toLowerCase();
  const { servers } = await getJson(`${MCP_REGISTRY}/v0.1/servers?search=${encodeURIComponent(space)}&version=latest&limit=100`);
  return (servers || []).filter(s => s.server.name.toLowerCase().startsWith(space)
    && s._meta?.["io.modelcontextprotocol.registry/official"]?.status !== "deleted").map(s => s.server);
}

// One entry per project, however many of the three places it is found in.
function combine({ me, repos }, packages, servers, npmGiven) {
  const all = new Map(), owner = me.login.toLowerCase();
  const entry = (key, fresh) => { if (!all.has(key)) all.set(key, { npm:[], mcp:[], ...fresh() }); return all.get(key); };
  for (const r of repos) entry(repoKey(r.html_url), () => ({
    name:r.name, desc:r.description || "", repo:r.html_url, site:r.homepage || "", language:r.language, year:(r.pushed_at || "").slice(0, 4),
    stars:r.stargazers_count, fork:r.fork, sure:!r.fork && !r.archived && !new Set([owner, `${owner}.github.io`]).has(r.name.toLowerCase()),
  }));
  for (const p of packages) {
    const key = repoKey(p.links?.repository), mine = key.startsWith(owner + "/");
    const x = entry(key || "npm:" + p.name, () => ({
      // The same username on npm can be another person, so only a matching repository or a username they typed counts as theirs.
      name:p.name, desc:p.description || "", repo:key ? `https://github.com/${key}` : "", site:"", year:(p.date || "").slice(0, 4), stars:0, sure:mine || npmGiven,
    }));
    x.npm.push(p); x.desc ||= p.description || "";
    if (!x.site && p.links?.homepage && !onGitHub(p.links.homepage) && !/npmjs\.com/i.test(p.links.homepage)) x.site = p.links.homepage;
  }
  for (const s of servers) {
    const key = repoKey(s.repository?.url);
    const x = entry(key || "mcp:" + s.name, () => ({ name:s.title || s.name.split("/")[1], desc:s.description || "", repo:s.repository?.url || "", site:"", year:"", stars:0, sure:true }));
    x.mcp.push(s); x.desc ||= s.description || "";
    if (!x.site && s.websiteUrl && !onGitHub(s.websiteUrl)) x.site = s.websiteUrl;
  }
  const places = x => !!x.npm.length + !!x.mcp.length;
  return [...all.values()].sort((a, b) => !!b.sure - !!a.sure || places(b) - places(a) || b.stars - a.stars);
}
function filesFor(x) {
  const files = [], add = (label, url, type) => { if (toLink(url) && !files.some(f => f.url === url)) files.push({ label, url, type }); };
  add("Website", x.site, "WEB");
  for (const s of x.mcp) {
    const bundle = (s.packages || []).find(p => p.registryType === "mcpb" && /^https:/i.test(p.identifier));
    if (bundle) add("Download", bundle.identifier, "ZIP");
    add(x.mcp.length > 1 ? s.title || s.name.split("/")[1] : "MCP server", `${MCP_REGISTRY}/?q=${encodeURIComponent(s.name)}`, "MCP");
  }
  for (const p of x.npm.slice(0, 5)) add(x.npm.length > 1 ? p.name : "npm", `https://www.npmjs.com/package/${p.name}`, "NPM");
  add("GitHub", x.repo, "GIT");
  return files;
}
function linksFor({ me, social }, npmUser, hasNpm, hasMcp) {
  const links = [];
  if (me.email) links.push(["Mail", me.email]);
  if (me.blog) links.push(["Website", me.blog]);
  for (const s of social) {
    let host = ""; try { host = new URL(s.url).hostname.replace(/^www\./, ""); } catch { continue; }
    links.push([SOCIAL[s.provider] || (links.some(l => l[0] === "Website") ? host : "Website"), s.url]);
  }
  if (me.twitter_username && !links.some(l => l[0] === "X")) links.push(["X", "https://x.com/" + me.twitter_username]);
  links.push(["GitHub", me.html_url]);
  if (hasNpm && !links.some(l => l[0] === "npm")) links.push(["npm", `https://www.npmjs.com/~${npmUser}`]);
  if (hasMcp) links.push(["MCP", `${MCP_REGISTRY}/?q=${encodeURIComponent(`io.github.${me.login}/`)}`]);
  return links.filter(l => toLink(l[1]));
}

$("find").addEventListener("submit", async e => {
  e.preventDefault();
  const user = userFrom($("gh-user").value), npmTyped = userFrom($("npm-user").value), npmUser = npmTyped || user;
  if (!user) return;
  const mine = ++search;
  found = []; profile = null; renderFound();
  $("find-status").textContent = "Looking…"; $("gh-find").disabled = true;
  let message;
  try {
    const [gh, npm, mcp] = await Promise.allSettled([fromGitHub(user), fromNpm(npmUser), fromMcp(user)]);
    if (mine !== search) return;
    if (gh.status === "rejected") throw gh.reason;
    const packages = npm.value || [], servers = mcp.value || [];
    found = combine(gh.value, packages, servers, !!npmTyped);
    const npmIsTheirs = found.some(x => x.sure && x.npm.length);
    profile = { name:gh.value.me.name || gh.value.me.login, links:linksFor(gh.value, npmUser, npmIsTheirs, servers.length > 0) };
    const missing = [npm.status === "rejected" && "npm", mcp.status === "rejected" && "the MCP registry"].filter(Boolean);
    const count = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`;
    message = `Found ${count(gh.value.repos.length, "GitHub project")}, ${count(packages.length, "npm package")} and ${count(servers.length, "MCP server")}. Choose what you want on your page.`
      + (missing.length ? ` ${missing.join(" and ")} did not answer, so something may be missing.`.replace(/^ t/, " T") : "");
  } catch (e) { message = e instanceof Told ? e.message : "Something went wrong. Try again."; }
  if (mine !== search) return;
  $("gh-find").disabled = false;
  $("find-status").textContent = message;
  renderFound();
});
function renderFound() {
  const have = new Set(state.folders.flatMap(f => f.files.map(x => toLink(x.url).toLowerCase())));
  let left = state.folders.every(untouched) ? PRESELECT : 0; // the first time only
  $("found").innerHTML = found.map((x, i) => {
    const used = filesFor(x).some(f => f.type !== "WEB" && have.has(toLink(f.url).toLowerCase()));
    const on = !used && x.sure && (x.desc || x.site || x.npm.length || x.mcp.length) && left > 0 && left--;
    const tags = [x.repo && "GitHub", x.npm.length && "npm", x.mcp.length && "MCP"].filter(Boolean).join(" · ");
    return `<li><label><input type="checkbox" value="${i}"${used ? " disabled" : on ? " checked" : ""}><span>${esc(x.name)}${used ? " (already added)" : x.fork ? " (fork)" : ""} <em>${tags}</em><small>${esc(x.desc)}</small></span></label></li>`;
  }).join("");
  $("profile-row").hidden = !profile;
  $("use-profile").checked = !!profile;
  $("profile-text").textContent = profile ? [profile.name, ...profile.links.map(l => l[0])].join(", ") : "";
  countFound();
}
const chosen = () => [...$("found").querySelectorAll("input:checked")].map(x => found[x.value]);
function countFound() {
  const n = chosen().length, links = profile && $("use-profile").checked;
  $("fill").disabled = !n && !links;
  $("fill").textContent = n ? `Add ${n} folder${n > 1 ? "s" : ""}` : links ? "Add name and links" : "Add folders";
}
$("found").addEventListener("change", countFound);
$("use-profile").addEventListener("change", countFound);
const untouched = f => /^Project [123]$/.test(f.name) && !f.desc && !f.meta && !f.files.length;
$("fill").addEventListener("click", () => {
  const picked = chosen(), before = JSON.stringify(state);
  // The three untouched example folders have done their job once real projects arrive.
  if (picked.length) state.folders = state.folders.filter(f => !untouched(f));
  for (const x of picked) state.folders.push({
    name:x.name, desc:x.desc, files:filesFor(x),
    meta:[x.mcp.length ? "MCP server" : x.language || (x.npm.length ? "npm package" : ""), x.year].filter(Boolean).join(" · "),
  });
  if (profile && $("use-profile").checked) {
    // Only empty fields are filled in. What the person has written stays.
    if (!state.name.trim()) $("name").value = state.name = profile.name;
    for (const [label, url] of profile.links) {
      const l = state.links.find(l => l.label.trim().toLowerCase() === label.toLowerCase());
      if (l) { if (!l.url.trim()) l.url = url; }
      else if (!state.links.some(l => toLink(l.url) === toLink(url))) state.links.push({ label, url });
    }
  }
  save(); renderGrid(); renderLinks(); $("import-dialog").close();
  toast("Your page is filled in", () => { state = JSON.parse(before); $("name").value = state.name; save(); renderGrid(); renderLinks(); });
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

// The server sleeps when nobody uses it. Waking it now means it is ready when the buyer comes back from Stripe.
const wake = () => { fetch(new URL("/", CHECK), { mode:"no-cors", cache:"no-store" }).catch(() => {}); };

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
  if (pay === "buy") wake();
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
