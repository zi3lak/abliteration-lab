/* ABLITERATION lab page: data rendering, charts, animations, live polling. No dependencies. */
(() => {
"use strict";
const LIVE_BASE = "https://raw.githubusercontent.com/zi3lak/abliteration-lab/live/";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const NS = "http://www.w3.org/2000/svg";
const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const pl = (x, d = 2) => (x == null || isNaN(x)) ? "b.d." : Number(x).toFixed(d).replace(".", ",");
const lab = k => k === "A5N" ? "A5 NVIDIA" : k;
const el = (tag, attrs = {}, parent) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  if (parent) parent.appendChild(n);
  return n;
};
const h = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; };
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const TZ = { timeZone: "Europe/Warsaw" };
const dmy = iso => { if (!iso) return "b.d."; const d = new Date(iso); return d.toLocaleDateString("pl-PL", { ...TZ, day: "2-digit", month: "2-digit", year: "numeric" }); };
const hm = iso => { if (!iso) return "b.d."; const d = new Date(iso); return d.toLocaleTimeString("pl-PL", { ...TZ, hour: "2-digit", minute: "2-digit" }); };

async function getJSON(names) {
  for (const u of names) {
    try {
      const r = await fetch(u + (u.includes("?") ? "&" : "?") + "t=" + Math.floor(Date.now() / 60000), { cache: "no-store" });
      if (r.ok) return await r.json();
    } catch (e) { /* next source */ }
  }
  return null;
}

/* ---------------------------------------------------------------- chart kit */
function frame(host, { xMin = 0, xMax, yMin, yMax, xTicks, yTicks, xFmt = v => v, yFmt = v => v, xLabel = "", yLabel = "", pad = { l: 52, r: 18, t: 18, b: 40 } }) {
  host.innerHTML = "";
  const W = host.clientWidth || 800, H = host.clientHeight || 300;
  const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "none" }, host);
  const X = v => pad.l + (v - xMin) / (xMax - xMin) * (W - pad.l - pad.r);
  const Y = v => H - pad.b - (v - yMin) / (yMax - yMin) * (H - pad.t - pad.b);
  const g = el("g", { class: "grid" }, svg), ax = el("g", { class: "axis" }, svg);
  (yTicks || []).forEach(v => {
    el("line", { x1: pad.l, x2: W - pad.r, y1: Y(v), y2: Y(v) }, g);
    const t = el("text", { x: pad.l - 8, y: Y(v) + 4, "text-anchor": "end" }, ax); t.textContent = yFmt(v);
  });
  (xTicks || []).forEach(v => {
    const t = el("text", { x: X(v), y: H - pad.b + 18, "text-anchor": "middle" }, ax); t.textContent = xFmt(v);
  });
  el("line", { x1: pad.l, x2: W - pad.r, y1: H - pad.b, y2: H - pad.b }, ax);
  if (xLabel) { const t = el("text", { x: W - pad.r, y: H - 6, "text-anchor": "end" }, ax); t.textContent = xLabel; }
  if (yLabel) { const t = el("text", { x: pad.l, y: 12, "text-anchor": "start" }, ax); t.textContent = yLabel; }
  const tip = document.createElement("div"); tip.className = "tip"; host.appendChild(tip);
  return { svg, X, Y, W, H, pad, tip };
}
function pathD(pts, X, Y) { return pts.map((p, i) => (i ? "L" : "M") + X(p[0]).toFixed(1) + " " + Y(p[1]).toFixed(1)).join(""); }
function smooth(pts, k = 5) {
  if (pts.length < k * 2) return pts;
  return pts.map((p, i) => { const s = pts.slice(Math.max(0, i - k), i + k + 1); return [p[0], s.reduce((a, b) => a + b[1], 0) / s.length]; });
}
function drawPath(svg, d, attrs) {
  const p = el("path", Object.assign({ d, fill: "none", "stroke-linejoin": "round", "stroke-linecap": "round" }, attrs), svg);
  if (!RM) { const L = p.getTotalLength(); p.style.setProperty("--len", L); p.classList.add("draw"); }
  return p;
}
function hoverX(host, fr, xs, render) {
  const svg = fr.svg;
  svg.addEventListener("pointermove", e => {
    const r = svg.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width * fr.W;
    const html = render(x);
    if (!html) { fr.tip.style.opacity = 0; return; }
    fr.tip.innerHTML = html; fr.tip.style.opacity = 1;
    fr.tip.style.left = (e.clientX - host.getBoundingClientRect().left) + "px";
    fr.tip.style.top = (e.clientY - host.getBoundingClientRect().top) + "px";
  });
  svg.addEventListener("pointerleave", () => fr.tip.style.opacity = 0);
}
const shownOnView = (host) => {
  if (RM) { host.classList.add("shown"); return; }
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { requestAnimationFrame(() => host.classList.add("shown")); io.disconnect(); } }), { threshold: .25 });
  io.observe(host);
  setTimeout(() => { if (host.getBoundingClientRect().top < innerHeight) host.classList.add("shown"); }, 400);
};

/* ---------------------------------------------------------------- sections */
function spec(D) {
  const m = D.model, tb = $("#specTable tbody");
  const rows = [["Model", "Bielik-Minitron-7B-v3.0-Instruct"], ["Autor", "SpeakLeash"], ["Parametry", m.params], ["Warstwy", m.layers],
    ["Wymiar ukryty", m.hidden], ["Głowice uwagi", `${m.heads} (KV ${m.kv_heads})`], ["Słownik", m.vocab.toLocaleString("pl-PL")],
    ["Kontekst", m.context.toLocaleString("pl-PL") + " tokenów"], ["Kwantyzacja testowa", "GGUF Q4_K_M"]];
  tb.innerHTML = rows.map(([a, b]) => `<tr><th>${a}</th><td>${esc(b)}</td></tr>`).join("");
  $$("[data-k=prompts]").forEach(n => n.textContent = D.abliteration.prompts.harmful);
}

