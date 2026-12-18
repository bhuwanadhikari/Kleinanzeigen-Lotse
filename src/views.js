// Panel views: ad route view and recently-viewed list
(() => {
  const K = (window.KZR = window.KZR || {});
  const { state, set, get, applyLayout, ensurePanel } = K;
  let panel; // set by ensurePanel() at the start of each render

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
    const subject = device ? `${device} (ad title: "${ad.title}")` : `"${ad.title}"`;
    if (!isDevice(ad)) {
      return (
        `Specifications and key features of ${subject}. Include the launch date and the typical used price in ` +
        `Germany (EUR). Answer as a compact table.`
      );
    }
    return (
      `Full specifications of ${subject}. Include: RAM, storage (ROM), processor/chipset, display size and type, ` +
      `battery capacity, cameras, launch date, operating system and latest software version, ` +
      `current price in Germany (EUR, new and used) and price in Nepal (NPR). Answer as a compact spec table.`
    );
  }
  // The iframe works because rules.json strips Brave's frame-blocking headers for requests from this site.
  const specsSrc = (ad) => "https://search.brave.com/ask?" + new URLSearchParams({ q: specsQuery(ad) });
  // udm=50 is Google's "AI Mode"
  const googleSpecsSrc = (ad) =>
    "https://www.google.com/search?" + new URLSearchParams({ udm: "50", q: specsQuery(ad), hl: "en" });

  // ---------- header ----------
  const ARROW =
    '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg>';
  // Extension logo: green tile, lime map pin, dotted route underneath.
  const LOGO =
    '<svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true" focusable="false">' +
    '<rect width="32" height="32" rx="9" fill="#326916"/>' +
    '<path d="M16 4.5c-4.1 0-7.2 3.1-7.2 7 0 4.7 7.2 11.5 7.2 11.5s7.2-6.8 7.2-11.5c0-3.9-3.1-7-7.2-7z" fill="#b5e941"/>' +
    '<circle cx="16" cy="11.5" r="2.7" fill="#326916"/>' +
    '<path d="M6 27.2c3.6-2.7 6.2-.2 10-1.9s6.2.8 10-1.3" fill="none" stroke="#b5e941" stroke-width="1.7" ' +
    'stroke-linecap="round" stroke-dasharray="0.1 3.1"/></svg>';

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

  // White top strip: collapse (and back) buttons on the left, extension logo at the top right.
  function buildHead(label, onBack) {
    const head = el("div", "kzr-head");
    if (onBack) {
      const back = el("button", "", "←");
      back.title = "Back to recently viewed ads";
      back.addEventListener("click", onBack);
      head.append(back);
    }
    const close = el("button", "", "×");
    close.title = "Collapse";
    close.addEventListener("click", () => {
      state.collapsed = true;
      set({ collapsed: true });
      applyLayout();
    });
    head.append(close);
    if (label) head.append(el("span", "kzr-head-label", label));
    const logo = el("span", "kzr-logo");
    logo.title = "Kleinanzeigen Route Panel";
    logo.innerHTML = LOGO;
    head.append(logo);
    return head;
  }

  function render(ad, sourceLabel, emptyMsg) {
    ensurePanel();
    panel = K.getPanel();
    panel.replaceChildren();

    const head = buildHead(
      "",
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
      panel.append(el("div", "kzr-empty", emptyMsg || "Could not read this ad."));
      applyLayout();
      return;
    }

    const t = el("div", "kzr-title", ad.title || "(no title)");
    t.title = ad.title || "";
    if (sourceLabel) t.append(el("span", "kzr-badge", sourceLabel));
    band.append(t);

    // white row (like the site's category nav): price and place
    const summary = el("div", "kzr-summary");
    if (ad.price) summary.append(el("span", "kzr-price", ad.price));
    if (ad.location) summary.append(el("span", "kzr-loc", ad.location));
    nav.append(summary);
    if ((state.mode === "messages" || state.mode === "recent") && ad.url) {
      const a = el("a", "kzr-openad", "Open ad");
      a.href = ad.url;
      nav.append(a);
    }

    // description card
    const meta = [];
    if (ad.postedAt) meta.push("Posted " + ad.postedAt);
    if (ad.views != null) meta.push(ad.views + " views");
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
      ["where", "Where is the item", where],
      ["specs", "Product specs", specs],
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
    where.append(controls);

    if (state.origin) {
      const f = el("iframe", "kzr-map");
      f.src = mapSrc(state.origin, ad.destination);
      f.loading = "lazy";
      f.referrerPolicy = "no-referrer-when-downgrade";
      f.allowFullscreen = true;
      where.append(f);
      const foot = el("div", "kzr-foot", "Open in Google Maps: ");
      [["d", "Car"], ["r", "Transit"], ["w", "Walk"], ["b", "Bike"]].forEach(([v, l]) => {
        const a = el("a", "kzr-modelink", l);
        a.href = mapLink(state.origin, ad.destination, v);
        a.target = "_blank";
        a.rel = "noopener";
        foot.append(a);
      });
      where.append(foot);
    } else {
      where.append(el("div", "kzr-empty", "Enter your address or postcode above to see the route."));
    }

    // "Product specs": Brave AI answer (iframe added on first open), with escape hatches below it
    const sfoot = el("div", "kzr-foot");
    sfoot.append(
      extLink(specsSrc(ad), "Open in Brave", "Open the answer in Brave Search in a new tab"),
      extLink(googleSpecsSrc(ad), "Google AI Mode", "Ask Google AI Mode the same question in a new tab")
    );
    specs.append(sfoot);

    select(state.tab);
    applyLayout();
  }

  async function renderRecent() {
    ensurePanel();
    panel = K.getPanel();
    panel.replaceChildren();
    const head = buildHead("Recently viewed ads");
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
      row.addEventListener("click", () => K.showAdById(ad.id, "recent"));
      list.append(row);
    }
    panel.append(list);
    applyLayout();
  }

  Object.assign(K, { render, renderRecent });
})();
