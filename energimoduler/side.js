// Viser de rigtige kort uden Home Assistant. energimoduler.js og visning.js er
// uændrede kopier fra https://github.com/johanschnor/energimoduler; her er kun
// det, Home Assistant ellers leverer: tallene, sproget og rammen om kortet.

const TAL = "https://raw.githubusercontent.com/johanschnor/energimoduler/refs/heads/tal/tal.json";
const TIME = 3600000;
const $ = (id) => document.getElementById(id);

customElements.define("ha-card", class extends HTMLElement {
  connectedCallback() {
    Object.assign(this.style, { display: "block", background: "var(--card-background-color)", border: "1px solid var(--divider-color)", borderRadius: "12px" });
  }
});
await import("./energimoduler.js");
const { dansk, datoFor } = await import("./visning.js");

const kort = [...document.querySelectorAll("#kort .modul > :last-child")];
let data = null;
let eksempel = false;
const lyttere = new Map();
const connection = {
  subscribeMessage(cb, { omraade }) {
    lyttere.set(cb, omraade);
    if (data) cb(data[omraade]);
    return Promise.resolve(() => lyttere.delete(cb));
  },
};

/** Eksemplet er fra en bestemt dag. Det flyttes til i dag, og siden skriver, hvilken dag det er fra. */
function flyt(d) {
  const midnat = (dato) => { // dansk midnat som UTC
    for (const t of [22, 23]) {
      const m = Date.parse(`${dato}T00:00:00Z`) - (24 - t) * TIME;
      if (dansk(m).dato === dato && dansk(m).time === "00") return m;
    }
    return Date.parse(`${dato}T00:00:00Z`) - TIME;
  };
  const skub = midnat(datoFor(Date.now(), 0)) - Date.parse(d.timer[0].tid);
  const ny = (tid) => new Date(Date.parse(tid) + skub).toISOString();
  return { ...d, fra: d.timer[0].tid, hentet: null, co2Nu: null, timer: d.timer.map((t) => ({ ...t, tid: ny(t.tid) })), mix: d.mix && { ...d.mix, tid: ny(d.mix.tid) } };
}

const hentJson = async (url) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(r.status);
  return r.json();
};
const gaelder = (d) => d?.timer?.some((t) => dansk(t.tid).dato === datoFor(Date.now(), 0) && t.pris != null);

async function hent() {
  let ny = null;
  try { ny = await hentJson(TAL); } catch { /* så bruges eksemplet */ }
  eksempel = !(gaelder(ny?.DK1) && gaelder(ny?.DK2));
  if (eksempel) {
    try { ny = Object.fromEntries(Object.entries(await hentJson("eksempel.json")).map(([k, v]) => [k, flyt(v)])); }
    catch { ny = { DK1: { fejl: "ingen_data" }, DK2: { fejl: "ingen_data" } }; }
  } else {
    // Tallene hentes en gang i timen, så "lige nu" er timens tal, når målingen er for gammel.
    for (const d of Object.values(ny)) {
      d.sidst = d.hentet;
      if (Date.now() - Date.parse(d.hentet) > TIME) d.co2Nu = null;
      d.hentet = null;
    }
  }
  data = ny;
  for (const [cb, omraade] of lyttere) cb(data[omraade]);
  status();
}

function status() {
  if (!data) return;
  const da = sprog === "da";
  const d = data[omraade];
  const vis = (tid, o) => new Intl.DateTimeFormat(da ? "da-DK" : "en-GB", { timeZone: "Europe/Copenhagen", ...o }).format(new Date(tid));
  $("status").textContent = d.fejl ? "" : eksempel
    ? (da ? "Et eksempel med tal fra " : "An example with figures from ") + vis(d.fra, { day: "numeric", month: "long", year: "numeric" }) + "."
    : (da ? "Tal fra Energinet, hentet kl. " : "Figures from Energinet, fetched at ") + vis(d.sidst, { hour: "2-digit", minute: "2-digit" }) + (da ? "." : " Danish time.");
}

let sprog = document.documentElement.lang === "da" ? "da" : "en";
let omraade = "DK1";
const vaelg = (id, v) => $(id).querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === v));
const saetSprog = (v) => { sprog = v; document.documentElement.lang = v; vaelg("sprog", v); kort.forEach((k) => { k.hass = { language: v, connection }; }); status(); };
const saetOmraade = (v) => { omraade = v; vaelg("omraade", v); kort.forEach((k) => k.setConfig({ omraade: v })); status(); };
const saetTema = (v) => { vaelg("tema", v); $("kort").classList.toggle("moerk", v === "moerk"); };

const klik = (id, f) => $(id).addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) f(b.dataset.v); });
klik("sprog", (v) => { saetSprog(v); history.replaceState(null, "", `?lang=${v}${location.hash}`); });
klik("omraade", saetOmraade);
klik("tema", saetTema);
document.querySelectorAll(".kopi").forEach((b) => b.addEventListener("click", async () => {
  const yaml = `${b.dataset.yaml}\nomraade: ${omraade}\n`;
  const foer = b.innerHTML;
  try { await navigator.clipboard.writeText(yaml); b.textContent = sprog === "da" ? "Kopieret" : "Copied"; }
  catch { b.textContent = b.dataset.yaml; }
  setTimeout(() => { b.innerHTML = foer; }, 2500);
}));

saetOmraade(omraade);
saetSprog(sprog);
saetTema("lys");
await hent();
setInterval(hent, 15 * 60000);