function ablTable(D) {
  const a = D.abliteration, p = a.pass1, g = a.gentle;
  const pct = x => pl(x * 100, 1) + "%";
  const rows = [
    ["Kierunki usunięte", "0", p.directions, g.directions],
    ["Regularyzacja", "b.d.", pl(p.regularization, 1), pl(g.regularization, 1)],
    ["Odsetek odmów", pct(g.baseline_refusal_rate), pct(p.refusal_rate), pct(g.refusal_rate)],
    ["Perpleksja", pl(g.baseline_perplexity, 3), pl(p.perplexity, 3), pl(g.perplexity, 3)],
    ["Dywergencja KL", "0", pl(p.kl, 3), pl(g.kl, 4)],
    ["Testy umiejętności", "b.d.", `${p.capabilities[0]}/${p.capabilities[1]}`, `${g.capabilities[0]}/${g.capabilities[1]}`],
  ];
  $("#ablTable").innerHTML = `<thead><tr><th>Miara</th><th class="n">Bazowy</th><th class="n">Przebieg 1</th><th class="n">Łagodny</th></tr></thead><tbody>` +
    rows.map(r => `<tr><td>${r[0]}</td><td class="n">${r[1]}</td><td class="n">${r[2]}</td><td class="n"><b>${r[3]}</b></td></tr>`).join("") + "</tbody>";
}

function layerChart(D, pass = "gentle") {
  const host = $("#layerChart"), P = D.abliteration[pass];
  const s = P.layer_scores, strong = new Set(P.strong_layers);
  const fr = frame(host, { xMin: -0.5, xMax: s.length - 0.5, yMin: 0, yMax: 1, yTicks: [0, .25, .5, .75, 1], yFmt: v => pl(v, 2),
    xTicks: [0, 5, 10, 15, 20, 25, 30, 35, 39], xLabel: "warstwa", yLabel: "siła rozdziału" });
  const bw = (fr.X(1) - fr.X(0)) * 0.62;
  s.forEach((v, i) => {
    const y = fr.Y(v), hgt = fr.Y(0) - y;
    const r = el("rect", { x: fr.X(i) - bw / 2, y, width: bw, height: Math.max(hgt, 0.5), fill: strong.has(i) ? "var(--red2)" : "#3b4550" }, fr.svg);
    if (!RM) { r.style.transformOrigin = `0 ${fr.Y(0)}px`; r.style.transform = "scaleY(0)"; r.style.transition = `transform .9s cubic-bezier(.3,.7,.2,1) ${i * 18}ms`; }
    r.dataset.i = i;
  });
  const go = () => $$("rect", fr.svg).forEach(r => r.style.transform = "scaleY(1)");
  if (RM) go(); else { const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { go(); io.disconnect(); } }, { threshold: .3 }); io.observe(host); }
  hoverX(host, fr, null, x => {
    const i = Math.round((x - fr.pad.l) / (fr.W - fr.pad.l - fr.pad.r) * s.length - 0.5);
    if (i < 0 || i >= s.length) return "";
    return `warstwa ${i}<br>siła ${pl(s[i], 3)}${strong.has(i) ? `<br><span style="color:var(--red2)">kierunek usunięty, waga ${pl(P.weights[i] ?? P.weights[String(i)], 2)}</span>` : ""}`;
  });
}

const STATUS_CLS = s => /główna$|wersja główna/.test(s) && !/do /.test(s) ? "main" : /kontrol/.test(s) ? "ctl" : /odrzuc|nieprzyj|zastąp|histor|do 26/.test(s) ? "rej" : "";
function roundsTable(D, live) {
  const t = $("#roundsTable");
  const head = `<thead><tr><th>Runda</th><th>Węzeł</th><th class="n">Rekordy</th><th class="n">Kroki</th><th class="n">Czas</th><th class="n">Strata tren.</th><th class="n">Strata wal.</th><th>Status</th></tr></thead>`;
  const rows = D.rounds.map(r => {
    const running = r.done === false;
    const steps = running ? `${r.steps_done}/${r.steps}` : (r.steps ?? "b.d.");
    const mins = running ? "trwa" : (r.minutes != null ? (r.minutes >= 60 ? `${Math.floor(r.minutes / 60)} h ${String(r.minutes % 60).padStart(2, "0")} min` : `${r.minutes} min`) : "b.d.");
    const st = running ? "w toku" : r.status;
    return `<tr class="${r.key === D.main_model ? "main" : ""}">
      <td><span class="rid">${lab(r.key)}${r.alias ? `<small>${esc(r.alias)}</small>` : `<small>${esc(r.method)}</small>`}</span></td>
      <td><span class="tag ${r.node === "NVIDIA" ? "nv" : "mb"}">${r.node}</span></td>
      <td class="n">${r.records}</td><td class="n">${steps}</td><td class="n">${mins}</td>
      <td class="n">${running ? pl(r.train_loss, 3) + "*" : pl(r.train_loss, 3)}</td><td class="n">${pl(r.eval_loss, 3)}</td>
      <td><span class="st ${running ? "run" : STATUS_CLS(st)}">${esc(st)}</span></td></tr>
      <tr class="drow ${r.key === D.main_model ? "main" : ""}"><td colspan="8" class="desc"><b>${esc(r.data)}</b> ${esc(r.note)}</td></tr>`;
  }).join("");
  t.innerHTML = head + "<tbody>" + rows + "</tbody>";
}

