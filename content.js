// Kleinanzeigen-Lotse – entry point: page detection, header icon, polling
(() => {
  const K = (window.KZR = window.KZR || {});
  const { t, state, alive, set, get, getAd, saveAd, markMessaged, loadSettings, parseAd, fetchAd } = K;
  const { render, renderRecent, applyLayout, ensurePanel, syncBackground, removeUi } = K;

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
    render({ title: t("ad.loading"), price: "", location: "", description: "", destination: "" }, "");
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

  function syncMessagesLabel() {
    const a = document.querySelector("#kzr-msg-item a");
    const l = a && a.querySelector("[data-kzr-msg-label]");
    if (!l || l.textContent === t("nav.messages")) return;
    a.title = t("nav.messages");
    a.setAttribute("aria-label", t("nav.messages"));
    l.textContent = t("nav.messages");
  }

  // Adds a "Nachrichten" speech-bubble icon right of "Meins" in the site header.
  function ensureMessagesIcon() {
    syncMessagesLabel();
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
    a.title = t("nav.messages");
    a.setAttribute("aria-label", t("nav.messages"));
    a.className = meins.className; // same look/hover as the Meins button
    a.style.textDecoration = "none";
    a.style.color = "inherit";
    a.innerHTML =
      '<span class="size-large"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" ' +
      'class="shrink-0 block align-middle w-large h-large">' +
      '<path d="M21 11.5a8.4 8.4 0 0 1-8.5 8.3 8.7 8.7 0 0 1-3.7-.8L3 21l1.6-4.9A8.1 8.1 0 0 1 3.5 11.5 8.4 8.4 0 0 1 12 3.2a8.4 8.4 0 0 1 9 8.3z"/></svg></span>' +
      '<span class="text-bodyRegularStrong" data-kzr-msg-label></span>';
    item.append(a);
    li.after(item);
    syncMessagesLabel();
  }

  let timer = null;
  function tick() {
    if (!alive()) {
      // orphaned by an extension reload: stop polling and remove our UI; a page refresh loads the new copy
      clearInterval(timer);
      removeUi();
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

  K.showAdById = showAdById; // used by the recently-viewed list

  loadSettings().then(() => {
    applyLayout(); // reserve the panel's space immediately so the page doesn't jump
    tick();
    document.addEventListener("DOMContentLoaded", tick);
    timer = setInterval(tick, 800);
  });
})();
