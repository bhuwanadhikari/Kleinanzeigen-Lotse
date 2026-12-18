// Panel views: ad route view and recently-viewed list
(() => {
  const K = (window.KZR = window.KZR || {});
  const { state, set, get, applyLayout, ensurePanel, t } = K;
  let panel; // set by ensurePanel() at the start of each render

  const TRAVEL = ["d", "r", "w", "b"];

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
      hl: state.lang,
    });
    return "https://maps.google.com/maps?" + q.toString();
  }
  function mapLink(origin, dest, travel = state.travel) {
    const mode = { d: "driving", r: "transit", w: "walking", b: "bicycling" }[travel] || "driving";
    const q = new URLSearchParams({ api: "1", origin, destination: dest, travelmode: mode });
    return "https://www.google.com/maps/dir/?" + q.toString();
  }

  // ---------- product specs (Brave AI search) ----------
  // Kleinanzeigen category ids (middle number of the ad URL): phones, notebooks, tablets & readers, PCs, consoles.
  const DEVICE_CATS = new Set(["173", "278", "285", "228", "279"]);
  const DEVICE_NAME = /smartphone|handy|notebook|laptop|tablet|e-?reader|smartwatch|wearable|konsole/i;
  function isDevice(ad) {
    const catId = ad.catId || ((ad.url || "").match(/\/\d{6,}-(\d+)-\d+/) || [])[1];
    return DEVICE_CATS.has(catId) || DEVICE_NAME.test(ad.category || "");
  }
  function specsQuery(ad) {
    const device = [ad.brand, ad.model].filter(Boolean).join(" ");
    const subject = device ? `${device} ${t("q.adTitle", ad.title)}` : `"${ad.title}"`;
    return t(isDevice(ad) ? "q.device" : "q.generic", subject);
  }
  // The iframe works because rules.json strips Brave's frame-blocking headers for requests from this site.
  const specsSrc = (ad) => "https://search.brave.com/ask?" + new URLSearchParams({ q: specsQuery(ad) });
  // udm=50 is Google's "AI Mode"
  const googleSpecsSrc = (ad) =>
    "https://www.google.com/search?" + new URLSearchParams({ udm: "50", q: specsQuery(ad), hl: state.lang });

  // ---------- header ----------
  const ARROW =
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg>';
  // Extension logo (same artwork as icons/icon.svg): green tile, lime map pin, dotted route underneath.
  const LOGO =
    '<svg viewBox="16 16 96 96" width="32" height="32" aria-hidden="true" focusable="false">' +
    '<defs><linearGradient id="kzr-lg-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f8a1d"/><stop offset="1" stop-color="#27540f"/></linearGradient>' +
    '<linearGradient id="kzr-lg-pin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c8f25a"/><stop offset="1" stop-color="#a6dc2e"/></linearGradient></defs>' +
    '<rect x="16" y="16" width="96" height="96" rx="26" fill="url(#kzr-lg-bg)"/>' +
    '<path d="M33 96C45 104 53 90 66 93S78 99 86 91" fill="none" stroke="#b5e941" stroke-width="5" stroke-linecap="round" stroke-dasharray="0.1 9"/>' +
    '<circle cx="33" cy="96" r="5.5" fill="#fff"/>' +
    '<path d="M64 26C49.5 26 39 36.6 39 50.5 39 68 64 88 64 88S89 68 89 50.5C89 36.6 78.5 26 64 26Z" fill="url(#kzr-lg-pin)"/>' +
    '<circle cx="64" cy="50" r="10" fill="#2f6314"/></svg>';

  function extLink(href, label, title) {
    const a = el("a", "kzr-extlink");
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener";
    if (title) a.title = title;
    a.append(label + " ");
    a.insertAdjacentHTML("beforeend", ARROW);
    return a;
  }

  // White top strip: (back button,) logo and extension name on the left, collapse button on the right.
  function buildHead(onBack) {
    const head = el("div", "kzr-head");
    if (onBack) {
      const back = el("button", "", "←");
      back.title = t("head.back");
      back.addEventListener("click", onBack);
      head.append(back);
    }
    const logo = el("span", "kzr-logo");
    logo.title = "Kleinanzeigen-Lotse";
    logo.innerHTML = LOGO;
    head.append(logo);
    head.append(el("span", "kzr-head-label", "Kleinanzeigen-Lotse"));
    head.append(buildLangMenu());
    const close = el("button", "kzr-close", "×");
    close.title = t("head.collapse");
    close.addEventListener("click", () => {
      state.collapsed = true;
      set({ collapsed: true });
      applyLayout();
    });
    head.append(close);
    return head;
  }

  // Language dropdown (top right): a button showing the current language, opening a small menu.
  function setLang(lang) {
    if (lang === state.lang) return;
    state.lang = lang;
    set({ lang });
    K.relabel();
    if (K.rerender) K.rerender();
  }
  function buildLangMenu() {
    const wrap = el("div", "kzr-lang");
    const btn = el("button", "kzr-langbtn");
    btn.type = "button";
    btn.title = t("head.language");
    btn.setAttribute("aria-haspopup", "listbox");
    btn.setAttribute("aria-expanded", "false");
    btn.append(el("span", "", state.lang.toUpperCase()));
    btn.insertAdjacentHTML(
      "beforeend",
      '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3" ' +
        'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'
    );
    const menu = el("div", "kzr-langmenu");
    menu.setAttribute("role", "listbox");
    menu.hidden = true;
    for (const [code, name] of Object.entries(K.LANGS)) {
      const o = el("button", "kzr-langopt" + (code === state.lang ? " kzr-langopt-on" : ""), name);
      o.type = "button";
      o.setAttribute("role", "option");
      o.setAttribute("aria-selected", String(code === state.lang));
      o.addEventListener("click", (e) => {
        e.stopPropagation();
        menu.hidden = true;
        setLang(code);
      });
      menu.append(o);
    }
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      menu.hidden = !menu.hidden;
      btn.setAttribute("aria-expanded", String(!menu.hidden));
    });
    wrap.append(btn, menu);
    return wrap;
  }
  // close any open language menu on outside click / Escape
  document.addEventListener("click", () => {
    document.querySelectorAll("#kzr-panel .kzr-langmenu").forEach((m) => (m.hidden = true));
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") document.querySelectorAll("#kzr-panel .kzr-langmenu").forEach((m) => (m.hidden = true));
  });

  function render(ad, sourceLabel, emptyMsg) {
    ensurePanel();
    panel = K.getPanel();
    panel.replaceChildren();
    K.rerender = () => render(ad, sourceLabel, emptyMsg);
    // ad view: slim header so the map gets the height
    panel.classList.toggle("kzr-compact", !!ad);

    const head = buildHead(
      state.mode === "recent"
        ? () => {
            state.adId = null;
            state.mode = null;
            renderRecent();
          }
        : null
    );
    // lime band (like the site's): the item title, directly under the top header
    const band = el("div", "kzr-band");
    const nav = el("div", "kzr-nav");
    panel.append(head, band, nav);

    if (!ad) {
      panel.append(el("div", "kzr-empty", emptyMsg || t("ad.unreadable")));
      applyLayout();
      return;
    }

    const titleEl = el("div", "kzr-title", ad.title || t("ad.noTitle"));
    titleEl.title = ad.title || "";
    if (sourceLabel) titleEl.append(el("span", "kzr-badge", t("badge." + sourceLabel)));
    band.append(titleEl);

    // white row (like the site's category nav): price and place
    const summary = el("div", "kzr-summary");
    if (ad.price) summary.append(el("span", "kzr-price", ad.price));
    if (ad.location) summary.append(el("span", "kzr-loc", ad.location));
    nav.append(summary);
    if ((state.mode === "messages" || state.mode === "recent") && ad.url) {
      const a = el("a", "kzr-openad", t("ad.open"));
      a.href = ad.url;
      nav.append(a);
    }

    // description card
    const meta = [];
    if (ad.postedAt) meta.push(t("ad.posted", ad.postedAt));
    if (ad.views != null) meta.push(t("ad.views", ad.views));
    if (meta.length || ad.description) {
      const info = el("div", "kzr-info");
      if (meta.length) info.append(el("div", "kzr-when", meta.join(" · ")));
      if (ad.description) info.append(el("div", "kzr-desc", ad.description));
      panel.append(info);
    }

    // tabs
    if (state.tabAdId !== ad.id) {
      state.tabAdId = ad.id;
      state.tab = "where";
    }
    const tabs = el("div", "kzr-tabs");
    tabs.setAttribute("role", "tablist");
    const where = el("div", "kzr-tabpanel");
    const specs = el("div", "kzr-tabpanel");
    const defs = [
      ["where", t("tab.where"), where],
      ["specs", t("tab.specs"), specs],
    ];
    let specsLoaded = false;
    const loadSpecs = () => {
      if (specsLoaded) return;
      specsLoaded = true;
      const f = el("iframe", "kzr-specs");
      f.src = specsSrc(ad);
      f.referrerPolicy = "no-referrer";
      f.allow = "clipboard-write";
      specs.prepend(f);
    };
    const buttons = defs.map(([id, label, body]) => {
      const b = el("button", "kzr-tab", label);
      b.type = "button";
      b.setAttribute("role", "tab");
      b.addEventListener("click", () => select(id));
      tabs.append(b);
      return [id, b, body];
    });
    function select(id) {
      state.tab = id;
      for (const [bid, b, body] of buttons) {
        const on = bid === id;
        b.classList.toggle("kzr-tab-active", on);
        b.setAttribute("aria-selected", String(on));
        body.hidden = !on;
      }
      if (id === "specs") loadSpecs();
    }
    panel.append(tabs, where, specs);

    // "Where is the item": the route controls (white pill) sit right above the map
    const controls = el("div", "kzr-controls");
    const input = el("input");
    input.type = "text";
    input.placeholder = t("route.placeholder");
    input.value = state.origin;
    const sel = el("select");
    TRAVEL.forEach((v) => {
      const o = el("option", "", t("travel." + v));
      o.value = v;
      if (v === state.travel) o.selected = true;
      sel.append(o);
    });
    const go = el("button", "kzr-go", t("route.go"));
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
    where.append(controls);

    if (state.origin) {
      const f = el("iframe", "kzr-map");
      f.src = mapSrc(state.origin, ad.destination);
      f.loading = "lazy";
      f.referrerPolicy = "no-referrer-when-downgrade";
      f.allowFullscreen = true;
      where.append(f);
      const foot = el("div", "kzr-foot", t("route.openMaps"));
      TRAVEL.forEach((v) => {
        const a = el("a", "kzr-modelink", t("travel." + v));
        a.href = mapLink(state.origin, ad.destination, v);
        a.target = "_blank";
        a.rel = "noopener";
        foot.append(a);
      });
      where.append(foot);
    } else {
      where.append(el("div", "kzr-empty", t("route.empty")));
    }

    // "Product specs": Brave AI answer (iframe added on first open), with escape hatches below it
    const sfoot = el("div", "kzr-foot");
    sfoot.append(
      extLink(specsSrc(ad), t("specs.openBrave"), t("specs.openBraveTitle")),
      extLink(googleSpecsSrc(ad), t("specs.google"), t("specs.googleTitle"))
    );
    specs.append(sfoot);

    select(state.tab);
    applyLayout();
  }

  async function renderRecent() {
    ensurePanel();
    panel = K.getPanel();
    panel.replaceChildren();
    K.rerender = renderRecent;
    panel.classList.remove("kzr-compact");
    const head = buildHead();
    const band = el("div", "kzr-band");
    band.append(el("div", "kzr-note", t("recent.pick")));
    panel.append(head, band, el("div", "kzr-nav"));

    const s = await get(["ads"]);
    const ads = Object.values(s.ads || {})
      .filter((a) => a && a.title)
      .sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0))
      .slice(0, 50);
    if (state.adId) return; // user already picked an ad while loading
    if (!ads.length) {
      panel.append(el("div", "kzr-empty", t("recent.empty")));
      applyLayout();
      return;
    }
    const list = el("div", "kzr-list");
    for (const ad of ads) {
      const row = el("div", "kzr-row");
      row.title = t("recent.showRoute");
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
        const m = el("span", "kzr-sent", t("recent.messaged"));
        m.title = t("recent.messagedTitle");
        titleRow.prepend(m);
        row.classList.add("kzr-messaged");
      }
      body.append(titleRow, el("div", "kzr-price", ad.price || ""), el("div", "kzr-loc", ad.location || ""));
      const when = ad.savedAt ? new Date(ad.savedAt).toLocaleDateString(K.locale()) : "";
      const bits = [];
      if (ad.postedAt) bits.push(t("ad.posted", ad.postedAt));
      if (when) bits.push(t("recent.viewed", when));
      if (ad.views != null) bits.push(t("ad.views", ad.views));
      if (bits.length) body.append(el("div", "kzr-when", bits.join(" · ")));
      row.append(body);
      row.addEventListener("click", () => K.showAdById(ad.id, "recent"));
      list.append(row);
    }
    panel.append(list);
    applyLayout();
  }

  Object.assign(K, { render, renderRecent });
})();
