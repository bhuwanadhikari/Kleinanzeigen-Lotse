// Shared state + chrome.storage helpers
(() => {
  const K = (window.KZR = window.KZR || {});
  const state = { adId: null, mode: null, tab: "where", tabAdId: null, origin: "", travel: "d", lang: "de", collapsed: false, width: 40 };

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
    const s = await get(["origin", "travel", "collapsed", "width", "lastAdId", "lang"]);
    state.origin = s.origin || "Trier Hbf";
    state.travel = s.travel || "d";
    state.lang = s.lang === "en" ? "en" : "de";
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
    for (const k of ["postedAt", "views", "messaged", "category", "catId", "brand", "model"]) {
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

  Object.assign(K, { state, alive, get, set, loadSettings, getAd, saveAd, markMessaged });
})();
