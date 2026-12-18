// Parsing an ad page (live document or fetched HTML)
(() => {
  const K = (window.KZR = window.KZR || {});
  // ---------- parsing ----------
  const txt = (doc, sel) => {
    const e = doc.querySelector(sel);
    return e ? e.textContent.trim().replace(/[ \t]+/g, " ") : "";
  };

  // Description text without embedded <style>/<script> blocks (sellers paste CSS into ads)
  const descText = (doc, sel) => {
    const e = doc.querySelector(sel);
    if (!e) return "";
    const c = e.cloneNode(true);
    c.querySelectorAll("style, script").forEach((n) => n.remove());
    c.querySelectorAll("br").forEach((n) => n.replaceWith("\n"));
    return c.textContent.replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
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

  // Value of a row in the ad's "Details" list, e.g. detail(doc, "Marke") -> "Apple"
  function detail(doc, label) {
    for (const li of doc.querySelectorAll("#viewad-details .addetailslist--detail")) {
      const v = li.querySelector(".addetailslist--detail--value");
      if (v && li.firstChild && li.firstChild.textContent.trim() === label) return v.textContent.trim();
    }
    return "";
  }

  // Category name = last breadcrumb entry, e.g. "Smartphones", "Notebooks".
  function parseCategory(doc) {
    const names = doc.querySelectorAll('#vap-brdcrmb [itemprop="name"]');
    const last = names.length ? names[names.length - 1].textContent.trim() : "";
    const meta = doc.querySelector('#viewad-main meta[itemprop="category"]');
    return last || (meta ? meta.content : "");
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
      description: descText(doc, "#viewad-description-text"),
      image: img ? img.content : "",
      category: parseCategory(doc),
      catId: (url.match(/\/\d{6,}-(\d+)-\d+/) || [])[1] || "", // the middle number of the ad URL
      brand: detail(doc, "Marke"),
      model: detail(doc, "Modell"),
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

  Object.assign(K, { parseAd, fetchAd });
})();