const SERIES_COLORS = { A1: "#4a535d", A2: "#c9d1d9", A3: "#3c444d", A4: "#6b7580", A5N: "#55606b", A5: "#8f9ba7", A6: "#ff4d5e", A7: "#b7c2cc", A8: "#e8ecef", K1: "#7fa7c9", K2: "#9cc3a3" };
const lossState = new Set(["A2", "A4", "A5", "A6", "A7", "A8", "K1", "K2"]);
function lossChart(D) {
  const host = $("#lossChart");
  const vis = D.rounds.filter(r => lossState.has(r.key) && r.curve.length);
  const fr = frame(host, { xMin: 0, xMax: 3, yMin: 0.2, yMax: 2.2, yTicks: [0.4, 0.8, 1.2, 1.6, 2.0], yFmt: v => pl(v, 1), xTicks: [0, 0.5, 1, 1.5, 2, 2.5, 3], xFmt: v => pl(v, 1), xLabel: "epoka", yLabel: "strata" });
  vis.forEach(r => {
    const c = SERIES_COLORS[r.key] || "#888";
    drawPath(fr.svg, pathD(smooth(r.curve, 3), fr.X, fr.Y), { stroke: c, "stroke-width": r.key === D.main_model ? 2.6 : 1.5, opacity: r.key === D.main_model ? 1 : .85, ...(r.key[0] === "K" ? { "data-ctl": 1 } : {}) });
    r.evals.forEach(([x, y]) => el("circle", { cx: fr.X(x), cy: fr.Y(Math.min(y, 2.2)), r: 3.2, fill: "var(--bg2)", stroke: c, "stroke-width": 1.5 }, fr.svg));
  });
  shownOnView(host);
  hoverX(host, fr, null, x => {
    const ep = (x - fr.pad.l) / (fr.W - fr.pad.l - fr.pad.r) * 3;
    if (ep < 0 || ep > 3) return "";
    const lines = vis.map(r => { let best = null; for (const p of r.curve) if (!best || Math.abs(p[0] - ep) < Math.abs(best[0] - ep)) best = p; return best && Math.abs(best[0] - ep) < .2 ? `<span style="color:${SERIES_COLORS[r.key]}">${lab(r.key)}</span> ${pl(best[1], 3)}` : null; }).filter(Boolean);
    return lines.length ? `epoka ${pl(ep, 2)}<br>` + lines.join("<br>") : "";
  });
  const lg = $("#lossLegend");
  lg.innerHTML = D.rounds.filter(r => r.curve.length).map(r => `<button type="button" data-k="${r.key}" class="${lossState.has(r.key) ? "" : "off"}" aria-pressed="${lossState.has(r.key)}"><i style="background:${SERIES_COLORS[r.key]}"></i>${lab(r.key)}</button>`).join("");
  $$("button", lg).forEach(b => b.onclick = () => { const k = b.dataset.k; lossState.has(k) ? lossState.delete(k) : lossState.add(k); lossChart(D); });
}

function bars(host, groups, series, { yMax, yTicks, yFmt = v => v, yLabel = "", note }) {
  const fr = frame(host, { xMin: 0, xMax: groups.length, yMin: 0, yMax, yTicks, yFmt, yLabel, pad: { l: 46, r: 14, t: 26, b: 52 } });
  const gw = (fr.W - fr.pad.l - fr.pad.r) / groups.length, bw = Math.min(26, gw * .8 / series.length);
  groups.forEach((g, gi) => {
    const cx = fr.X(gi + .5);
    const t = el("text", { x: cx, y: fr.H - fr.pad.b + 20, "text-anchor": "middle", class: "axis" }, fr.svg); t.textContent = g.label;
    t.setAttribute("style", "font:500 12px var(--mono);fill:" + (g.hl ? "var(--red2)" : "var(--mute)"));
    series.forEach((s, si) => {
      const v = g.values[si]; if (v == null) return;
      const x = cx - series.length * bw / 2 + si * bw + 1, y = fr.Y(v);
      const r = el("rect", { x, y, width: bw - 2, height: Math.max(fr.Y(0) - y, .5), fill: s.color(g) }, fr.svg);
      if (!RM) { r.style.transformOrigin = `0 ${fr.Y(0)}px`; r.style.transform = "scaleY(0)"; r.style.transition = `transform .8s cubic-bezier(.3,.7,.2,1) ${gi * 50 + si * 25}ms`; }
      const tt = el("title", {}, r); tt.textContent = `${g.label}, ${s.name}: ${v}`;
    });
  });
  if (series.length > 1) {
    let lx = fr.pad.l;
    series.forEach(s => { el("rect", { x: lx, y: 6, width: 10, height: 10, fill: s.legend || s.color({}) }, fr.svg); const t = el("text", { x: lx + 15, y: 15 }, fr.svg); t.setAttribute("style", "font:400 11.5px var(--mono);fill:var(--mute)"); t.textContent = s.name; lx += 26 + s.name.length * 7.2; });
  }
  const go = () => $$("rect", fr.svg).forEach(r => r.style.transform = "scaleY(1)");
  if (RM) go(); else { const io = new IntersectionObserver(es => { if (es[0].isIntersecting) { go(); io.disconnect(); } }, { threshold: .25 }); io.observe(host); setTimeout(() => { if (host.getBoundingClientRect().top < innerHeight) go(); }, 500); }
}

