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

  // ---------- device specs (Google AI Mode) ----------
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
    return (
      `Full specifications of ${subject}. Include: RAM, storage (ROM), processor/chipset, display size and type, ` +
      `battery capacity, cameras, launch date, operating system and latest software version, ` +
      `current price in Germany (EUR, new and used) and price in Nepal (NPR). Answer as a compact spec table.`
    );
  }
  function specsSrc(ad) {
    // udm=50 is Google's "AI Mode"
    return "https://www.google.com/search?" + new URLSearchParams({ udm: "50", q: specsQuery(ad), hl: "en" });
  }
  function specsButton(ad) {
    const open = el("a", "kzr-specs-btn");
    open.href = specsSrc(ad);
    open.target = "_blank";
    open.rel = "noopener";
    open.title = "Open the full results in Google AI Mode in a new tab";
    open.innerHTML =
      '<span>See full specs of this item</span>' +
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg>';
    return open;
  }
  function render(ad, sourceLabel, emptyMsg) {
    ensurePanel();
    panel = K.getPanel();
    panel.replaceChildren();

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
    if (isDevice(ad)) {
      const row = el("div", "kzr-titlerow");
      row.append(t, specsButton(ad));
      info.append(row);
    } else {
      info.append(t);
    }
    info.append(el("div", "kzr-price", ad.price || ""), el("div", "kzr-loc", ad.location || ""));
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
    panel = K.getPanel();
    panel.replaceChildren();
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
      row.addEventListener("click", () => K.showAdById(ad.id, "recent"));
      list.append(row);
    }
    panel.append(list);
    applyLayout();
  }

  Object.assign(K, { render, renderRecent });
})();
