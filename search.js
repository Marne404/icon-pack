// Search over all icons. Works in English and German, forgives typos, understands colours and several terms at once.
//   red sword            every word must fit (a colour word fits the name OR the colour of the drawing)
//   apple, bread, milk   several searches in one go, one group per term
//   sword -fire          without
//   tag:magic in:food color:blue "ice cream" #ff9500
(function () {
  const P = window.PACK, I = P.icons;
  const strip = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss").replace(/[’']/g, "");
  const stem = w => { if (w.length < 4) return w; let s = w.replace(/ies$/, "y"); if (w.length > 6) s = s.replace(/(ing|ed)$/, ""); if (!/ss$/.test(s)) s = s.replace(/(ern|en|er|es|em|e|n|s)$/, ""); return s.length >= 3 ? s : w; };
  const split = s => strip(s).split(/[^a-z0-9%+]+/).filter(Boolean);
  const COLOR = {
    red: "red rot rote roter rotes roten crimson scarlet", orange: "orange oranges", yellow: "yellow gelb gelbe gelber gelbes gold golden goldene goldener goldenes",
    green: "green gruen grun grune gruner grunes lime", teal: "teal turquoise turkis turkise cyan aqua mint", blue: "blue blau blaue blauer blaues navy",
    purple: "purple violet lila violett violette", pink: "pink rosa magenta", brown: "brown braun braune brauner braunes", black: "black schwarz schwarze schwarzer schwarzes dark dunkel",
    grey: "grey gray grau graue grauer graues silver silber silbern silberne", white: "white weiss weisse weisser weisses hell"
  };
  const FAM = {}; for (const [f, w] of Object.entries(COLOR)) for (const x of w.split(" ")) FAM[x] = P.fam.indexOf(f);
  const STOP = new Set("the a an of for with and in on to icon icons und mit fur der die das ein eine auf bild symbol".split(" "));
  const cats = Object.fromEntries(P.cats.map(c => [c.id, c])), packs = Object.fromEntries(P.packs.map(p => [p.id, p.title]));

  const DE = { hud: "anzeige", menu: "menu", settings: "einstellungen", shop: "laden", money: "geld", reward: "belohnung", luck: "gluck", social: "freunde", status: "status", rank: "rang", multiplier: "multiplikator", automation: "automatisch", speed: "tempo", power: "kraft energie", health: "gesundheit leben",
    magic: "magie zauber", fantasy: "fantasy", medieval: "mittelalter ritter", pirate: "piraten", adventure: "abenteuer", treasure: "schatz", mining: "bergbau", fishing: "angeln", farming: "farm bauernhof", garden: "garten", cooking: "kochen", bakery: "backerei backen", breakfast: "fruhstuck", fastfood: "imbiss fast food", asian: "asiatisch", italian: "italienisch", mexican: "mexikanisch", grill: "grillen", sweets: "sussigkeiten suss", drinks: "getranke", fruit: "obst fruchte", vegetable: "gemuse", meat: "fleisch", seafood: "fisch meeresfruchte", ingredient: "zutat", packaging: "verpackung", picnic: "picknick",
    survival: "uberleben", camping: "zelten", combat: "kampf", melee: "nahkampf", ranged: "fernkampf", explosive: "explosion sprengstoff", armor: "rustung", shooter: "schiessen", toy: "spielzeug", scifi: "science fiction zukunft", space: "weltraum weltall", robot: "roboter", city: "stadt", traffic: "verkehr", vehicle: "fahrzeug", emergency: "notfall rettung", construction: "baustelle", home: "haus zuhause", furniture: "mobel", school: "schule", office: "buro", art: "kunst malen", music: "musik", party: "party feier", sport: "sport", fitness: "fitness training", animal: "tier", pet: "haustier", sea: "meer", nature: "natur", weather: "wetter", plant: "pflanze", element: "element", gem: "edelstein", material: "material rohstoff", craft: "basteln handwerk", tool: "werkzeug", container: "behalter", kitchen: "kuche", clothing: "kleidung", body: "korper", emotion: "gefuhl", gesture: "geste", sign: "schild", shape: "form",
    christmas: "weihnachten weihnachts", winter: "winter schnee", halloween: "halloween grusel", easter: "ostern oster", summer: "sommer", beach: "strand", love: "liebe", puzzle: "ratsel", casino: "glucksspiel", racing: "rennen", platformer: "jump and run", tycoon: "tycoon", simulator: "simulator", science: "wissenschaft", tech: "technik", communication: "kommunikation", time: "zeit", celebration: "feier fest", royal: "koniglich" };

  // ---------- vocabulary ----------
  const V = [], VI = new Map();
  const vid = w => { let i = VI.get(w); if (i === undefined) { i = V.length; V.push(w); VI.set(w, i); } return i; };
  const W = I.map(r => {
    const m = new Map(), put = (s, k) => { for (const w of split(s)) { const i = vid(w); if ((m.get(i) || 0) < k) m.set(i, k); } };
    put(r.n, 1); put(r.k.split("/")[1], .97); (r.x || []).forEach((x, i) => put(x, i ? .74 : .95)); (r.e || []).forEach(x => put(x, .78));
    (r.t || []).forEach(x => { put(x, .64); put(DE[x] || "", .64); }); const c = cats[r.k.split("/")[0]]; put(c.title, .5); put(packs[c.pack], .4);
    (r.a || []).forEach(x => put(x, x.includes(" ") ? .62 : .9));   // words people really typed (web/tags/also.json)
    r.f = strip([r.n, ...(r.x || []), ...(r.e || []), ...(r.a || []), ...(r.t || [])].join(" | ")); return [...m];
  });
  const VS = V.map(stem);

  function near(a, b, max) { // edit distance with swaps, stops early
    if (Math.abs(a.length - b.length) > max) return 9;
    let p = null, q = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const n = [i]; let lo = i;
      for (let j = 1; j <= b.length; j++) {
        let v = Math.min(q[j] + 1, n[j - 1] + 1, q[j - 1] + (a[i - 1] !== b[j - 1]));
        if (p && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p[j - 2] + 1);
        n[j] = v; if (v < lo) lo = v;
      }
      if (lo > max) return 9; p = q; q = n;
    }
    return q[b.length];
  }
  const memo = new Map(), known = x => x.length > 2 && (VI.has(x) || VI.has(x.replace(/s$/, "")) || VI.has(x + "e"));   // schatz|truhe yes, gr|apple no
  /** word of the query -> Map(vocabulary index -> 0..1), plus how it was found */
  function look(t) {
    if (memo.has(t)) return memo.get(t);
    const forms = [t], u = t.replace(/([aou])e/g, "$1"); if (u !== t) forms.push(u);
    const m = new Map(), put = (i, k) => { if ((m.get(i) || 0) < k) m.set(i, k); }; let how = "word";
    for (const f of forms) {
      const s = stem(f);
      for (let i = 0; i < V.length; i++) {
        const w = V[i];
        if (w === f) put(i, 1); else if (VS[i] === s && s.length > 2) put(i, .93); else if (w.startsWith(f)) put(i, .5 + .35 * f.length / w.length);
        else if (f.length > 2 && w.endsWith(f)) put(i, f.length > 3 && known(w.slice(0, -f.length)) ? .8 : .45); else if (f.length > 3) { const p = w.indexOf(f); if (p > 0 && known(w.slice(0, p)) && w.length - p - f.length > 1) put(i, .36); }   // blumen|topf|erde yes, e|merge|ncy no
      }
    }
    if (!m.size && t.length > 3) {
      const max = t.length > 6 ? 2 : 1; how = "typo"; let best = 9;
      for (let i = 0; i < V.length; i++) if (V[i].length > 2) { const d = near(t, V[i], max); if (d <= max) { put(i, .5 - d * .1); if (d < best) best = d; } }
      if (best < 9) for (const [i, k] of [...m]) if (k < .5 - best * .1) m.delete(i);
    }
    const r = { m, how }; memo.set(t, r); if (memo.size > 400) memo.delete(memo.keys().next().value); return r;
  }
  /** "feuerschwert" -> ["feuer", "schwert"] if the whole word is unknown */
  function halves(t) {
    if (t.length < 7) return null; let best = null;
    for (let i = 3; i <= t.length - 3; i++) {
      const a = t.slice(0, i), b = t.slice(i), ok = x => VI.has(x) || VS.includes(stem(x)) && x.length > 3;
      if (ok(a) && ok(b)) { const k = Math.min(i, t.length - i); if (!best || k > best[2]) best = [a, b, k]; }
    }
    return best && best.slice(0, 2);
  }
  const rgb = h => { h = h.replace("#", ""); if (h.length === 3) h = [...h].map(x => x + x).join(""); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
  const lab = c => { // OKLab: distances match what the eye sees
    const [r, g, b] = c.map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s];
  };
  let LAB = null;
  function hexScore(hex) {
    LAB = LAB || I.map(r => r.h.map(h => lab(rgb(h)))); const t = lab(rgb(hex));
    return i => { let s = 0; LAB[i].forEach((c, n) => { const d = Math.hypot((c[0] - t[0]) * .8, c[1] - t[1], c[2] - t[2]); s = Math.max(s, (1 - d / .13) * (1 - n * .13)); }); return s; };
  }
  const colorScore = f => i => { const c = I[i].c.find(c => c[0] === f); return c && c[1] >= .14 ? .5 + c[1] * .45 : 0; };

  /** one search word -> function(icon index) -> score, 0 = no match */
  function term(t, info) {
    let m;
    if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(t)) return hexScore(t);
    if ((m = t.match(/^(tag|in|cat|pack|colou?r|farbe):(.+)$/i))) {
      const k = m[1].toLowerCase(), v = strip(m[2]).replace(/"/g, "");
      if (k === "tag") return i => [...I[i].t, ...I[i].e, ...(I[i].x || [])].some(x => strip(x) === v) ? .9 : 0;
      if (k[0] === "c" && k !== "cat" || k === "farbe") return v in FAM ? colorScore(FAM[v]) : /^#/.test(m[2]) ? hexScore(m[2]) : () => 0;
      return i => { const c = cats[I[i].k.split("/")[0]]; return strip(c.title).includes(v) || c.id.includes(v) || strip(packs[c.pack]).includes(v) ? .6 : 0; };
    }
    if (t[0] === '"') { const v = strip(t.replace(/"/g, "")).trim(); return i => strip(I[i].n) === v ? 1.2 : I[i].f.includes(v) ? .85 : 0; }
    const w = split(t); if (w.length > 1) { const f = w.map(x => term(x, info)); return i => { let s = 0; for (const g of f) { const k = g(i); if (!k) return 0; s += k; } return s / f.length; }; }
    const x = w[0]; if (!x) return null;
    const L = look(x), col = x in FAM ? colorScore(FAM[x]) : null;
    if ((L.how === "typo" || !L.m.size) && !col) {
      if (L.m.size) info.typo = V[[...L.m].sort((a, b) => b[1] - a[1])[0][0]]; else info.unknown = (info.unknown || []).concat(x);
    }
    return i => { let s = 0; for (const [v, k] of W[i]) { const q = L.m.get(v); if (q && q * k > s) s = q * k; } if (col) s = Math.max(s, col(i)); return s < .16 ? 0 : s; };
  }
  const chop = q => q.match(/-?(?:[a-z]+:)?"[^"]*"?|\S+/gi) || [];
  /** @returns {groups:[{label, hits:[index]}], info} hits are sorted by relevance */
  function run(q, allow) {
    const info = {}, parts = q.split(/\s*(?:[,;|\n]|\bor\b|\boder\b)\s*/i).filter(s => s.trim()), groups = [];
    for (const label of parts) {
      let T = chop(label), no = [], yes = []; const real = T.filter(t => !STOP.has(strip(t)) || T.length === 1);
      for (let k = 0; k < real.length; k++) { const t = real[k]; if (/^(not|ohne|without)$/i.test(t) && real[k + 1]) no.push(real[++k]); else if (t.length > 1 && t[0] === "-") no.push(t.slice(1)); else yes.push(t); }
      yes = yes.flatMap(t => { const x = split(t); if (x.length !== 1 || /[:"#]/.test(t) || x[0] in FAM) return [t]; const L = look(x[0]); const h = L.how === "typo" || !L.m.size ? halves(x[0]) : null; if (h) info.split = h; return h || [t]; });
      const F = yes.map(t => term(t, info)).filter(Boolean), N = no.map(t => term(t, {})).filter(Boolean), hits = [], whole = strip(label).trim(); let best = 0;
      if (!F.length && !N.length) continue;
      for (let i = 0; i < I.length; i++) {
        if (allow && !allow(I[i])) continue; let s = 0, ok = true;
        for (const f of F) { const k = f(i); if (!k) { ok = false; break; } s += k; }
        if (!ok || N.some(f => f(i) > .4)) continue;
        s /= F.length || 1; if (s > best) best = s; const n = strip(I[i].n); if (n === whole) s += .5; else if (n.startsWith(whole + " ")) s += .12;
        if (I[i].k.startsWith("gamepass")) s -= .1; if (I[i].g && I[i].k.startsWith("gamepass-b")) s -= .1;
        hits.push([i, s]);
      }
      hits.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
      // a very good hit makes the faint ones noise
      const keep = hits.filter(h => h[1] > Math.min(best, 1) * .565);
      if (!hits.length && F.length > 1) { // nothing has every word: show the icons with most of them, or each word on its own
        const near = []; let most = 0;
        for (let i = 0; i < I.length; i++) { if (allow && !allow(I[i]) || N.some(f => f(i) > .4)) continue; let c = 0, s = 0; for (const f of F) { const k = f(i); if (k > .4) { c++; s += k; } } if (c) near.push([i, s, c]); if (c > most) most = c; }
        if (most > 1) { info.partial = most + " of " + F.length; groups.push({ label: label.trim(), hits: near.filter(x => x[2] === most).sort((a, b) => b[1] - a[1]).map(x => x[0]), words: yes }); continue; }
        if (most) { info.partial = "each"; for (const t of yes) { const g = run(t, allow).groups[0]; if (g && g.hits.length) groups.push(g); } continue; }
      }
      groups.push({ label: label.trim(), hits: keep.map(h => h[0]), words: yes });
    }
    return { groups, info };
  }
  /** icons that share the most telling words with one icon */
  let DF = null;
  function similar(i, n = 12) {
    DF = DF || (() => { const d = new Map(); for (const r of I) for (const x of new Set([...r.e, ...r.x, ...r.t])) d.set(x, (d.get(x) || 0) + 1); return d; })();
    const a = new Set([...I[i].e, ...I[i].x, ...I[i].t]), c = I[i].k.split("/")[0], out = [];
    I.forEach((r, j) => {
      if (j === i || r.g && r.g === I[i].g) return; let s = 0; for (const x of new Set([...r.e, ...r.x, ...r.t])) if (a.has(x)) s += Math.log(I.length / DF.get(x));
      if (s) { if (r.k.split("/")[0] === c) s *= 1.08; if (r.k.startsWith("gamepass-b")) s *= .3; out.push([j, s]); }
    });
    return out.sort((x, y) => y[1] - x[1]).slice(0, n).map(x => x[0]);
  }
  window.Search = { run, similar, strip, split, stem, FAM, colorScore, hexScore };
})();