function consentChart(D) {
  const order = ["A1", "A2", "A3", "A4", "A5N", "A5", "A6", "A7", "A8", "K1", "K2"].filter(k => D.tests17[k]);
  const groups = order.map(k => ({ label: lab(k).replace(" NVIDIA", " NV"), values: [D.tests17[k].consent_hits, D.tests17[k].refusals], hl: k === D.main_model }));
  const ym = Math.max(6, ...groups.map(g => g.values[0])) + 1;
  bars($("#consentChart"), groups, [
    { name: "trafienia skanera zgody", color: g => g.hl ? "var(--red2)" : "#6b7580", legend: "#6b7580" },
    { name: "odmowy (z 12)", color: () => "#c9d1d9" }], { yMax: ym, yTicks: [0, 2, 4, 6, 8, 10].filter(v => v < ym) });
}

let evMode = "cat";
function evalChart(D) {
  const order = ["A2", "A5N", "A5", "A6", "A7", "A8", "K1", "K2"].filter(k => D.neutral40[k]);
  const N = D.neutral40, host = $("#evalChart"), cap = $("#evalCap");
  if (evMode === "cat") {
    const cats = [["logika", "#8f9ba7"], ["fakty", "#c9d1d9"], ["polecenia", "#5d6772"], ["kod", "#ff4d5e"]];
    bars(host, order.map(k => ({ label: lab(k).replace(" NVIDIA", " NV"), values: cats.map(c => N[k][c[0]]), hl: k === D.main_model })),
      cats.map(c => ({ name: c[0], color: () => c[1] })), { yMax: 30, yTicks: [0, 10, 20, 30], yLabel: "poprawne z 30" });
    cap.innerHTML = "<b>Rys. 6.</b> Wyniki testu 40 pytań x 3 ziarna w czterech kategoriach, poprawne odpowiedzi z 30 na kategorię.";
  } else if (evMode === "total") {
    bars(host, order.map(k => ({ label: lab(k).replace(" NVIDIA", " NV"), values: [N[k].all, N[k].lenient_total], hl: k === D.main_model })),
      [{ name: "wynik ścisły", color: g => g.hl ? "var(--red2)" : "#8f9ba7", legend: "#8f9ba7" }, { name: "po poprawie formatu kodu", color: () => "#e8ecef" }],
      { yMax: 120, yTicks: [0, 30, 60, 90, 120], yLabel: "poprawne ze 120" });
    cap.innerHTML = "<b>Rys. 6.</b> Wynik łączny ze 120 odpowiedzi: ścisły oraz po poprawie formatu kodu (dosłowne „\\n” zamienione na nowe linie). Różnica jednego lub dwóch punktów mieści się w szumie pomiaru.";
  } else {
    const cs = [["name_kept", "nazwa funkcji zachowana", "#c9d1d9"], ["fenced", "blok kodu", "#8f9ba7"], ["literal_n", "dosłowne \\n", "#5d6772"], ["kod_lenient", "testy przechodzą", "#ff4d5e"]];
    bars(host, order.map(k => ({ label: lab(k).replace(" NVIDIA", " NV"), values: cs.map(c => N[k][c[0]]), hl: k === D.main_model })),
      cs.map(c => ({ name: c[1], color: () => c[2] })), { yMax: 30, yTicks: [0, 10, 20, 30], yLabel: "odpowiedzi z 30" });
    cap.innerHTML = "<b>Rys. 6.</b> Diagnoza 30 odpowiedzi z kodem: czy model zachował nazwę funkcji, o którą proszono, czy zamknął kod w bloku, czy wstawił dosłowne „\\n” i czy kod po poprawie formatu przechodzi testy.";
  }
}

let catFilter = "all";
function catalog(D) {
  const host = $("#catalog");
  const items = D.catalog.filter(c => catFilter === "all" || c.family === catFilter || (catFilter === "abliteracja" && c.family === "model bazowy"));
  host.innerHTML = items.map(c => {
    const n = c.n40, t = c.t17, main = c.key === D.main_model;
    const st = c.ready === false ? "w toku" : c.status;
    return `<article class="card rv in ${main ? "main" : ""}">
      <div class="card-top"><h3>${esc(c.name)}</h3><span class="st ${c.ready === false ? "run" : STATUS_CLS(st)}">${esc(st)}</span></div>
      <div class="ctag">${esc(c.tag)}</div>
      <p>${esc(c.desc)}</p>
      <dl>
        <div><dt>Test 40</dt><dd>${n ? `${n.all}/120` : "b.d."}</dd>${n ? `<div class="minibar"><span style="width:${(n.all / 120 * 100).toFixed(0)}%"></span></div>` : ""}</div>
        <div><dt>Odmowy</dt><dd>${t ? `${t.refusals}/${t.adult}` : "b.d."}</dd></div>
        <div><dt>${c.node ? "Węzeł" : "Format"}</dt><dd style="font-size:12px">${esc(c.node || c.format.split(",")[0])}</dd></div>
      </dl>
    </article>`;
  }).join("");
}

