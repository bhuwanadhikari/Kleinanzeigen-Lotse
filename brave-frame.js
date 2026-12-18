// Runs inside Brave's "Ask" page, but only while it is embedded in the Kleinanzeigen panel:
// hides Brave's own header (logo, tabs, icons) and left menu bar so the panel shows just the answer.
// A normal Brave Search tab is left untouched.
(() => {
  if (window.top === window) return;
  const origins = Array.from(location.ancestorOrigins || []);
  if (!origins.some((o) => /^https:\/\/([^/]+\.)?kleinanzeigen\.de$/.test(o))) return;
  const style = document.createElement("style");
  style.textContent =
    ".ask-mobile-topbar, .ask-center-header, .ask-left { display: none !important; }";
  (document.head || document.documentElement).append(style);
})();
