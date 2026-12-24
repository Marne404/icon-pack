(function () {
  "use strict";
  const P = window.PACK, I = P.icons, S = window.Search, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const ID = new Map(I.map((r, i) => [r.k, i])), CAT = Object.fromEntries(P.cats.map(c => [c.id, c])), cat = i => I[i].k.split("/")[0], slug = i => I[i].k.split("/")[1];
  const web = location.protocol.startsWith("http"), ONLINE = P.online || null, BASE = ONLINE ? "dist/" : web ? "/dist/" : "../dist/", api = { on: false, root: "", reveal: false };
  const HEX = { red: "#e72e46", orange: "#ff9500", yellow: "#ffdc00", green: "#5fd865", teal: "#21cfbb", blue: "#38b6ff", purple: "#a50cff", pink: "#ff86ab", brown: "#a4573f", black: "#1a1a1a", grey: "#9fb0ba", white: "#ffffff" };
  const BACKS = [["#dde5ec", "Light"], ["#ffffff", "White"], ["#2b3050", "Navy"], ["#1a1a1a", "Black"], ["#66bb5a", "Grass"], ["#6cc3f7", "Sky"], ["#f3b562", "Sand"], ["checker", "Transparent"]];
  /** the counter of the public site (stats.js); at home there is none */
  const track = (kind, key, n) => window.track && window.track(kind, key, n);
  const plural = (n, w) => `${n.toLocaleString("en")} ${w}${n === 1 ? "" : "s"}`;

  // ---------- state ----------
  const ui = Object.assign({ style: "outline", size: 96, back: "#dde5ec", names: true, zip: "256", dl: "512" }, load("iconpack.ui") || {});
  let route = { view: "icons", id: "" }, q = "", fams = new Set(), open = -1, sel = new Set(), last = -1, picking = false, shown = [], cols = [];
  function load(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }
  function keep(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window */ } }
  const saveUi = () => keep("iconpack.ui", ui);

  // ---------- the pack's own lettering ----------
  function letters(t, h, fill = "#fff") {
    let x = 0, d = ""; const GAP = 7;
    for (const c of t.toUpperCase()) {
      if (c === " ") { x += 46; continue; }
      const g = P.glyphs[c] || (c === "&" ? P.glyphs["+"] : null); if (!g) { x += 12; continue; }
      d += `<path transform="translate(${(x - g[1]).toFixed(1)} 0)" d="${g[0]}"/>`; x += g[2] - g[1] + GAP;
    }
    const w = Math.max(1, x - GAP), k = h / 100, o = 17;
    return `<svg class="letters" aria-hidden="true" width="${((w + 2 * o + 6) * k).toFixed(1)}" height="${((100 + 2 * o + 12) * k).toFixed(1)}" viewBox="${-o} ${-o} ${w + 2 * o + 6} ${100 + 2 * o + 12}"><g fill="#1a1a1a" stroke="#1a1a1a" stroke-width="${2 * o - 4}" stroke-linejoin="round"><g>${d}</g><g transform="translate(3 6)">${d}</g><g transform="translate(6 12)">${d}</g></g><g fill="${fill}">${d}</g></svg>`;
  }
  const title = (t, extra = "", h = 22) => `<div class="head"><h2 aria-label="${esc(t)}">${letters(t, h)}</h2>${extra}</div>`;

  // ---------- pictures ----------
  const SIZES = [32, 64, 128, 256, 512, 1024];
  /** online there are only the SVGs (all PNGs together are too large to host): file() draws the PNG from them */
  const src = (i, px = 256, style = ui.style) => ONLINE ? `${BASE}${cat(i)}/${style}/svg/${slug(i)}.svg?${I[i].v}` : `${BASE}${cat(i)}/${style}/${px === "svg" ? "svg" : px}/${slug(i)}.${px === "svg" ? "svg" : "png"}`;
  async function file(i, px) {
    const r = await fetch(src(i, px)); if (!r.ok) throw new Error(r.status); if (!ONLINE || px === "svg") return r.blob();
    const over = px < 128 ? 4 : 1, big = px * over, t = (await r.text()).replace('width="256" height="256"', `width="${big}" height="${big}"`), u = URL.createObjectURL(new Blob([t], { type: "image/svg+xml" }));   // small sizes: drawn larger and scaled down, like the exported files
    try {
      const im = new Image(); im.src = u; await im.decode(); let c = null, n = big;
      for (let s = im; ; s = c, n /= 2) { const k = document.createElement("canvas"); k.width = k.height = n; const x = k.getContext("2d"); x.imageSmoothingQuality = "high"; x.drawImage(s, 0, 0, n, n); c = k; if (n <= px) break; }
      return await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error("no picture")), "image/png"));
    } finally { URL.revokeObjectURL(u); }
  }
  const THUMBS = [128, 256, 384];
  /** small WebP for tiles; the version in the address lets every device keep it for good */
  const thumb = (i, css) => { const n = css * Math.min(devicePixelRatio, 2) * .92, px = THUMBS.find(s => s >= n); return px ? `t/${ui.style[0]}/${px}/${I[i].k}.webp?${I[i].v}` : src(i, fit(css)); };
  const fit = css => SIZES.find(s => s >= css * Math.min(devicePixelRatio, 2) * .92) || 512;
  const img = (i, css, lazy = true) => `<img src="${thumb(i, css)}" width="${css}" height="${css}" alt="" ${lazy ? 'loading="lazy" decoding="async"' : ""} draggable="false">`;
  const G = new Map(); I.forEach((r, i) => { if (r.g) G.set(r.g, [...(G.get(r.g) || []), i]); });
  /** one tile per family of variants (24 colours of the same empty badge), represented by its best hit */
  function fold(L) { const seen = new Set(); return L.filter(i => { const g = I[i].g; if (!g) return true; if (seen.has(g)) return false; seen.add(g); return true; }).map(i => !q.trim() && !fams.size && I[i].k.startsWith("gamepass-b") ? G.get(I[i].g)[MIX[[...seen].filter(g => /badge/.test(g)).indexOf(I[i].g) % MIX.length]] ?? i : i); }
  const MIX = [0, 14, 8, 9, 3, 1, 6, 20, 17, 2, 10, 11, 4, 23, 7, 18, 5, 16, 12, 21, 15, 9, 0, 19, 8, 14];   // empty badges: every shape in another color
  function tile(i, css) {
    const r = I[i], g = r.g && G.get(r.g).length, n = r.g && r.k.startsWith("gamepass-b") ? r.n.split(",")[0] : r.n;
    return `<div class="tile${sel.has(i) ? " on" : ""}${open === i ? " open" : ""}" role="button" tabindex="0" data-i="${i}" draggable="true" title="${esc(n)}" aria-label="${esc(n)}">${img(i, css)}<span class="tick" aria-hidden="true"></span>${g ? `<span class="vary">${g} colors</span>` : ""}<span class="name">${esc(n)}</span></div>`;
  }
  let eye = null;
  /** big grids are filled block by block when they come into view */
  function grid(L) {
    const css = ui.size, out = []; const w = Math.max(280, $("#main").clientWidth), per = Math.max(2, Math.floor(w / (css + 22))), row = css + (ui.names ? 42 : 18);
    for (let k = 0; k < L.length; k += 180) { const b = L.slice(k, k + 180); out.push(`<div class="grid" data-l="${b.join(" ")}" style="--s:${css}px;min-height:${Math.ceil(b.length / per) * row}px"></div>`); }
    shown.push(...L); return out.join("");
  }
  function watch() {
    eye && eye.disconnect();
    eye = new IntersectionObserver(E => E.forEach(e => { if (!e.isIntersecting) return; const b = e.target; eye.unobserve(b); b.innerHTML = b.dataset.l.split(" ").map(i => tile(+i, ui.size)).join(""); b.style.minHeight = ""; }), { rootMargin: "900px 0px" });
    $$(".grid[data-l]").forEach(b => eye.observe(b));
  }
  const cluster = (L, css = 60) => `<span class="cluster">${L.slice(0, 5).map((i, k) => `<img class="c${k}" src="${thumb(i, k ? css * .72 : css)}" alt="" loading="lazy" draggable="false">`).join("")}</span>`;

  // ---------- rail ----------
  const many = L => L.reduce((n, x) => n + +(/\((\d+) icons\)$/.exec(x.n) || [0, 1])[1], 0);   // a planned series counts all its icons
  const NAV = [["icons", "All icons"], ["sets", "Ready-made sets"], ["colors", "Colors"], ["tags", "Tags"], ["planned", "Planned"]].filter(n => !ONLINE || n[0] !== "planned");
  function rail() {
    const on = (v, id = "") => route.view === v && route.id === id ? ' aria-current="page"' : "";
    $("#rail").innerHTML = `<a class="mark" href="#/" aria-label="Icon Pack, all icons">${letters("ICON", 27, "#ffdc00")}${letters("PACK", 27)}</a>
      <nav>${NAV.map(([v, t]) => `<a href="#/${v === "icons" ? "" : v}"${on(v)}>${t}<small>${v === "icons" ? I.length.toLocaleString("en") : v === "sets" ? P.sets.length : v === "planned" ? many(P.planned.flatMap(g => g.items)).toLocaleString("en") : ""}</small></a>`).join("")}</nav>
      <h3>My collections</h3><nav id="mine">${cols.map(c => `<a href="#/c/${c.id}" data-drop="${c.id}"${on("c", c.id)}>${esc(c.name)}<small>${c.icons.length}</small></a>`).join("")}<button class="plain new" data-new>New collection</button></nav>
      ${P.packs.map(p => `<h3>${p.title}</h3><nav>${P.cats.filter(c => c.pack === p.id).map(c => `<a href="#/cat/${c.id}"${on("cat", c.id)}>${esc(short(c))}<small>${c.n}</small></a>`).join("")}</nav>`).join("")}${ONLINE ? `<p class="foot">Visits, searches and downloads are counted anonymously, without cookies. <a href="LICENSE.txt">License</a></p>` : ""}`;
  }
  const short = c => c.id === "food" ? "Everyday food" : c.title.replace(/^(Food|Arms|Weapons|Item Tiers|Item tiers):? /i, "").replace(/^\w/, x => x.toUpperCase());

  // ---------- toolbar ----------
  function tools() {
    $("#tools").innerHTML = `<div class="seg" role="group" aria-label="Icon style">${[["outline", "Outline"], ["plain", "No outline"]].map(([v, t]) => `<button data-style="${v}" aria-pressed="${ui.style === v}">${t}</button>`).join("")}</div>
      <label class="size" title="Icon size"><span class="sr">Icon size</span><input type="range" id="size" min="48" max="192" step="8" value="${ui.size}"></label>
      <div class="backs" role="group" aria-label="Background">${BACKS.map(([c, n]) => `<button data-back="${c}" class="${c === "checker" ? "checker" : ""}" style="${c === "checker" ? "" : `--c:${c}`}" title="${n} background" aria-label="${n} background" aria-pressed="${ui.back === c}"></button>`).join("")}<label title="Your game's background color" class="own${BACKS.some(b => b[0] === ui.back) ? "" : " on"}"><span class="sr">Your own background color</span><input type="color" id="own" value="${/^#/.test(ui.back) ? ui.back : "#dde5ec"}"></label></div>
      <button class="pick" data-pick aria-pressed="${picking}">Select</button>`;
  }
  function look() {
    const s = $("#stage"), c = ui.back === "checker" ? "#eef1f4" : ui.back, [r, g, b] = [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16)), dark = .299 * r + .587 * g + .114 * b < 140;
    s.style.setProperty("--back", c); s.classList.toggle("checker", ui.back === "checker"); s.classList.toggle("dark", dark); s.classList.toggle("names", ui.names); document.body.classList.toggle("picking", picking || sel.size > 0);
  }

  // ---------- pages ----------
  function allow() {
    const a = []; if (route.view === "cat") a.push(r => r.k.startsWith(route.id + "/"));
    if (fams.size) a.push(r => [...fams].every(f => r.c.some(c => c[0] === f && c[1] >= .14)));
    return a.length ? r => a.every(f => f(r)) : null;
  }
  const base = () => I.map((_, i) => i).filter(i => { const f = allow(); return !f || f(I[i]); });
  const setCard = s => `<a class="set" href="#/set/${s.id}">${cluster(s.icons.map(k => ID.get(k)))}<b>${esc(s.title)}</b><small>${esc(s.line)}</small></a>`;

  function page() {
    shown = []; const m = $("#main"), v = ONLINE && route.view === "planned" ? "" : route.view; let h = ""; $("#refine").innerHTML = "";
    if (q.trim() && v !== "planned") h = results();
    else if (v === "icons") {
      const L = base();
      if (ONLINE && !fams.size) h += intro();
      if (!fams.size) h += `${title("Ready-made sets", `<a href="#/sets">See all ${P.sets.length} sets</a>`)}<div class="shelf">${P.sets.filter((_, i) => [0, 2, 3, 5, 10, 11, 12, 15, 25, 33, 34, 39, 40, 45].includes(i)).map(setCard).join("")}</div>`;
      for (const c of P.cats) { const l = fold(L.filter(i => cat(i) === c.id)); if (l.length) h += `<section>${title(c.title.replace(/&amp;/g, "&"), `<a href="#/cat/${c.id}">${plural(l.length, "icon")}</a>`)}${grid(l)}</section>`; }
      refine(L);
    } else if (v === "cat") { const c = CAT[route.id], L = base(); h = c ? title(c.title, `<span>${plural(L.length, "icon")}</span>${allButton()}`, 30) + grid(fold(L)) : missing("This category does not exist."); refine(L); }
    else if (v === "sets") h = title("Ready-made sets", "<span>Picked by theme, ready to download or to copy into your own collection</span>", 30) + [...new Set(P.sets.map(s => s.group))].map(g => `<section><h3 class="sub">${g}</h3><div class="shelf wrap">${P.sets.filter(s => s.group === g).map(setCard).join("")}</div></section>`).join("");
    else if (v === "set") {
      const s = P.sets.find(s => s.id === route.id); if (!s) h = missing("This set does not exist.");
      else { const L = s.icons.map(k => ID.get(k)); h = title(s.title, `<span>${esc(s.line)}. ${plural(L.length, "icon")}</span><button data-zip>Download ZIP</button><button data-copyset="${s.id}">Copy to my collections</button>`, 30) + grid(L); }
    } else if (v === "c") h = collection(); else if (v === "colors") h = colors(); else if (v === "color") h = color(); else if (v === "tags") h = tags(); else if (v === "tag") h = tag(); else if (v === "planned") h = planned();
    m.innerHTML = h || missing("Nothing here."); watch(); look();
  }
  /** only online: what this is, and everything in one file */
  const intro = () => `<div class="intro"><div><h1>${plural(I.length, "game icon")}, free to download</h1><p>SVG or PNG up to 1024 px, each with and without the thick outline. Pick single icons, a whole category or a ready-made set.</p><p>Free to use in your games, also commercial ones. Please don't resell the icons. <a href="LICENSE.txt">License</a></p></div><p class="all"><a class="main" href="${ONLINE.all}">Download everything <small>${ONLINE.allSize}</small></a><a href="${ONLINE.svg}">Only the SVGs, ${ONLINE.svgSize}</a></p></div>`;
  /** what was searched and what found nothing or only something similar */
  function noteSearch(R, G2) {
    if (!window.trackSearch) return; const out = [], free = allow(), found = l => S.run(l).groups.some(g => g.hits.length);
    for (const g of R.info.partial === "each" ? [{ label: q, list: [1] }] : G2.slice(0, 12)) { const l = G2.length > 1 && R.info.partial !== "each" ? g.label : q; out.push(["search", l]); if (!g.list.length) { if (!free || !found(l)) out.push(["miss", l]); } else if (R.info.typo || R.info.partial) out.push(["weak", l]); }
    window.trackSearch(q.trim().toLowerCase(), out.length ? out : [["search", q], ["miss", q]]);
  }
  const allButton = () => `<button data-zip>Download ZIP</button>`;
  const missing = t => `<div class="empty"><p>${t}</p><a href="#/">Show all icons</a></div>`;

  function results() {
    const inCat = route.view === "cat", R = S.run(q, allow()), G2 = R.groups.map(g => ({ ...g, list: fold(g.hits) })), all = [...new Set(G2.flatMap(g => g.list))]; let h = ""; noteSearch(R, G2);
    const W = S.split(q), pl = P.planned.flatMap(g => g.items).map(x => x.n).filter(x => { const t = S.split(x).map(S.stem); return W.length && W.every(w => t.some(y => y === S.stem(w))); }).slice(0, 14);
    const soon = pl.length ? `<p class="note plan">Planned, not drawn yet: ${pl.map(esc).join(", ")}. <a href="#/planned" data-keep>Open the list</a></p>` : "", first = R.info.typo || R.info.partial || !all.length;   // nothing fits well: say first that it is on its way
    if (first) h += soon;
    if (R.info.typo) h += `<p class="note">No exact match, showing results for “${esc(R.info.typo)}”.</p>`;
    if (R.info.split) h += `<p class="note">Searched for “${R.info.split.map(esc).join("” and “")}”.</p>`;
    if (R.info.partial) h += `<p class="note">${R.info.partial === "each" ? "No icon has all these words, so here is each word on its own." : `No icon has all these words. These have ${R.info.partial}.`}</p>`;
    if (inCat) { const n = S.run(q).groups.reduce((n, g) => n + fold(g.hits).length, 0) - all.length; if (n > 0) h += `<p class="note">Only ${esc(short(CAT[route.id]))}. <a href="#/" data-keep>${plural(n, "more match").replace("matchs", "matches")} in all icons</a></p>`; }
    if (!all.length) {
      const words = q.split(/[\s,;]+/).filter(w => w.length > 1 && w[0] !== "-");
      h += `<div class="empty"><p>No icon matches “${esc(q.trim())}”.</p>${words.length > 1 ? `<p>Try one word: ${words.slice(0, 6).map(w => `<button class="chip" data-q="${esc(w)}">${esc(w)}</button>`).join(" ")}</p>` : "<p>Try a broader word, for example what the thing is made of or used for.</p>"}</div>`;
    } else if (G2.length > 1) for (const g of G2) h += `<section>${title(g.label, `<span>${g.list.length ? plural(g.list.length, "icon") : "No match"}</span>`)}${g.list.length ? grid(g.list) : ""}</section>`;
    else h += `<div class="head"><p class="count">${plural(all.length, "icon")}</p>${allButton()}</div>` + grid(all);
    if (!first) h += soon;
    refine(all); return h;
  }
  /** colour dots and the words that split the current icons best */
  function refine(L) {
    const n = L.length, c = new Map(), used = new Set(S.split(q).map(S.stem)); let chips = "";
    if (q.trim() || route.view === "cat") {
      for (const i of L) for (const w of new Set([...I[i].t, ...I[i].e])) c.set(w, (c.get(w) || 0) + 1);
      chips = [...c].filter(([w, k]) => k > 1 && k < n * .72 && k >= n * .05 && !S.split(w).some(x => used.has(S.stem(x)))).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([w, k]) => `<button class="chip" data-add="${esc(w)}">${esc(w)} <small>${k}</small></button>`).join("");
    }
    $("#refine").innerHTML = `<div class="dots" role="group" aria-label="Only icons with this color">${P.fam.map((f, i) => `<button data-fam="${i}" style="--c:${HEX[f]}" aria-pressed="${fams.has(i)}" title="${f}" aria-label="${f}"></button>`).join("")}${fams.size ? '<button class="plain" data-nofam>Any color</button>' : ""}</div>${chips && n > 11 ? `<div class="chips" aria-label="Narrow down">${chips}</div>` : ""}`;
  }

  function colors() {
    return title("Colors", "<span>Measured from the drawings, without the black outline</span>", 30) + `<form id="match" class="match"><label for="hex">Match the color of your game</label><input type="color" id="hexpick" value="#38b6ff" aria-label="Pick a color"><input id="hex" value="#38b6ff" size="8" maxlength="7" spellcheck="false"><button>Find icons</button></form><div class="fams">${P.fam.map((f, k) => {
      const L = I.map((r, i) => [i, (r.c.find(c => c[0] === k) || [0, 0])[1]]).filter(x => x[1] >= .14 && !I[x[0]].k.startsWith("gamepass-b")).sort((a, b) => b[1] - a[1]), step = Math.max(1, Math.floor(Math.min(L.length, 90) / 7));
      return `<a class="fam" href="#/color/${f}" style="--c:${HEX[f]};--t:${["yellow", "white", "green", "teal", "blue", "orange", "pink", "grey"].includes(f) ? "#1a1a1a" : "#fff"}"><b>${f[0].toUpperCase() + f.slice(1)}</b><small>${plural(L.length, "icon")}</small><span>${Array.from({ length: 7 }, (_, n) => L[n * step]).filter(Boolean).map(x => img(x[0], 52)).join("")}</span></a>`;
    }).join("")}</div>`;
  }
  function color() {
    const f = P.fam.indexOf(route.id), hex = /^[0-9a-f]{6}$/i.test(route.id) ? "#" + route.id : "", g = hex ? S.hexScore(hex) : f >= 0 ? S.colorScore(f) : null; if (!g) return missing("This color does not exist.");
    const L = fold(I.map((_, i) => [i, g(i)]).filter(x => x[1] > (hex ? .35 : 0)).sort((a, b) => b[1] - a[1]).map(x => x[0]));
    return title(hex ? "Close to " + hex.slice(1) : route.id, `<i class="blob" style="--c:${hex || HEX[route.id]}"></i><span>${plural(L.length, "icon")}, strongest first</span>${allButton()}<a href="#/colors">All colors</a>`, 30) + (L.length ? grid(L) : missing(`No icon comes close to ${hex}.`));
  }
  const NICE = { hud: "HUD", scifi: "Sci-fi", fastfood: "Fast food", "music-game": "Rhythm games" }, nice = t => NICE[t] || t[0].toUpperCase() + t.slice(1);
  function tags() {
    const T = new Map(), W = new Map(); I.forEach((r, i) => { r.t.forEach(t => T.set(t, [...(T.get(t) || []), i])); if (!r.k.startsWith("gamepass-b")) new Set(r.e).forEach(w => W.set(w, (W.get(w) || 0) + 1)); });
    const A = [...W].filter(x => x[1] > 2 && !T.has(x[0])).sort((a, b) => a[0].localeCompare(b[0])), by = {}; for (const x of A) { const l = /[a-z]/.test(x[0][0]) ? x[0][0].toUpperCase() : "#"; (by[l] = by[l] || []).push(x); }
    return title("Tags", `<span>${T.size} themes and ${A.length} words</span>`, 30) + `<section><h3 class="sub">Themes</h3><div class="themes">${[...T].sort((a, b) => a[0].localeCompare(b[0])).map(([t, L]) => { const b = L.filter(i => !I[i].k.startsWith("gamepass")); return `<a href="#/tag/${t}">${img((b.length ? b : L)[Math.floor((b.length || L.length) / 3)], 40)}<b>${nice(t)}</b><small>${L.length}</small></a>`; }).join("")}</div></section>
      <section><h3 class="sub">Words</h3><div class="words">${Object.entries(by).map(([l, L]) => `<div><b>${l}</b>${L.map(([w, n]) => `<a href="#/tag/${encodeURIComponent(w)}">${esc(w)} <small>${n}</small></a>`).join("")}</div>`).join("")}</div></section>`;
  }
  function tag() {
    const t = route.id, L = fold(I.map((_, i) => i).filter(i => I[i].t.includes(t) || I[i].e.includes(t))); return L.length ? title(nice(t), `<span>${plural(L.length, "icon")}</span>${allButton()}<a href="#/tags">All tags</a>`, 30) + grid(L) : missing(`No icon has the tag “${esc(t)}”.`);
  }
  /** one planned icon: name, what it will show, who needs it, links to where it was asked for */
  const PLACE = { "github.com": "GitHub", "devforum.roblox.com": "DevForum" };
  function place(u) { try { const h = new URL(u); return h.protocol === "https:" ? PLACE[h.hostname] || h.hostname.replace(/^www\./, "") : ""; } catch { return ""; } }
  function idea(x) {
    const links = (x.u || []).filter(place).map(u => ` <a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(place(u))}</a>`).join("");
    return `<li><b>${esc(x.n)}</b>${x.d ? `<span>${esc(x.d)}</span>` : ""}${x.w || links ? `<small>${esc(x.w || "")}${links}</small>` : ""}</li>`;
  }
  function planned() {
    const W = S.split(q).map(S.stem), ok = x => !W.length || W.every(w => S.split(x).some(y => S.stem(y).startsWith(w))), A = P.planned.map(g => ({ ...g, hits: ok(g.title) ? g.items : g.items.filter(x => ok(x.n + " " + (x.d || ""))) })).filter(g => g.hits.length), n = A.reduce((n, g) => n + many(g.hits), 0);
    return title("Planned", `<span>${W.length ? `${plural(n, "planned icon")} for “${esc(q.trim())}”` : n ? `${n.toLocaleString("en")} icons that developers asked for or that real games need, most useful themes first` : "No open ideas"}</span>${n ? "<button data-copyplan>Copy list</button>" : ""}`, 30) + (n ? A.map(g => `<section class="ideas"><h3>${esc(g.title)} <small>${many(g.hits)}</small></h3><p>${esc(g.why)}</p><ul${g.hits.some(x => x.d) ? ` class="told"` : ""}>${g.hits.map(idea).join("")}</ul></section>`).join("") : W.length ? `<div class="empty"><p>“${esc(q.trim())}” is not on the list yet.</p></div>` : `<div class="empty"><p>Everything on the list has been drawn.</p><p>To plan more icons, add their names to <b>web/PLANNED.md</b>.</p></div>`);
  }

  // ---------- collections ----------
  let stamp = 0;
  async function store() { keep("iconpack.collections", cols); rail(); if (!api.on) return; const s = ++stamp; try { const r = await fetch("/api/collections", { method: "PUT", headers: { "Content-Type": "application/json", "X-Icon-Pack": "1" }, body: JSON.stringify(cols) }); if (!r.ok) throw 0; } catch { if (s === stamp) toast("Could not save to disk. The collection is only kept in this browser."); } }
  const mk = (name, icons = []) => { const c = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: name.trim() || "Untitled", icons: [...new Set(icons)] }; cols.push(c); store(); return c; };
  function put(c, keys) { const n = keys.filter(k => !c.icons.includes(k)); c.icons.push(...n); store(); toast(n.length ? `Added ${plural(n.length, "icon")} to ${c.name}` : `Already in ${c.name}`, n.length ? () => { c.icons = c.icons.filter(k => !n.includes(k)); store(); page(); } : null); if (route.view === "c" && route.id === c.id) page(); }
  function collection() {
    const c = cols.find(c => c.id === route.id); if (!c) return missing("This collection does not exist any more.");
    const L = c.icons.map(k => ID.get(k)).filter(i => i !== undefined);
    return `<div class="head"><input id="cname" value="${esc(c.name)}" aria-label="Name of the collection" maxlength="60"><span>${plural(L.length, "icon")}</span>${L.length ? allButton() : ""}<button data-export>Save as file</button><button data-delete>Delete</button></div>` + (L.length ? grid(L) : `<div class="empty"><p>This collection is empty.</p><p>Open an icon and choose “Add to collection”, or drag icons onto the name on the left.</p><a href="#/">Browse icons</a></div>`);
  }
  function pop(at, html) { const p = $("#pop"), r = at.getBoundingClientRect(); p.innerHTML = html; p.hidden = false; const w = p.offsetWidth, h = p.offsetHeight; p.style.left = Math.max(8, Math.min(r.left, innerWidth - w - 8)) + "px"; p.style.top = (r.bottom + h + 8 > innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6) + "px"; const f = $("input,button", p); f && f.focus(); }
  const unpop = () => { $("#pop").hidden = true; };
  function collectMenu(at, L) {
    const K = L.map(i => I[i].k);
    pop(at, `<b>Add ${L.length > 1 ? plural(L.length, "icon") : esc(I[L[0]].n)} to</b>${cols.map(c => { const all = K.every(k => c.icons.includes(k)); return `<button data-into="${c.id}" aria-pressed="${all}">${esc(c.name)}<small>${all ? "Added" : c.icons.length}</small></button>`; }).join("")}<form data-make><input placeholder="New collection" aria-label="Name of the new collection" maxlength="60"><button>Create</button></form>`);
    $("#pop").onclick = e => { const b = e.target.closest("[data-into]"); if (!b) return; const c = cols.find(c => c.id === b.dataset.into); if (K.length === 1 && c.icons.includes(K[0])) { c.icons = c.icons.filter(k => k !== K[0]); store(); toast(`Removed from ${c.name}`, () => { c.icons.push(K[0]); store(); page(); }); if (route.view === "c") page(); } else put(c, K); unpop(); };
    $("#pop form").onsubmit = e => { e.preventDefault(); const n = $("#pop input").value; const c = mk(n || "New collection", K); toast(`Created ${c.name} with ${plural(K.length, "icon")}`); unpop(); };
  }

  // ---------- details ----------
  function inspect(i, focus) {
    if (i >= 0 && i !== open) { window.trackSearchEnd && window.trackSearchEnd(); track("open", I[i].k); } open = i; const p = $("#inspector"); $$(".tile.open").forEach(t => t.classList.remove("open")); if (i < 0) { p.hidden = true; document.body.classList.remove("detail"); return; }
    const r = I[i], c = CAT[cat(i)], V = r.g ? G.get(r.g) : null, f = `${cat(i)}/${ui.style}/${ui.dl === "svg" ? "svg" : ui.dl}/${slug(i)}.${ui.dl === "svg" ? "svg" : "png"}`;
    p.innerHTML = `<button class="plain close" data-close aria-label="Close details">Close</button>
      <div class="big${ui.back === "checker" ? " checker" : ""}" style="background-color:${ui.back === "checker" ? "#eef1f4" : ui.back}"><img src="${src(i, "svg")}" width="224" height="224" alt="${esc(r.n)}">${[64, 32].map(s => `<img class="s" src="${src(i, s === 64 ? 128 : 64)}" width="${s}" height="${s}" alt="">`).join("")}</div>
      <h2>${esc(r.n)}</h2><p class="from"><a href="#/cat/${c.id}">${esc(c.title)}</a></p>
      ${V ? `<div class="variants" role="group" aria-label="Color variants">${V.map(j => `<button data-open="${j}" aria-pressed="${j === i}" title="${esc(I[j].n)}" aria-label="${esc(I[j].n)}">${img(j, 34)}</button>`).join("")}</div>` : ""}
      <div class="dl"><div class="seg" role="group" aria-label="File size">${["svg", 32, 64, 128, 256, 512, 1024].map(s => `<button data-dl="${s}" aria-pressed="${String(ui.dl) === String(s)}">${s === "svg" ? "SVG" : s}</button>`).join("")}</div>
        <a class="main" href="${ONLINE ? src(i, "svg") : BASE + f}"${ONLINE && ui.dl !== "svg" ? " data-save" : ""} download="${cat(i)}-${slug(i)}${ui.dl === "svg" ? ".svg" : "-" + ui.dl + ".png"}">Download ${ui.dl === "svg" ? "SVG" : ui.dl + " px PNG"}</a>
        <button data-collect>Add to collection</button><button data-copyimg>Copy image</button><button data-copysvg>Copy SVG code</button>${api.root ? `<button data-copypath="${esc(api.root + "/" + f)}">Copy path</button>` : ""}${api.reveal ? `<button data-reveal="${esc(f)}">Show in folder</button>` : ""}</div>
      ${r.h.length ? `<h3>Colors</h3><div class="hexes">${r.h.map(h => `<button data-hex="#${h}" style="--c:#${h}" title="Copy #${h}"><i></i>#${h}</button>`).join("")}</div>` : ""}
      ${r.t.length || r.e.length ? `<h3>Tags</h3><div class="chips">${r.t.map(t => `<a class="chip" href="#/tag/${t}">${nice(t)}</a>`).join("")}${r.e.filter(e => !r.t.includes(e)).map(t => `<a class="chip soft" href="#/tag/${encodeURIComponent(t)}">${esc(t)}</a>`).join("")}</div>` : ""}
      <h3>Goes well with</h3><div class="near">${S.similar(i, 12).map(j => `<button data-open="${j}" title="${esc(I[j].n)}" aria-label="${esc(I[j].n)}">${img(j, 58)}</button>`).join("")}</div>`;
    p.hidden = false; p.scrollTop = 0; document.body.classList.add("detail"); $$(`.tile[data-i="${i}"]`).forEach(t => t.classList.add("open")); if (focus) $("[data-close]", p).focus();
  }

  // ---------- selection ----------
  function picked() {
    const b = $("#picked"), n = sel.size; b.hidden = !n; look(); if (!n) return;
    b.innerHTML = `<b>${plural(n, "icon")} selected</b><button class="main" data-collectsel>Add to collection</button><label>ZIP with <select id="zipsize">${["svg", 64, 128, 256, 512, 1024].map(s => `<option value="${s}"${String(ui.zip) === String(s) ? " selected" : ""}>${s === "svg" ? "SVG files" : s + " px PNG"}</option>`).join("")}</select></label><button data-zipsel>Download ZIP</button>${route.view === "c" ? "<button data-removesel>Remove from collection</button>" : ""}<button class="plain" data-clear>Clear</button>`;
  }
  function toggle(i, on = !sel.has(i)) { on ? sel.add(i) : sel.delete(i); $$(`.tile[data-i="${i}"]`).forEach(t => t.classList.toggle("on", on)); }

  // ---------- files ----------
  const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = b => { let c = ~0; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
  function zip(files) { // stored, not compressed: PNGs are compressed already
    const enc = new TextEncoder(), out = [], dir = []; let at = 0;
    for (const f of files) {
      const n = enc.encode(f.name), h = new DataView(new ArrayBuffer(30)), c = crc(f.data), z = f.data.length, d = new DataView(new ArrayBuffer(46));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x800, true); h.setUint16(12, 0x21, true); h.setUint32(14, c, true); h.setUint32(18, z, true); h.setUint32(22, z, true); h.setUint16(26, n.length, true);
      d.setUint32(0, 0x02014b50, true); d.setUint16(4, 20, true); d.setUint16(6, 20, true); d.setUint16(8, 0x800, true); d.setUint16(14, 0x21, true); d.setUint32(16, c, true); d.setUint32(20, z, true); d.setUint32(24, z, true); d.setUint16(28, n.length, true); d.setUint32(42, at, true);
      out.push(h.buffer, n, f.data); dir.push(d.buffer, n); at += 30 + n.length + z;
    }
    const size = dir.reduce((s, x) => s + x.byteLength, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, at, true);
    return new Blob([...out, ...dir, e.buffer], { type: "application/zip" });
  }
  const give = (blob, name) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
  async function download(L, name, what) {
    if (!web) return toast("ZIP files need the local server: python3 web/serve.py");
    const px = ui.zip === "svg" ? "svg" : +ui.zip, files = []; let k = 0, done = 0, bad = 0;
    const work = async () => { while (k < L.length) { const i = L[k++]; try { files.push({ name: `${cat(i)}/${slug(i)}.${px === "svg" ? "svg" : "png"}`, data: new Uint8Array(await (await file(i, px)).arrayBuffer()) }); } catch { bad++; } if (++done % 20 === 0) toast(`Packing ${done} of ${L.length}`); } };
    toast(`Packing ${plural(L.length, "icon")}`); await Promise.all(Array.from({ length: 8 }, work)); files.sort((a, b) => a.name.localeCompare(b.name));
    if (!files.length) return toast(ONLINE ? "The files could not be loaded. Check your connection and try again." : "The files could not be read. Is the server still running?");
    track("zip", what); track("zipicons", String(px), files.length); give(zip(files), `${name}-${px === "svg" ? "svg" : px + "px"}.zip`); toast(bad ? `Downloaded, but ${plural(bad, "file")} could not be read` : `Downloaded ${plural(files.length, "icon")} as ZIP`);
  }
  const pageName = () => S.split(q.trim() || (route.view === "c" ? (cols.find(c => c.id === route.id) || { name: "collection" }).name : route.id || "icons")).join("-") || "icons";
  /** all variants of folded tiles belong into the ZIP */
  const unfold = L => [...new Set(L.flatMap(i => I[i].g && (route.view === "cat" || route.view === "tag") ? G.get(I[i].g) : [i]))];
  async function copy(t, what) { try { await navigator.clipboard.writeText(t); toast(`Copied ${what}`); } catch { toast("The browser did not allow copying."); } }
  let tt = 0; function toast(t, undo) { const e = $("#toast"); e.innerHTML = `<span>${esc(t)}</span>${undo ? "<button>Undo</button>" : ""}`; e.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => e.classList.remove("on"), undo ? 6000 : 2600); if (undo) $("button", e).onclick = () => { undo(); e.classList.remove("on"); }; }

  // ---------- events ----------
  function go() {
    const [v = "", ...x] = decodeURIComponent(location.hash.replace(/^#\/?/, "")).split("/"); const old = route.view + route.id; route = { view: v || "icons", id: x.join("/") };
    if (old !== route.view + route.id) { if (!holdQ) { q = ""; $("#q").value = ""; } fams.clear(); sel.clear(); last = -1; scrollTo(0, 0); if (open >= 0 && innerWidth <= 1120) inspect(-1); } holdQ = false;
    $("#q").placeholder = route.view === "planned" ? "Search the planned icons" : route.view === "cat" && CAT[route.id] ? `Search in ${short(CAT[route.id])}` : innerWidth < 700 ? "Search icons" : `Search ${I.length.toLocaleString("en")} icons, try “red sword” or “apple, bread, milk”`;
    track("page", { icons: "home", sets: "sets", colors: "colors", tags: "tags", c: "collection" }[route.view] || (["cat", "set", "tag", "color"].includes(route.view) ? `${route.view}:${route.id}` : "other"));
    document.body.classList.remove("rail"); rail(); page(); picked();
  }
  let holdQ = false, qt = 0;
  $("#q").addEventListener("input", e => { clearTimeout(qt); qt = setTimeout(() => { q = e.target.value; if (["sets", "set", "colors", "color", "tags", "tag", "c"].includes(route.view) && q.trim()) { holdQ = true; location.hash = "#/"; } else { page(); scrollTo(0, 0); } }, 90); });
  $("#find").addEventListener("submit", e => { e.preventDefault(); const t = $(".tile"); t && t.focus(); });
  document.addEventListener("input", e => {
    const t = e.target;
    if (t.id === "size") { ui.size = +t.value; ui.names = ui.size >= 72; saveUi(); clearTimeout(qt); qt = setTimeout(page, 60); }
    else if (t.id === "own") { ui.back = t.value; saveUi(); look(); if (open >= 0) $(".big").style.backgroundColor = t.value; }
    else if (t.id === "hexpick") $("#hex").value = t.value; else if (t.id === "hex" && /^#[0-9a-f]{6}$/i.test(t.value)) $("#hexpick").value = t.value;
    else if (t.id === "zipsize") { ui.zip = t.value; saveUi(); }
    else if (t.id === "cname") { const c = cols.find(c => c.id === route.id); c.name = t.value.trim() || "Untitled"; clearTimeout(qt); qt = setTimeout(store, 300); }
  });
  document.addEventListener("submit", e => { if (e.target.id === "match") { e.preventDefault(); const h = $("#hex").value.trim().replace(/^#?/, "#"); if (/^#[0-9a-f]{6}$/i.test(h)) location.hash = "#/color/" + h.slice(1).toLowerCase(); else toast("Enter a color like #38b6ff"); } });
  document.addEventListener("click", async e => {
    const t = e.target, b = t.closest("button,a,.tile"); if (!t.closest("#pop") && !$("#pop").hidden) unpop(); if (!b) { if (t.closest("#stage") && document.body.classList.contains("rail")) document.body.classList.remove("rail"); return; } const d = b.dataset;
    if (b.matches(".dl .main")) { track("dl", I[open].k); track("size", `${ui.dl}-${ui.style}`); } else if (d.copyimg !== undefined || d.copysvg !== undefined) track("copy", I[open].k);
    if (b.classList.contains("tile")) {
      const i = +d.i;
      if (e.shiftKey && last >= 0) { const a = shown.indexOf(last), z = shown.indexOf(i); for (let k = Math.min(a, z); k <= Math.max(a, z); k++) toggle(shown[k], true); getSelection().removeAllRanges(); picked(); }
      else if (t.closest(".tick") || e.ctrlKey || e.metaKey || picking) { toggle(i); last = i; picked(); } else { last = i; inspect(open === i ? -1 : i); }
    }
    else if (b.closest(".intro .all")) track("full", b.classList.contains("main") ? "all" : "svg");
    else if (b.id === "menu") document.body.classList.toggle("rail");
    else if (d.keep !== undefined) { holdQ = true; if (location.hash === b.getAttribute("href")) go(); }
    else if (d.style && b.closest("#tools")) { ui.style = d.style; saveUi(); tools(); page(); if (open >= 0) inspect(open); }
    else if (d.back) { ui.back = d.back; saveUi(); tools(); look(); if (open >= 0) inspect(open); }
    else if (d.pick !== undefined) { picking = !picking; if (!picking) { sel.clear(); $$(".tile.on").forEach(x => x.classList.remove("on")); } tools(); picked(); }
    else if (d.fam) { const f = +d.fam; fams.has(f) ? fams.delete(f) : fams.add(f); page(); scrollTo(0, 0); } else if (d.nofam !== undefined) { fams.clear(); page(); }
    else if (d.add) { q = (q.trim() + " " + (/\s/.test(d.add) ? `"${d.add}"` : d.add)).trim(); $("#q").value = q; page(); scrollTo(0, 0); } else if (d.q) { q = d.q; $("#q").value = q; page(); }
    else if (d.close !== undefined) { const i = open; inspect(-1); const x = $(`.tile[data-i="${i}"]`); x && x.focus({ preventScroll: true }); }
    else if (d.open) inspect(+d.open); else if (d.dl) { ui.dl = d.dl; saveUi(); const y = $("#inspector").scrollTop; inspect(open); $("#inspector").scrollTop = y; }
    else if (d.collect !== undefined) { e.stopPropagation(); collectMenu(b, [open]); } else if (d.collectsel !== undefined) { e.stopPropagation(); collectMenu(b, [...sel]); }
    else if (d.zipsel !== undefined) download([...sel], "selection", "selection"); else if (d.zip !== undefined) download(unfold(shown), pageName(), q.trim() ? "search" : route.view === "c" ? "collection" : `${route.view}:${route.id}`);
    else if (d.clear !== undefined) { sel.clear(); picking = false; $$(".tile.on").forEach(x => x.classList.remove("on")); tools(); picked(); }
    else if (d.removesel !== undefined) { const c = cols.find(c => c.id === route.id), K = [...sel].map(i => I[i].k), old = c.icons; c.icons = c.icons.filter(k => !K.includes(k)); sel.clear(); store(); page(); picked(); toast(`Removed ${plural(K.length, "icon")}`, () => { c.icons = old; store(); page(); }); }
    else if (d.new !== undefined) { const c = mk("New collection"); location.hash = "#/c/" + c.id; setTimeout(() => { const n = $("#cname"); n && n.select(); }, 60); }
    else if (d.copyset) { const s = P.sets.find(s => s.id === d.copyset), c = mk(s.title, s.icons); location.hash = "#/c/" + c.id; toast(`Copied to ${c.name}`); }
    else if (d.delete !== undefined) { const k = cols.findIndex(c => c.id === route.id), [c] = cols.splice(k, 1); store(); location.hash = "#/"; toast(`Deleted ${c.name}`, () => { cols.splice(k, 0, c); store(); location.hash = "#/c/" + c.id; }); }
    else if (d.export !== undefined) { const c = cols.find(c => c.id === route.id); give(new Blob([JSON.stringify({ name: c.name, icons: c.icons }, null, 1)], { type: "application/json" }), S.split(c.name).join("-") + ".json"); }
    else if (d.copyplan !== undefined) copy($$(".ideas").map(s => $("h3", s).firstChild.textContent.trim() + "\n" + $$("li", s).map(x => "- " + $$("b, span", x).map(y => y.textContent).join(": ")).join("\n")).join("\n\n"), "the list");
    else if (d.hex) copy(d.hex, d.hex); else if (d.copypath) copy(d.copypath, "the path");
    else if (d.save !== undefined) { e.preventDefault(); try { give(await file(open, +ui.dl), b.download); } catch { toast("The file could not be loaded. Check your connection and try again."); } }
    else if (d.copysvg !== undefined) { if (!web) return toast("Copying needs the local server: python3 web/serve.py"); try { copy(await (await fetch(src(open, "svg"))).text(), "the SVG code"); } catch { toast("The file could not be read."); } }
    else if (d.copyimg !== undefined) { if (!web || !window.ClipboardItem) return toast("This browser cannot copy images here."); try { await navigator.clipboard.write([new ClipboardItem({ "image/png": file(open, ui.dl === "svg" ? 512 : +ui.dl) })]); toast("Copied the image"); } catch { toast("The browser did not allow copying."); } }
    else if (d.reveal) { try { const r = await fetch("/api/reveal", { method: "POST", headers: { "Content-Type": "application/json", "X-Icon-Pack": "1" }, body: JSON.stringify({ file: d.reveal }) }); if (!r.ok) throw 0; toast("Opened in the file manager"); } catch { toast("The folder could not be opened."); } }
  });
  document.addEventListener("keydown", e => {
    const f = document.activeElement, typing = /^(INPUT|SELECT|TEXTAREA)$/.test(f.tagName) && f.type !== "range";
    if (e.key === "/" && !typing) { e.preventDefault(); $("#q").focus(); $("#q").select(); return; }
    if (e.key === "Escape") { if (!$("#pop").hidden) unpop(); else if (document.body.classList.contains("rail")) document.body.classList.remove("rail"); else if (f.id === "q" && q) { q = ""; f.value = ""; page(); } else if (open >= 0) { const i = open; inspect(-1); const x = $(`.tile[data-i="${i}"]`); x && x.focus({ preventScroll: true }); } else if (sel.size) $("[data-clear]").click(); return; }
    if (!f.classList || !f.classList.contains("tile")) return;
    if (e.key === "Enter") { e.preventDefault(); inspect(+f.dataset.i, true); } else if (e.key === " " || e.key === "x") { e.preventDefault(); toggle(+f.dataset.i); last = +f.dataset.i; picked(); }
    else if (/^Arrow/.test(e.key)) {
      const T = $$(".tile"), k = T.indexOf(f); let n = -1; if (e.key === "ArrowRight") n = k + 1; else if (e.key === "ArrowLeft") n = k - 1;
      else { const r = f.getBoundingClientRect(), dn = e.key === "ArrowDown", c = T.map((t, j) => [j, t.getBoundingClientRect()]).filter(x => dn ? x[1].top > r.top + 8 : x[1].top < r.top - 8), y = c.length ? (dn ? Math.min : Math.max)(...c.map(x => x[1].top)) : 0; n = c.filter(x => Math.abs(x[1].top - y) < 8).sort((a, b) => Math.abs(a[1].left - r.left) - Math.abs(b[1].left - r.left)).map(x => x[0])[0] ?? -1; }
      if (T[n]) { e.preventDefault(); T[n].focus(); if (open >= 0) inspect(+T[n].dataset.i); }
    }
  });
  // drag icons onto a collection
  document.addEventListener("dragstart", e => { const t = e.target.closest && e.target.closest(".tile"); if (!t) return; const i = +t.dataset.i, L = sel.has(i) ? [...sel] : [i]; e.dataTransfer.setData("application/x-icons", JSON.stringify(L)); e.dataTransfer.effectAllowed = "copy"; const m = $("img", t); m && e.dataTransfer.setDragImage(m, 30, 30); document.body.classList.add("dragging"); });
  document.addEventListener("dragend", () => { document.body.classList.remove("dragging"); $$(".over").forEach(x => x.classList.remove("over")); });
  document.addEventListener("dragover", e => { const t = e.target.closest && e.target.closest("[data-drop],[data-new]"); $$(".over").forEach(x => x !== t && x.classList.remove("over")); if (t) { e.preventDefault(); t.classList.add("over"); } });
  document.addEventListener("drop", e => { const t = e.target.closest && e.target.closest("[data-drop],[data-new]"), s = e.dataTransfer.getData("application/x-icons"); if (!t || !s) return; e.preventDefault(); const K = JSON.parse(s).map(i => I[i].k); if (t.dataset.drop) put(cols.find(c => c.id === t.dataset.drop), K); else { const c = mk("New collection", K); toast(`Created ${c.name} with ${plural(K.length, "icon")}`); } });
  addEventListener("hashchange", go); let rz = 0; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(() => $$(".grid[data-l]:empty").length && page(), 200); });

  (async () => {
    cols = load("iconpack.collections") || [];
    if (web && !ONLINE) try { const [a, b] = await Promise.all([fetch("/api/info"), fetch("/api/collections")]); if (a.ok && b.ok) { Object.assign(api, await a.json(), { on: true }); const d = await b.json(); if (d.length || !cols.length) cols = d; else store(); } } catch { /* opened without the server */ }
    tools(); go();
  })();
})();
