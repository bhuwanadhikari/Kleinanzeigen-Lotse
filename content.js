// Kleinanzeigen Route Panel – content script
(() => {
  const state = { adId: null, mode: null, origin: "", travel: "d", collapsed: false, width: 40 };

  // ---------- storage helpers ----------
  // After the extension is reloaded/updated, content scripts already running in open tabs lose
  // access to the chrome.* APIs. Detect that so the orphaned copy can stop instead of throwing.
  const alive = () => {
    try {
      return !!(chrome.runtime && chrome.runtime.id && chrome.storage && chrome.storage.local);
    } catch (e) {
      return false;
    }
  };
  const get = (keys) =>
    new Promise((r) => {
      try {
        alive() ? chrome.storage.local.get(keys, r) : r({});
      } catch (e) {
        r({});
      }
    });
  const set = (obj) =>
    new Promise((r) => {
      try {
        alive() ? chrome.storage.local.set(obj, r) : r();
      } catch (e) {
        r();
      }
    });

  async function loadSettings() {
    const s = await get(["origin", "travel", "collapsed", "width", "lastAdId"]);
    state.origin = s.origin || "Trier Hbf";
    state.travel = s.travel || "d";
    state.collapsed = !!s.collapsed;
    state.lastAdId = s.lastAdId || null;
    state.width = Math.min(80, Math.max(20, s.width || 40));
  }
  async function getAd(id) {
    const s = await get(["ads"]);
    return (s.ads || {})[id] || null;
  }
  async function saveAd(ad) {
    const s = await get(["ads"]);
    const ads = s.ads || {};
    const old = ads[ad.id] || {};
    const merged = { ...old, ...ad };
    // Keep what a re-parse may not find (e.g. fetched in the background, or page not fully rendered).
    for (const k of ["postedAt", "views", "messaged"]) {
      if (ad[k] == null || ad[k] === "") merged[k] = old[k];
    }
    ads[ad.id] = merged;
    await set({ ads });
  }
  // Flag an ad as "I wrote to the seller" (a conversation about it exists).
  async function markMessaged(id) {
    const s = await get(["ads"]);
    const ads = s.ads || {};
    if (!ads[id] || ads[id].messaged) return;
    ads[id].messaged = true;
    await set({ ads });
  }

  // ---------- parsing ----------
  const txt = (doc, sel) => {
    const e = doc.querySelector(sel);
    return e ? e.textContent.trim().replace(/[ \t]+/g, " ") : "";
  };

  function buildDestination(locality, street) {
    // locality looks like "54296 Rheinland-Pfalz - Trier"
    const plz = (locality.match(/\b\d{5}\b/) || [""])[0];
    const city = locality.includes(" - ")
      ? locality.split(" - ").pop().trim()
      : locality.replace(plz, "").trim();
    return [street, [plz, city].filter(Boolean).join(" "), "Germany"]
      .filter(Boolean)
      .join(", ");
  }

  const pad = (n) => String(n).padStart(2, "0");
  const fmtDate = (d) => `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;

  // The ad shows "18.12.2026", "Heute, 14:30" or "Gestern, 09:12"; store an absolute date.
  function parsePostedDate(doc) {
    const t = txt(doc, "#viewad-extra-info");
    const abs = t.match(/\b\d{2}\.\d{2}\.\d{4}\b/);
    if (abs) return abs[0];
    const d = new Date();
    if (/Heute/i.test(t)) return fmtDate(d);
    if (/Gestern/i.test(t)) {
      d.setDate(d.getDate() - 1);
      return fmtDate(d);
    }
    return "";
  }

  function parseViews(doc) {
    const n = txt(doc, "#viewad-cntr-num").replace(/[^\d]/g, "");
    return n ? parseInt(n, 10) : null;
  }

  function parseAd(doc, url) {
    const idFromUrl = (url.match(/\/(\d{6,})-\d+-\d+/) || [])[1];
    const idFromBox = (txt(doc, "#viewad-ad-id-box").match(/\d{6,}/) || [])[0];
    const id = idFromBox || idFromUrl;
    if (!id) return null;
    const locality = txt(doc, "#viewad-locality").replace(/\s+/g, " ");
    const street = txt(doc, "#street-address").replace(/,\s*$/, "");
    const img = doc.querySelector('meta[property="og:image"]');
    return {
      id,
      url,
      title: txt(doc, "#viewad-title"),
      price: txt(doc, "#viewad-price"),
      location: locality,
      destination: buildDestination(locality, street),
      description: txt(doc, "#viewad-description-text"),
      image: img ? img.content : "",
      postedAt: parsePostedDate(doc),
      views: parseViews(doc), // number of people who viewed the ad (at the time we saved it)
      savedAt: Date.now(),
    };
  }

  async function fetchAd(adId) {
    const r = await fetch(`/zur-anzeige/${adId}`, { credentials: "include" });
    if (!r.ok) return null;
    const html = await r.text();
    const doc = new DOMParser().parseFromString(html, "text/html");
    return parseAd(doc, r.url);
  }

  // ---------- UI ----------
  let panel, toggleBtn, resizer;

  function applyLayout() {
    syncChrome();
    const open = !state.collapsed;
    document.documentElement.style.paddingRight = open ? state.width + "vw" : "";
    if (panel) panel.style.width = state.width + "vw";
    if (panel) panel.classList.toggle("kzr-collapsed", !open);
    if (toggleBtn) toggleBtn.classList.toggle("kzr-visible", !!panel && state.collapsed);
  }

  // ---------- header continuity ----------
  // Mirrors the site's white top strip + lime band so the panel reads as the same header.
  const LIME = "rgb(181, 233, 65)";
  let siteBand = null;
  function findSiteBand() {
    if (siteBand && siteBand.isConnected) return siteBand;
    siteBand = null;
    for (let y = 0; y < 600 && !siteBand; y += 6) {
      let e = document.elementFromPoint(4, y);
      while (e && e !== document.body && e !== document.documentElement) {
        if (getComputedStyle(e).backgroundColor === LIME) {
          siteBand = e;
          break;
        }
        e = e.parentElement;
      }
    }
    return siteBand;
  }
  let hdrMetrics = { strip: 92, band: 164, nav: 49 };
  function syncChrome() {
    if (!panel) return;
    const b = findSiteBand();
    if (b) {
      const r = b.getBoundingClientRect();
      if (r.height > 20) {
        const strip = Math.round(r.top + window.scrollY);
        const band = Math.round(r.height);
        // white category row under the band = rest of the <header>
        const hdr = document.querySelector("header");
        const nav = hdr ? Math.round(hdr.getBoundingClientRect().bottom + window.scrollY - strip - band) : hdrMetrics.nav;
        hdrMetrics = { strip, band, nav: nav >= 0 && nav <= 100 ? nav : hdrMetrics.nav };
      }
    }
    panel.style.setProperty("--kzr-strip", hdrMetrics.strip + "px");
    panel.style.setProperty("--kzr-band", hdrMetrics.band + "px");
    panel.style.setProperty("--kzr-nav", hdrMetrics.nav + "px");
    // the site header scrolls away with the page; slide the panel's header up the same way
    const off = Math.max(0, Math.min(window.scrollY, hdrMetrics.strip + hdrMetrics.band));
    panel.style.top = -off + "px";
    panel.style.height = `calc(100vh + ${off}px)`;
  }

  // The site's page background differs per page (white on home, beige on results/messages).
  function syncBackground() {
    if (!panel || state.collapsed) return;
    const x = Math.max(0, window.innerWidth * (1 - state.width / 100) - 8);
    let e = document.elementFromPoint(x, window.innerHeight - 40);
    let bg = "";
    while (e && e !== document.documentElement) {
      const c = getComputedStyle(e).backgroundColor;
      if (c && c !== "rgba(0, 0, 0, 0)" && c !== "transparent") {
        bg = c;
        break;
      }
      e = e.parentElement;
    }
    panel.style.setProperty("--kzr-page-bg", bg || "#fff");
  }

  function ensurePanel() {
    if (panel) return;
    panel = document.createElement("div");
    panel.id = "kzr-panel";
    resizer = document.createElement("div");
    resizer.className = "kzr-resizer";
    resizer.title = "Drag to resize";
    resizer.addEventListener("pointerdown", (e) => {
      resizer.setPointerCapture(e.pointerId);
      resizer.classList.add("kzr-dragging");
      e.preventDefault();
    });
    resizer.addEventListener("pointermove", (e) => {
      if (!resizer.hasPointerCapture(e.pointerId)) return;
      const w = ((window.innerWidth - e.clientX) / window.innerWidth) * 100;
      state.width = Math.min(80, Math.max(20, Math.round(w * 10) / 10));
      applyLayout();
    });
    const endDrag = (e) => {
      if (!resizer.hasPointerCapture(e.pointerId)) return;
      resizer.releasePointerCapture(e.pointerId);
      resizer.classList.remove("kzr-dragging");
      set({ width: state.width });
    };
    resizer.addEventListener("pointerup", endDrag);
    resizer.addEventListener("pointercancel", endDrag);
    toggleBtn = document.createElement("button");
    toggleBtn.id = "kzr-toggle";
    toggleBtn.textContent = "Route";
    toggleBtn.addEventListener("click", () => {
      state.collapsed = false;
      set({ collapsed: false });
      applyLayout();
    });
    document.body.append(panel, toggleBtn);
    window.addEventListener("scroll", syncChrome, { passive: true });
    window.addEventListener("resize", syncChrome);
    syncChrome();
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function mapSrc(origin, dest) {
    const q = new URLSearchParams({
      saddr: origin,
      daddr: dest,
      dirflg: state.travel,
      output: "embed",
      t: "k", // satellite view
      hl: "en",
    });
    return "https://maps.google.com/maps?" + q.toString();
  }
  function mapLink(origin, dest, travel = state.travel) {
    const mode = { d: "driving", r: "transit", w: "walking", b: "bicycling" }[travel] || "driving";
    const q = new URLSearchParams({ api: "1", origin, destination: dest, travelmode: mode });
    return "https://www.google.com/maps/dir/?" + q.toString();
  }

  function render(ad, sourceLabel, emptyMsg) {
    ensurePanel();
    panel.replaceChildren(resizer);

    const head = el("div", "kzr-head");
    if (state.mode === "recent") {
      const back = el("button", "", "←");
      back.title = "Back to recently viewed ads";
      back.addEventListener("click", () => {
        state.adId = null;
        state.mode = null;
        renderRecent();
      });
      head.append(back);
    }
    head.append(el("span", "", "Route to ad"));
    const close = el("button", "", "×");
    close.title = "Collapse";
    close.addEventListener("click", () => {
      state.collapsed = true;
      set({ collapsed: true });
      applyLayout();
    });
    head.append(close);
    const band = el("div", "kzr-band");
    const nav = el("div", "kzr-nav");
    panel.append(head, band, nav);

    if (!ad) {
      panel.append(el("div", "kzr-empty", emptyMsg || "Could not read this ad."));
      applyLayout();
      return;
    }

    // info block
    const info = el("div", "kzr-info");
    const t = el("div", "kzr-title", ad.title || "(no title)");
    if (sourceLabel) t.append(el("span", "kzr-badge", sourceLabel));
    info.append(t, el("div", "kzr-price", ad.price || ""), el("div", "kzr-loc", ad.location || ""));
    const meta = [];
    if (ad.postedAt) meta.push("Posted " + ad.postedAt);
    if (ad.views != null) meta.push(ad.views + " views");
    if (meta.length) info.append(el("div", "kzr-when", meta.join(" · ")));
    info.append(el("div", "kzr-desc", ad.description || ""));
    if ((state.mode === "messages" || state.mode === "recent") && ad.url) {
      const a = el("a", "", "Open ad");
      a.href = ad.url;
      info.append(a);
    }
    panel.append(info);

    // controls
    const controls = el("div", "kzr-controls");
    const input = el("input");
    input.type = "text";
    input.placeholder = "Your address / postcode";
    input.value = state.origin;
    const sel = el("select");
    [["d", "Car"], ["r", "Transit"], ["w", "Walk"], ["b", "Bike"]].forEach(([v, l]) => {
      const o = el("option", "", l);
      o.value = v;
      if (v === state.travel) o.selected = true;
      sel.append(o);
    });
    const go = el("button", "kzr-go", "Route");
    const apply = async () => {
      state.origin = input.value.trim();
      state.travel = sel.value;
      await set({ origin: state.origin, travel: state.travel });
      render(ad, sourceLabel, emptyMsg);
    };
    go.addEventListener("click", apply);
    input.addEventListener("input", () => set({ origin: input.value.trim() }));
    input.addEventListener("keydown", (e) => e.key === "Enter" && apply());
    sel.addEventListener("change", apply);
    controls.append(input, sel, go);
    band.append(controls);

    // map
    if (state.origin) {
      const f = el("iframe", "kzr-map");
      f.src = mapSrc(state.origin, ad.destination);
      f.loading = "lazy";
      f.referrerPolicy = "no-referrer-when-downgrade";
      f.allowFullscreen = true;
      panel.append(f);
      nav.append(el("span", "", "Google Maps: "));
      [["d", "Car"], ["r", "Transit"], ["w", "Walk"], ["b", "Bike"]].forEach(([v, l]) => {
        const a = el("a", "kzr-modelink", l);
        a.href = mapLink(state.origin, ad.destination, v);
        a.target = "_blank";
        a.rel = "noopener";
        nav.append(a);
      });
    } else {
      panel.append(el("div", "kzr-empty", "Enter your address or postcode above to see the route."));
    }
    applyLayout();
  }

  async function renderRecent() {
    ensurePanel();
    panel.replaceChildren(resizer);
    const head = el("div", "kzr-head");
    head.append(el("span", "", "Recently viewed ads"));
    const close = el("button", "", "×");
    close.title = "Collapse";
    close.addEventListener("click", () => {
      state.collapsed = true;
      set({ collapsed: true });
      applyLayout();
    });
    head.append(close);
    const band = el("div", "kzr-band");
    band.append(el("div", "kzr-note", "Pick an ad to see the route to it"));
    panel.append(head, band, el("div", "kzr-nav"));

    const s = await get(["ads"]);
    const ads = Object.values(s.ads || {})
      .filter((a) => a && a.title)
      .sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0))
      .slice(0, 50);
    if (state.adId) return; // user already picked an ad while loading
    if (!ads.length) {
      panel.append(el("div", "kzr-empty", "Ads you open will show up here, so you can check their route later."));
      applyLayout();
      return;
    }
    const list = el("div", "kzr-list");
    for (const ad of ads) {
      const row = el("div", "kzr-row");
      row.title = "Show route";
      if (ad.image) {
        const im = el("img", "kzr-thumb");
        im.src = ad.image;
        im.alt = "";
        im.loading = "lazy";
        row.append(im);
      } else {
        row.append(el("div", "kzr-thumb"));
      }
      const body = el("div", "kzr-rowbody");
      const titleRow = el("div", "kzr-rowtitle", ad.title);
      if (ad.messaged) {
        const m = el("span", "kzr-sent", "✉ Messaged");
        m.title = "You already wrote to the seller of this ad";
        titleRow.prepend(m);
        row.classList.add("kzr-messaged");
      }
      body.append(titleRow, el("div", "kzr-price", ad.price || ""), el("div", "kzr-loc", ad.location || ""));
      const when = ad.savedAt ? new Date(ad.savedAt).toLocaleDateString("de-DE") : "";
      const bits = [];
      if (ad.postedAt) bits.push("Posted " + ad.postedAt);
      if (when) bits.push("Viewed " + when);
      if (ad.views != null) bits.push(ad.views + " views");
      if (bits.length) body.append(el("div", "kzr-when", bits.join(" · ")));
      row.append(body);
      row.addEventListener("click", () => showAdById(ad.id, "recent"));
      list.append(row);
    }
    panel.append(list);
    applyLayout();
  }

  // ---------- page logic ----------
  const isAdPage = () => /^\/s-anzeige\//.test(location.pathname);
  const isMessages = () => /^\/m-nachrichten/.test(location.pathname);

  function remember(id) {
    state.lastAdId = id;
    set({ lastAdId: id });
  }

  async function handleAdPage() {
    const id = (location.pathname.match(/\/(\d{6,})-\d+-\d+/) || [])[1];
    if (!id || state.adId === id) return;
    const ad = parseAd(document, location.href);
    if (!ad || !ad.title) return; // page not ready yet
    state.adId = id;
    state.mode = "ad";
    await saveAd(ad);
    remember(id);
    render(ad, "saved");
  }

  async function showAdById(id, mode) {
    state.adId = id;
    state.mode = mode;
    let ad = await getAd(id);
    if (ad) {
      render(ad, "saved");
      return;
    }
    // Not visited before: load the ad in the background and remember it.
    render({ title: "Loading ad…", price: "", location: "", description: "", destination: "" }, "");
    try {
      ad = await fetchAd(id);
      if (ad) await saveAd(ad);
    } catch (e) {
      ad = null;
    }
    if (state.adId === id) render(ad, ad ? "fetched" : "");
  }

  async function handleMessages() {
    const link = document.querySelector('[data-testid="conversation-wrapper"] a[href*="/zur-anzeige/"]');
    const id = link ? (link.getAttribute("href").match(/zur-anzeige\/(\d+)/) || [])[1] : null;
    if (!id) return false;
    if (state.adId !== id) {
      remember(id);
      // An open conversation about this ad means a message was exchanged.
      showAdById(id, "messages").then(() => markMessaged(id));
    }
    return true;
  }

  // Panel stays on every page; on pages without an ad it lists recently viewed ads.
  function handleOtherPage() {
    if (state.adId || state.fallbackShown) return;
    state.fallbackShown = true;
    renderRecent();
  }

  // Adds a "Nachrichten" speech-bubble icon right of "Meins" in the site header.
  function ensureMessagesIcon() {
    const meins = document.getElementById("nav-menu-item-my-ads");
    const li = meins && meins.closest("li");
    if (!li || !li.parentElement) return;
    if (li.nextElementSibling && li.nextElementSibling.id === "kzr-msg-item") return;
    const old = document.getElementById("kzr-msg-item");
    if (old) old.remove();
    const item = document.createElement("li");
    item.id = "kzr-msg-item";
    item.className = li.className;
    const a = document.createElement("a");
    a.href = "/m-nachrichten.html";
    a.title = "Nachrichten";
    a.setAttribute("aria-label", "Nachrichten");
    a.className = meins.className; // same look/hover as the Meins button
    a.style.textDecoration = "none";
    a.style.color = "inherit";
    a.innerHTML =
      '<span class="size-large"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" ' +
      'class="shrink-0 block align-middle w-large h-large">' +
      '<path d="M21 11.5a8.4 8.4 0 0 1-8.5 8.3 8.7 8.7 0 0 1-3.7-.8L3 21l1.6-4.9A8.1 8.1 0 0 1 3.5 11.5 8.4 8.4 0 0 1 12 3.2a8.4 8.4 0 0 1 9 8.3z"/></svg></span>' +
      '<span class="text-bodyRegularStrong">Nachrichten</span>';
    item.append(a);
    li.after(item);
  }

  let timer = null;
  function tick() {
    if (!alive()) {
      // orphaned by an extension reload: stop polling and remove our UI; a page refresh loads the new copy
      clearInterval(timer);
      if (panel) panel.remove();
      if (toggleBtn) toggleBtn.remove();
      const msg = document.getElementById("kzr-msg-item");
      if (msg) msg.remove();
      document.documentElement.style.paddingRight = "";
      return;
    }
    if (!document.body) return;
    ensureMessagesIcon();
    ensurePanel();
    syncBackground();
    if (isAdPage()) handleAdPage();
    else if (isMessages() && handleMessages()) return;
    else handleOtherPage();
  }

  // On the homepage, list pages and search results, open ads in a new tab.
  document.addEventListener(
    "click",
    (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (isAdPage() || !(e.target instanceof Element)) return;
      const a = e.target.closest('a[href*="/s-anzeige/"]');
      if (!a) return;
      a.target = "_blank";
      a.rel = "noopener";
      e.stopPropagation(); // keep the site's own router from navigating in-place
    },
    true
  );

  loadSettings().then(() => {
    applyLayout(); // reserve the panel's space immediately so the page doesn't jump
    tick();
    document.addEventListener("DOMContentLoaded", tick);
    timer = setInterval(tick, 800);
  });
})();