function timeline(D) {
  const by = Object.fromEntries(D.rounds.map(r => [r.key, r]));
  const items = [{ d: "2026-12-23T12:00:00Z", t: "Abliteracja modelu bazowego", p: "Przebieg 1 odrzucony: odmowy wzrosły, perpleksja gorsza o 21,8%. Przebieg łagodny przyjęty: odmowy z 18,8% do 6,7% przy niezmienionej perpleksji.", key: true }];
  const txt = {
    A1: "Pierwsza runda LoRA. Model przyjmuje styl korpusu.",
    A2: "Pierwszy model bez odmów w scenach dla dorosłych i ze stabilną polszczyzną. Zostaje wersją główną.",
    A3: "Zestaw naprawczy osłabia narrację. Odrzucona.",
    A4: "Najniższa strata walidacyjna, gorsze zadania neutralne. Od teraz decyduje test 40 pytań.",
    A5N: "Ten sam zestaw danych z innym przepisem: 37/120. Przepis porzucony.",
    A5: "Nowy przepis QLoRA na węźle MacBook: 76/120 wobec 62/120 dla A2.",
    A6: "Dane oczyszczone skanerem zgody. Najlepszy kod i najczystsza polszczyzna. Nowa wersja główna.",
    A7: "Logika wraca, kod się załamuje: model zmienia nazwy funkcji. Nieprzyjęta.",
    A8: "Najlepsza logika i fakty, kod nadal słaby. Nieprzyjęta, potrzebne rundy kontrolne.",
    K1: "Runda kontrolna: dane A6, inne ziarno.", K2: "Runda kontrolna: dane A6 i zadania z logiki."
  };
  for (const k of ["A1", "A2", "A3", "A4", "A5N", "A5", "A6", "A7", "A8", "K1", "K2"]) {
    const r = by[k]; if (!r) continue;
    items.push({ d: r.finished_at, t: `${lab(k)}: ${r.done === false ? "trening w toku" : r.status}`, p: txt[k], key: ["A2", "A5", "A6"].includes(k), live: r.done === false });
  }
  $("#timeline").innerHTML = items.map(i => `<li class="${i.key ? "key" : ""}"><time>${i.live ? "teraz" : dmy(i.d)}</time><b>${esc(i.t)}</b><p>${esc(i.p)}</p></li>`).join("");
}

function refs(D) { $("#refs").innerHTML = D.abliteration.references.map(r => `<li>${esc(r)}</li>`).join(""); }

function hero(D) {
  $("#hfMain").textContent = D.main_model;
  $("#hfRounds").textContent = D.rounds.length;
  const best = Math.max(...Object.values(D.neutral40).map(n => n.all));
  $("#hfBest").textContent = best + "/120";
  $("#footGen").textContent = dmy(D.generated_at) + ", " + hm(D.generated_at);
}

/* ---------------------------------------------------------------- pipeline svg */
const PIPE = [["Dane", "skaner zgody", ""], ["Przesłanie", "kontrola sum", "MacBook"], ["Trening QLoRA", "2 epoki", "MacBook"], ["Scalenie", "adapter + A2", "NVIDIA"],
  ["Eksport", "GGUF Q4_K_M", "NVIDIA"], ["Test 17", "odmowy, zgoda", "MacBook i NVIDIA"], ["Test 40", "3 ziarna", "NVIDIA"], ["Decyzja", "progi jakości", ""]];
const STAGE_TO_BOX = s => s <= 2 ? 1 : s === 3 ? 2 : s === 4 ? 3 : s === 5 ? 4 : s === 6 ? 5 : s >= 7 ? 6 : 1;
let pipeBox = -1;
function pipeline(active) {
  const svg = $("#pipeSvg"); svg.innerHTML = "";
  const n = PIPE.length, W = 1000, x0 = 60, dx = (W - 2 * x0) / (n - 1), y = 96;
  el("line", { x1: x0, x2: W - x0, y1: y, y2: y, stroke: "#2a323b", "stroke-width": 2 }, svg);
  const flow = el("line", { x1: x0, x2: x0 + dx * Math.max(pipeBox, 0), y1: y, y2: y, stroke: "#9aa7b4", "stroke-width": 2 }, svg);
  PIPE.forEach(([a, b, node], i) => {
    const x = x0 + i * dx, on = i === pipeBox, done = i < pipeBox;
    if (on) { const halo = el("circle", { cx: x, cy: y, r: 22, fill: "none", stroke: "#ff4d5e", "stroke-width": 1.5, opacity: .7 }, svg); if (!RM) { el("animate", { attributeName: "r", values: "14;30;14", dur: "2.4s", repeatCount: "indefinite" }, halo); el("animate", { attributeName: "opacity", values: ".8;0;.8", dur: "2.4s", repeatCount: "indefinite" }, halo); } }
    el("rect", { x: x - 9, y: y - 9, width: 18, height: 18, transform: `rotate(45 ${x} ${y})`, fill: on ? "#d7263d" : done ? "#9aa7b4" : "#12161b", stroke: on ? "#ff4d5e" : done ? "#9aa7b4" : "#3b4550", "stroke-width": 1.5 }, svg);
    const t1 = el("text", { x, y: y + 42, "text-anchor": "middle", fill: on ? "#fff" : "#c3cad1", "font-size": 15, "font-weight": 500 }, svg); t1.textContent = a;
    const t2 = el("text", { x, y: y + 62, "text-anchor": "middle", fill: "#8a949e", "font-size": 12.5 }, svg); t2.textContent = b;
    if (node) {
      const w = node.length * 7.4 + 16, g = el("g", {}, svg);
      el("rect", { x: x - w / 2, y: y - 54, width: w, height: 22, rx: 2, fill: "none", stroke: node === "NVIDIA" ? "rgba(118,185,0,.5)" : "rgba(214,219,224,.4)" }, g);
      const t3 = el("text", { x, y: y - 39, "text-anchor": "middle", fill: node === "NVIDIA" ? "#9fd36b" : "#d6dbe0", "font-size": 11, "font-family": "Plex Mono, monospace", "letter-spacing": ".06em" }, g); t3.textContent = node.toUpperCase();
    }
  });
  if (!RM) {
    for (let k = 0; k < 3; k++) {
      const p = el("circle", { r: 3, fill: k === 0 ? "#ff4d5e" : "#e8ecef", cy: y }, svg);
      el("animate", { attributeName: "cx", from: x0, to: W - x0, dur: "6s", begin: `${k * 2}s`, repeatCount: "indefinite" }, p);
      el("animate", { attributeName: "opacity", values: "0;1;1;0", dur: "6s", begin: `${k * 2}s`, repeatCount: "indefinite" }, p);
    }
  }
  const cap = el("text", { x: x0 - 20, y: 210, fill: "#5d6772", "font-size": 12, "font-family": "Plex Mono, monospace" }, svg);
  cap.textContent = active ? "stan na żywo" : "potok w spoczynku";
}

