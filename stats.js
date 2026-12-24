/* Only online: counts visits, searches and downloads as daily totals. No cookies, no ID, nothing stored on the visitor's device.
   Open the site once with ?own=1 to leave your own visits out (?own=0 counts them again): that note is the only thing kept, and only then. */
(function () {
  "use strict";
  const URL_ = "https://icon-pack-stats.marne-gamingx.workers.dev/v1/e"; let own = null;
  try { const o = new URLSearchParams(location.search).get("own"); if (o === "1") localStorage.setItem("iconpack.own", "1"); else if (o === "0") localStorage.removeItem("iconpack.own"); own = localStorage.getItem("iconpack.own"); } catch { /* private window */ }
  if (own || location.hostname !== "marne404.github.io" || navigator.webdriver) return;
  let wait = [], timer = 0, pending = null, sent = "";
  const flush = last => { clearTimeout(timer); timer = 0; if (last) settle(); while (wait.length) { const body = JSON.stringify({ e: wait.splice(0, 40) }); if (!last || !navigator.sendBeacon || !navigator.sendBeacon(URL_, body)) fetch(URL_, { method: "POST", body, keepalive: true }).catch(() => {}); } };
  const track = window.track = (kind, key = "", n = 1) => { wait.push([kind, String(key).slice(0, 100), n]); if (!timer) timer = setTimeout(flush, 4000); };
  /** a search counts when somebody stops typing, not with every letter */
  const settle = () => { if (!pending) return; clearTimeout(pending.t); const p = pending; pending = null; if (p.q === sent) return; sent = p.q; for (const [kind, key] of p.list) track(kind, key); };
  window.trackSearch = (q, list) => { if (pending) clearTimeout(pending.t); pending = { q, list, t: setTimeout(settle, 1800) }; };
  window.trackSearchEnd = settle;
  addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(true); }); addEventListener("pagehide", () => flush(true));
  track("visit"); const w = Math.min(screen.width, screen.height); track("device", !matchMedia("(pointer: coarse)").matches ? "desktop" : w < 600 ? "phone" : "tablet");
  try { const h = new URL(document.referrer).hostname.replace(/^www\./, ""); if (h !== location.hostname) track("ref", h); } catch { track("ref", "direct"); }
})();
