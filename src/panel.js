// Panel shell: layout, site-header continuity, resizer, collapse toggle
(() => {
  const K = (window.KZR = window.KZR || {});
  const { state, set } = K;

  let panel, toggleBtn, resizer;

  // Re-apply translated texts of the shell elements (the views re-render themselves).
  function relabel() {
    if (resizer) resizer.title = K.t("resizer.title");
    if (toggleBtn) toggleBtn.textContent = K.t("toggle.route");
  }

  function applyLayout() {
    syncChrome();
    const open = !state.collapsed;
    document.documentElement.style.paddingRight = open ? state.width + "vw" : "";
    if (panel) panel.style.width = state.width + "vw";
    if (resizer) {
      resizer.style.right = `calc(${state.width}vw - 4px)`;
      resizer.style.display = open ? "" : "none";
    }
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
    resizer.title = K.t("resizer.title");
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
    toggleBtn.textContent = K.t("toggle.route");
    toggleBtn.addEventListener("click", () => {
      state.collapsed = false;
      set({ collapsed: false });
      applyLayout();
    });
    document.body.append(panel, resizer, toggleBtn);
    // The panel is its own scroll container, independent of the page: wheel over it must never scroll the page.
    panel.addEventListener("wheel", containWheel, { passive: false });
    window.addEventListener("scroll", syncChrome, { passive: true });
    window.addEventListener("resize", syncChrome);
    syncChrome();
  }

  function containWheel(e) {
    if (e.ctrlKey) return; // pinch-zoom
    const dy = e.deltaY;
    for (let n = e.target; n && n !== panel.parentElement; n = n.parentElement) {
      if (!(n instanceof Element)) continue;
      const oy = getComputedStyle(n).overflowY;
      if ((oy === "auto" || oy === "scroll") && n.scrollHeight > n.clientHeight) {
        const atTop = n.scrollTop <= 0, atBottom = n.scrollTop + n.clientHeight >= n.scrollHeight - 1;
        if ((dy < 0 && !atTop) || (dy > 0 && !atBottom)) return; // this element scrolls itself
        break;
      }
      if (n === panel) break;
    }
    e.preventDefault(); // nothing in the panel can scroll further: swallow instead of scrolling the page
  }

  // Remove everything we added to the page (used when the extension was reloaded under us).
  function removeUi() {
    if (panel) panel.remove();
    if (toggleBtn) toggleBtn.remove();
    if (resizer) resizer.remove();
    const msg = document.getElementById("kzr-msg-item");
    if (msg) msg.remove();
    document.documentElement.style.paddingRight = "";
  }

  Object.assign(K, { getPanel: () => panel, relabel, applyLayout, syncBackground, ensurePanel, removeUi });
})();