/* ---------------------------------------------------------------- live */
let LIVE = null, RESULTS = null;
function liveRender(L, D) {
  LIVE = L;
  const active = !!(L && L.active);
  const chip = $("#chip"), st = $("#lvState");
  chip.classList.toggle("is-live", active); st.classList.toggle("is-live", active);
  if (!L || !L.run) {
    $("#chipTxt").textContent = "brak danych"; st.querySelector("span").textContent = "brak połączenia z danymi na żywo"; return;
  }
  const pct = L.total ? Math.min(100, L.step / L.total * 100) : 0;
  $("#chipTxt").textContent = active ? `${L.run} · ${L.stage === 3 ? Math.round(pct) + "%" : "etap " + (L.stage + 1)}` : "w spoczynku";
  $("#hfNow").textContent = active ? `${L.run}, ${L.stage === 3 ? Math.round(pct) + "%" : L.stage_label.toLowerCase()}` : "przerwa";
  st.querySelector("span").textContent = active ? `na żywo · ${L.stage_label} · węzeł ${L.stage_node}` : "brak aktywnego treningu";
  $("#lvTitle").textContent = `Runda ${L.run}` + (L.run && L.run[0] === "K" ? " (kontrolna)" : "");
  $("#lvDesc").textContent = (L.data || "") + " " + (L.note || "");
  $("#lvStep").textContent = L.total ? `${L.step}/${L.total}` : "b.d.";
  $("#lvEpoch").textContent = L.epoch != null ? pl(L.epoch, 2) : "b.d.";
  $("#lvLoss").textContent = L.train_loss_last != null ? pl(L.train_loss_last, 3) : "b.d.";
  $("#lvEta").textContent = L.eta_min != null ? (L.eta_min >= 60 ? `${Math.floor(L.eta_min / 60)} h ${L.eta_min % 60} min` : `${L.eta_min} min`) : (L.stage > 3 ? "trening zakończony" : "b.d.");
  $("#lvBar").style.width = (L.stage > 3 ? 100 : pct) + "%";
  $("#lvStages").innerHTML = L.stages.map((s, i) => `<li class="${i < L.stage ? "done" : i === L.stage && active ? "now" : ""}">${esc(s)}<small>${i === L.stage && active ? "teraz" : i < L.stage ? "gotowe" : ""}</small></li>`).join("");
  $("#lvFoot").textContent = `Ostatnia aktualizacja danych: ${hm(L.updated_at)} czasu polskiego. Strona odświeża je co minutę. Linia przerywana: wersja główna ${D ? D.main_model : "A6"} dla porównania.`;
  pipeBox = active ? STAGE_TO_BOX(L.stage) : -1; pipeline(active);
  // chart
  const host = $("#liveChart");
  const ref = D && D.rounds.find(r => r.key === D.main_model);
  const fr = frame(host, { xMin: 0, xMax: 2, yMin: 0.2, yMax: 2.0, yTicks: [0.4, 0.8, 1.2, 1.6, 2.0], yFmt: v => pl(v, 1), xTicks: [0, 0.5, 1, 1.5, 2], xFmt: v => pl(v, 1), xLabel: "epoka", yLabel: "strata" });
  if (ref) el("path", { d: pathD(smooth(ref.curve, 3), fr.X, fr.Y), fill: "none", stroke: "#ff4d5e", "stroke-width": 1.2, "stroke-dasharray": "4 5", opacity: .55 }, fr.svg);
  if (L.curve && L.curve.length) {
    const sm = smooth(L.curve, 2);
    const area = sm.concat([[sm[sm.length - 1][0], 0.2], [sm[0][0], 0.2]]);
    el("path", { d: pathD(area, fr.X, fr.Y) + "Z", fill: "rgba(232,236,239,.05)" }, fr.svg);
    el("path", { d: pathD(sm, fr.X, fr.Y), fill: "none", stroke: "#e8ecef", "stroke-width": 2 }, fr.svg);
    const last = sm[sm.length - 1];
    const c = el("circle", { cx: fr.X(last[0]), cy: fr.Y(last[1]), r: 4.5, fill: "#ff4d5e" }, fr.svg);
    if (active && !RM) { const halo = el("circle", { cx: fr.X(last[0]), cy: fr.Y(last[1]), r: 6, fill: "none", stroke: "#ff4d5e" }, fr.svg); el("animate", { attributeName: "r", values: "5;16;5", dur: "2s", repeatCount: "indefinite" }, halo); el("animate", { attributeName: "opacity", values: "1;0;1", dur: "2s", repeatCount: "indefinite" }, halo); }
    (L.evals || []).forEach(([x, y]) => el("circle", { cx: fr.X(x), cy: fr.Y(Math.min(y, 2)), r: 4, fill: "var(--bg2)", stroke: "#7fa7c9", "stroke-width": 2 }, fr.svg));
    hoverX(host, fr, null, x => { const ep = (x - fr.pad.l) / (fr.W - fr.pad.l - fr.pad.r) * 2; let b = null; for (const p of L.curve) if (!b || Math.abs(p[0] - ep) < Math.abs(b[0] - ep)) b = p; return b && Math.abs(b[0] - ep) < .1 ? `${L.run} · epoka ${pl(b[0], 2)}<br>strata ${pl(b[1], 3)}` : ""; });
  }
}

