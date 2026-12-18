// Kleinanzeigen Route Panel – content script
(() => {
  const state = { adId: null, mode: null, origin: "", travel: "d", collapsed: false, width: 40 };

  // ---------- storage helpers ----------
  const get = (keys) => new Promise((r) => chrome.storage.local.get(keys, r));
  const set = (obj) => new Promise((r) => chrome.storage.local.set(obj, r));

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
    ads[ad.id] = ad;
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
    const open = !state.collapsed;
    document.documentElement.style.paddingRight = open ? state.width + "vw" : "";
    if (panel) panel.style.width = state.width + "vw";
    if (panel) panel.classList.toggle("kzr-collapsed", !open);
    if (toggleBtn) toggleBtn.classList.toggle("kzr-visible", !!panel && state.collapsed);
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
    panel.append(head);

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
    panel.append(controls);

    // map
    if (state.origin) {
      const f = el("iframe", "kzr-map");
      f.src = mapSrc(state.origin, ad.destination);
      f.loading = "lazy";
      f.referrerPolicy = "no-referrer-when-downgrade";
      f.allowFullscreen = true;
      panel.append(f);
      const foot = el("div", "kzr-foot");
      foot.append(el("span", "", "Directions & alternatives: "));
      [["d", "Car"], ["r", "Transit"], ["w", "Walk"], ["b", "Bike"]].forEach(([v, l]) => {
        const a = el("a", "kzr-modelink", l);
        a.href = mapLink(state.origin, ad.destination, v);
        a.target = "_blank";
        a.rel = "noopener";
        foot.append(a);
      });
      panel.append(foot);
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
    panel.append(head);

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
      body.append(el("div", "kzr-rowtitle", ad.title), el("div", "kzr-price", ad.price || ""), el("div", "kzr-loc", ad.location || ""));
      const when = ad.savedAt ? new Date(ad.savedAt).toLocaleDateString("de-DE") : "";
      if (when) body.append(el("div", "kzr-when", "Viewed " + when));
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
      showAdById(id, "messages");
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

  function tick() {
    if (!document.body) return;
    ensureMessagesIcon();
    ensurePanel();
    if (isAdPage()) handleAdPage();
    else if (isMessages() && handleMessages()) return;
    else handleOtherPage();
  }

  loadSettings().then(() => {
    applyLayout(); // reserve the panel's space immediately so the page doesn't jump
    tick();
    document.addEventListener("DOMContentLoaded", tick);
    setInterval(tick, 800);
  });
})();
