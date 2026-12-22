// Viser de rigtige kort uden Home Assistant. energimoduler.js og visning.js er
// uændrede kopier fra https://github.com/johanschnor/energimoduler; her er kun
// det, Home Assistant ellers leverer: tallene (et fast eksempel), sproget og
// rammen om kortet.

const TIME = 3600000;
const $ = (id) => document.getElementById(id);

customElements.define("ha-card", class extends HTMLElement {
  connectedCallback() {
    Object.assign(this.style, { display: "block", background: "var(--card-background-color)", border: "1px solid var(--divider-color)", borderRadius: "12px" });
  }
});
await import("./energimoduler.js");
const { dansk, datoFor } = await import("./visning.js");

const kort = [...document.querySelectorAll(".moduler .modul > :last-child")];
let data = null;
const lyttere = new Map();
const connection = {
  subscribeMessage(cb, { type, omraade }) {
    if (type === "energimoduler/abonner_bil") { cb(bilen()); return Promise.resolve(() => {}); }
    lyttere.set(cb, omraade);
    if (data) cb(data[omraade]);
    return Promise.resolve(() => lyttere.delete(cb));
  },
};

/** En opdigtet bil. Dagene regnes baglæns fra i dag, så kortet altid ser ud som i brug. */
function bilen() {
  const dag = (n, t) => new Date(Date.parse(`${datoFor(Date.now(), 0)}T00:00:00Z`) - n * 24 * TIME + t * TIME).toISOString();
  const ladninger = [[1, 20.4, 2.1, 22.3, 18.9, 1.9], [4, 21.2, 1.6, 16.8, 12.6, 1.2], [6, 10.5, 0.4, 34.1, null, 3.4], [9, 20.8, 2.6, 27.4, 25.2, 3.1], [12, 21.6, 1.8, 19.2, 13.1, 1.4]]
    .map(([n, t, varer, kwh, kr, co2Kg]) => ({ start: dag(n, t), slut: dag(n, t + varer), kwh, sted: kr == null ? "ude" : "hjemme", kr, co2Kg }));
  const aar = Number(datoFor(Date.now(), 0).slice(0, 4));
  return {
    format: 1, navn: "Eksempel", stedKendt: true, fastpris: null, pris: { moms: true, tillaeg: 0 }, siden: `${aar - 1}-03-02T10:00:00Z`,
    maaned: { maaned: datoFor(Date.now(), 0).slice(0, 7), antal: 8, kwh: 176, kr: { sum: 114, kwh: 142 }, co2Kg: { sum: 15.8, kwh: 176 } },
    aar: { aar, hjemme: { antal: 83, kwh: 1612 }, ude: { antal: 12, kwh: 418 }, ukendt: { antal: 0, kwh: 0 } }, ladninger, kilde: raa?.DK1?.kilde,
  };
}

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
  // Mixet er altid et par timer bagud. Afstanden til "nu" bevares.
  const mixTid = d.mix && new Date(Math.floor(Date.now() / TIME) * TIME - (Math.floor(Date.parse(d.hentet) / TIME) * TIME - Date.parse(d.mix.tid))).toISOString();
  return { ...d, fra: d.timer[0].tid, hentet: null, co2Nu: null, timer: d.timer.map((t) => ({ ...t, tid: ny(t.tid) })), mix: d.mix && { ...d.mix, tid: mixTid } };
}

let raa = null;
async function vis() {
  try {
    raa ??= await fetch("eksempel.json").then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))));
    data = Object.fromEntries(Object.entries(raa).map(([k, v]) => [k, flyt(v)]));
  } catch { data = { DK1: { fejl: "ingen_data" }, DK2: { fejl: "ingen_data" } }; }
  for (const [cb, omraade] of lyttere) cb(data[omraade]);
  status();
}

function status() {
  if (!data) return;
  const da = sprog === "da";
  const d = data[omraade];
  const dato = d.fra && new Intl.DateTimeFormat(da ? "da-DK" : "en-GB", { timeZone: "Europe/Copenhagen", day: "numeric", month: "long", year: "numeric" }).format(new Date(d.fra));
  $("status").textContent = !dato ? "" : da
    ? `Et eksempel med tal fra ${dato}, vist som i dag. I Home Assistant får du dagens egne tal.`
    : `An example with figures from ${dato}, shown as today. In Home Assistant you get the day’s own figures.`;
}

let sprog = document.documentElement.lang === "da" ? "da" : "en";
let omraade = "DK1";
const vaelg = (id, v) => $(id).querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === v));
const saetSprog = (v) => { sprog = v; document.documentElement.lang = v; vaelg("sprog", v); kort.forEach((k) => { k.hass = { language: v, connection }; }); status(); };
const saetOmraade = (v) => { omraade = v; vaelg("omraade", v); kort.forEach((k) => k.setConfig({ omraade: v })); status(); };
const saetTema = (v) => { vaelg("tema", v); document.querySelectorAll(".moduler").forEach((m) => m.classList.toggle("moerk", v === "moerk")); };

const klik = (id, f) => $(id).addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) f(b.dataset.v); });
klik("sprog", (v) => { saetSprog(v); history.replaceState(null, "", `?lang=${v}${location.hash}`); });
klik("omraade", saetOmraade);
klik("tema", saetTema);
// Scripts hentes på forhånd: Safari tillader kun at kopiere lige i det øjeblik, man trykker.
const scripts = {};
document.querySelectorAll(".script").forEach(async (b) => {
  try { const r = await fetch(b.dataset.fil); if (r.ok) scripts[b.dataset.fil] = await r.text(); } catch { /* så åbnes filen i stedet */ }
});
document.querySelectorAll(".kopi").forEach((b) => b.addEventListener("click", async () => {
  const { fil, yaml, bil } = b.dataset;
  const tekst = fil ? scripts[fil] : bil !== undefined ? `${yaml}\n` : `${yaml}\nomraade: ${omraade}\n`;
  if (b.disabled) return;
  const foer = b.innerHTML;
  try {
    if (!tekst) throw new Error("ikke hentet");
    await navigator.clipboard.writeText(tekst);
    b.textContent = sprog === "da" ? "Kopieret" : "Copied";
  } catch {
    if (fil) { location.href = fil; return; }
    b.textContent = yaml;
  }
  b.disabled = true;
  setTimeout(() => { b.innerHTML = foer; b.disabled = false; }, 2500);
}));

saetOmraade(omraade);
saetSprog(sprog);
saetTema("lys");
await vis();
setInterval(vis, 15 * 60000); // så eksemplet følger med over midnat