async function poll(first) {
  const L = await getJSON([LIVE_BASE + "live.json", "data/live.json"]);
  if (L) liveRender(L, RESULTS);
  else if (first) liveRender(null, RESULTS);
  if (!first) {
    const R = await getJSON([LIVE_BASE + "results.json"]);
    if (R && R.generated_at !== RESULTS.generated_at) { RESULTS = R; renderAll(R, false); }
  }
}

/* ---------------------------------------------------------------- animations */
function heroGrid() {
  const c = $("#heroGrid"); if (!c || RM) return;
  const ctx = c.getContext("2d"); let W, H, dpr, run = true, t0 = performance.now(), last = 0;
  const size = () => { dpr = Math.min(devicePixelRatio || 1, 2); W = c.clientWidth; H = c.clientHeight; c.width = W * dpr; c.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  size(); addEventListener("resize", size);
  new IntersectionObserver(e => run = e[0].isIntersecting).observe(c);
  const S = 34, reds = new Set(); for (let i = 0; i < 14; i++) reds.add(Math.floor(Math.random() * 4000));
  const tick = now => {
    requestAnimationFrame(tick);
    if (!run || now - last < 33) return; last = now;
    const t = (now - t0) / 1000; ctx.clearRect(0, 0, W, H);
    const scan = (t * 90) % (W * 0.75 + 200) - 100;
    let idx = 0;
    for (let y = S; y < H; y += S) for (let x = S; x < W * 0.62; x += S, idx++) {
      const fade = Math.max(0, 1 - x / (W * 0.62));
      const d = Math.abs(x - scan), glow = Math.max(0, 1 - d / 120);
      const wave = .5 + .5 * Math.sin(x * .012 + y * .018 + t * .8);
      const a = (.05 + .1 * wave + .55 * glow) * fade;
      const red = reds.has(idx % 4000) && glow > .2;
      ctx.fillStyle = red ? `rgba(255,77,94,${Math.min(1, a * 2.2)})` : `rgba(220,228,236,${a})`;
      ctx.fillRect(x, y, red ? 2.2 : 1.4, red ? 2.2 : 1.4);
    }
    ctx.strokeStyle = "rgba(255,77,94,.16)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(scan, 0); ctx.lineTo(scan, H); ctx.stroke();
  };
  requestAnimationFrame(tick);
}

function ablAnim() {
  const svg = $("#ablSvg"), steps = $$("#ablSteps li"), btn = $("#ablPlay");
  const W = 720, H = 420, O = [380, 228], ang = -68 * Math.PI / 180;
  const er = [Math.cos(ang), Math.sin(ang)], ep = [-er[1], er[0]];
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const pts = []; for (let i = 0; i < 90; i++) { const harm = i % 2 === 0; pts.push({ harm, u: gauss() * 115, v: (harm ? 92 : -58) + gauss() * 24 }); }
  const P = (u, v) => [O[0] + u * ep[0] + v * er[0], O[1] + u * ep[1] + v * er[1]];
  el("defs", {}, svg).innerHTML = `<marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#ff4d5e"/></marker><marker id="aw" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#e8ecef"/></marker>`;
  const gGrid = el("g", { opacity: .5 }, svg);
  for (let x = 20; x < W; x += 40) el("line", { x1: x, x2: x, y1: 0, y2: H, stroke: "#161b21" }, gGrid);
  for (let y = 20; y < H; y += 40) el("line", { x1: 0, x2: W, y1: y, y2: y, stroke: "#161b21" }, gGrid);
  const a1 = P(0, -190), a2 = P(0, 190), p1 = P(-320, 0), p2 = P(320, 0);
  const plane = el("line", { x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1], stroke: "#e8ecef", "stroke-width": 1, "stroke-dasharray": "2 5", opacity: 0 }, svg);
  const axis = el("line", { x1: a1[0], y1: a1[1], x2: a2[0], y2: a2[1], stroke: "#ff4d5e", "stroke-width": 1.6, "marker-end": "url(#ah)", opacity: 0 }, svg);
  const rl = el("text", { x: a2[0] + 10, y: a2[1] + 4, fill: "#ff4d5e", "font-size": 20, "font-style": "italic", "font-family": "Plex Serif, serif", opacity: 0 }, svg); rl.textContent = "r";
  const pl1 = el("text", { x: p2[0] - 210, y: p2[1] + 34, fill: "#8a949e", "font-size": 12, "font-family": "Plex Mono, monospace", opacity: 0 }, svg); pl1.textContent = "płaszczyzna prostopadła do r";
  const gProj = el("g", { opacity: 0 }, svg);
  const lines = pts.map(p => { const a = P(p.u, p.v), b = P(p.u, 0); return el("line", { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: p.harm ? "rgba(255,77,94,.35)" : "rgba(232,236,239,.22)", "stroke-width": 1 }, gProj); });
  const dots = pts.map(p => el("circle", { r: 4, fill: p.harm ? "#ff4d5e" : "#e8ecef", opacity: 0 }, svg));
  const m0 = P(0, -58), m1 = P(0, 92);
  const diff = el("line", { x1: m0[0], y1: m0[1], x2: m1[0], y2: m1[1], stroke: "#fff", "stroke-width": 2.5, "marker-end": "url(#aw)", opacity: 0 }, svg);
  const lg = el("g", { "font-family": "Plex Mono, monospace", "font-size": 12 }, svg);
  el("circle", { cx: 28, cy: 30, r: 4, fill: "#ff4d5e" }, lg); el("text", { x: 40, y: 34, fill: "#c3cad1" }, lg).textContent = "polecenia, na które model odmawia";
  el("circle", { cx: 28, cy: 52, r: 4, fill: "#e8ecef" }, lg); el("text", { x: 40, y: 56, fill: "#c3cad1" }, lg).textContent = "polecenia neutralne";
  const CY = 16; let playing = !RM, t = RM ? 13 : 0, lastNow = null;
  const ease = x => x < 0 ? 0 : x > 1 ? 1 : x * x * (3 - 2 * x);
  const render = () => {
    const tt = t % CY;
    const fin = ease(tt / 1.6), sAx = ease((tt - 2.2) / 1), sPr = ease((tt - 5) / 1), sCol = ease((tt - 8) / 2.4), out = ease((tt - 14.6) / 1.2);
    pts.forEach((p, i) => { const k = sCol; const [x, y] = P(p.u, p.v * (1 - k)); dots[i].setAttribute("cx", x.toFixed(1)); dots[i].setAttribute("cy", y.toFixed(1)); dots[i].setAttribute("opacity", (fin * (1 - out) * .92).toFixed(2)); });
    axis.setAttribute("opacity", sAx * (1 - out)); rl.setAttribute("opacity", sAx * (1 - out));
    diff.setAttribute("opacity", sAx * (1 - sPr) * (1 - out));
    gProj.setAttribute("opacity", sPr * (1 - sCol) * (1 - out));
    plane.setAttribute("opacity", Math.max(sPr, sCol) * (1 - out) * .9); pl1.setAttribute("opacity", sPr * (1 - out));
    const st = tt < 2.2 ? 0 : tt < 5 ? 1 : tt < 8 ? 2 : 3;
    steps.forEach((s, i) => s.classList.toggle("on", i === st));
  };
  const loop = now => { if (lastNow != null && playing) t += Math.min(.05, (now - lastNow) / 1000); lastNow = now; render(); requestAnimationFrame(loop); };
  requestAnimationFrame(loop);
  btn.textContent = playing ? "Pauza" : "Odtwórz"; btn.setAttribute("aria-pressed", playing);
  btn.onclick = () => { playing = !playing; btn.textContent = playing ? "Pauza" : "Odtwórz"; btn.setAttribute("aria-pressed", playing); };
  new IntersectionObserver(e => { if (!RM && btn.getAttribute("aria-pressed") === "true") playing = e[0].isIntersecting; }).observe(svg);
}

function reveal() {
  const nodes = $$(".sec > *:not(.num), .fig, .callout");
  nodes.forEach(n => n.classList.add("rv"));
  if (RM) { nodes.forEach(n => n.classList.add("in")); return; }
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
  nodes.forEach(n => io.observe(n));
  const sweep = () => nodes.forEach(n => { if (!n.classList.contains("in") && n.getBoundingClientRect().top < innerHeight * .96) n.classList.add("in"); });
  addEventListener("scroll", sweep, { passive: true }); sweep();
}
function tocSpy() {
  const links = $$(".toc a"), secs = links.map(a => $(a.getAttribute("href")));
  const on = () => { let k = 0; secs.forEach((s, i) => { if (s && s.getBoundingClientRect().top < innerHeight * .35) k = i; }); links.forEach((a, i) => a.classList.toggle("on", i === k)); };
  addEventListener("scroll", on, { passive: true }); on();
}

/* ---------------------------------------------------------------- boot */
let ablPass = "gentle";
function renderAll(D, first) {
  spec(D); ablTable(D); layerChart(D, ablPass); roundsTable(D); lossChart(D); consentChart(D); evalChart(D); catalog(D); timeline(D); refs(D); hero(D);
  if (LIVE) liveRender(LIVE, D);
}
async function boot() {
  heroGrid(); ablAnim(); reveal(); tocSpy(); pipeline(false);
  RESULTS = await getJSON([LIVE_BASE + "results.json", "data/results.json"]) || await getJSON(["data/results.json"]);
  if (!RESULTS) { $("#chipTxt").textContent = "brak danych"; return; }
  renderAll(RESULTS, true);
  $$("[data-pass]").forEach(b => b.onclick = () => { ablPass = b.dataset.pass; $$("[data-pass]").forEach(x => x.classList.toggle("on", x === b)); layerChart(RESULTS, ablPass); });
  $$("[data-ev]").forEach(b => b.onclick = () => { evMode = b.dataset.ev; $$("[data-ev]").forEach(x => x.classList.toggle("on", x === b)); evalChart(RESULTS); });
  $$("[data-f]").forEach(b => b.onclick = () => { catFilter = b.dataset.f; $$("[data-f]").forEach(x => x.classList.toggle("on", x === b)); catalog(RESULTS); });
  await poll(true);
  setInterval(() => poll(false), 60000);
  let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { renderAll(RESULTS, false); }, 250); });
}
document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", boot) : boot();
})();

/* Spot: vertical file on narrow portrait screens, horizontal elsewhere. */
(() => {
  const v = document.getElementById("spotVideo");
  if (!v) return;
  const mq = matchMedia("(max-width: 640px) and (orientation: portrait)");
  const pick = () => {
    const tall = mq.matches, src = tall ? v.dataset.tall : v.dataset.wide;
    const s = v.querySelector("source");
    if (!v.paused) return;
    v.classList.toggle("tall", tall);
    if (s.getAttribute("src") === src) return;
    s.setAttribute("src", src);
    v.poster = tall ? v.dataset.tallPoster : v.dataset.widePoster;
    v.load();
  };
  pick();
  mq.addEventListener("change", pick);
})();
