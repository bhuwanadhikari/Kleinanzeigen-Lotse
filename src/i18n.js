// Internationalization: German (default) and English. Ad content (title, description, ...) is never translated.
(() => {
  const K = (window.KZR = window.KZR || {});
  const { state } = K;

  const LANGS = { de: "Deutsch", en: "English" };

  const STRINGS = {
    de: {
      "head.back": "Zurück zu den zuletzt angesehenen Anzeigen",
      "head.collapse": "Einklappen",
      "head.language": "Sprache",
      "toggle.route": "Route",
      "resizer.title": "Ziehen, um die Größe zu ändern",
      "ad.loading": "Anzeige wird geladen…",
      "ad.noTitle": "(kein Titel)",
      "ad.unreadable": "Diese Anzeige konnte nicht gelesen werden.",
      "ad.open": "Anzeige öffnen",
      "ad.posted": "Eingestellt am {0}",
      "ad.views": "{0} Aufrufe",
      "badge.saved": "gespeichert",
      "badge.fetched": "geladen",
      "tab.where": "Wo ist der Artikel",
      "tab.specs": "Produktdaten",
      "route.placeholder": "Deine Adresse / Postleitzahl",
      "route.go": "Route",
      "route.empty": "Gib oben deine Adresse oder Postleitzahl ein, um die Route zu sehen.",
      "route.openMaps": "In Google Maps öffnen: ",
      "travel.d": "Auto",
      "travel.r": "ÖPNV",
      "travel.w": "Zu Fuß",
      "travel.b": "Fahrrad",
      "specs.openBrave": "In Brave öffnen",
      "specs.openBraveTitle": "Die Antwort in Brave Search in einem neuen Tab öffnen",
      "specs.google": "Google KI-Modus",
      "specs.googleTitle": "Google KI-Modus dieselbe Frage in einem neuen Tab stellen",
      "recent.pick": "Wähle eine Anzeige, um die Route dorthin zu sehen",
      "recent.empty": "Anzeigen, die du öffnest, erscheinen hier, damit du die Route später prüfen kannst.",
      "recent.showRoute": "Route anzeigen",
      "recent.messaged": "✉ Angeschrieben",
      "recent.messagedTitle": "Du hast dem Verkäufer dieser Anzeige bereits geschrieben",
      "recent.viewed": "Angesehen am {0}",
      "nav.messages": "Nachrichten",
      "q.generic":
        "Spezifikationen und wichtigste Merkmale von {0}. Nenne das Erscheinungsdatum und den üblichen Gebrauchtpreis in " +
        "Deutschland (EUR). Antworte auf Deutsch als kompakte Tabelle.",
      "q.device":
        "Vollständige Spezifikationen von {0}. Nenne: RAM, Speicher (ROM), Prozessor/Chipsatz, Displaygröße und -typ, " +
        "Akkukapazität, Kameras, Erscheinungsdatum, Betriebssystem und aktuelle Softwareversion, " +
        "aktuellen Preis in Deutschland (EUR, neu und gebraucht) und Preis in Nepal (NPR). Antworte auf Deutsch als kompakte Spezifikationstabelle.",
      "q.adTitle": "(Anzeigentitel: \"{0}\")",
    },
    en: {
      "head.back": "Back to recently viewed ads",
      "head.collapse": "Collapse",
      "head.language": "Language",
      "toggle.route": "Route",
      "resizer.title": "Drag to resize",
      "ad.loading": "Loading ad…",
      "ad.noTitle": "(no title)",
      "ad.unreadable": "Could not read this ad.",
      "ad.open": "Open ad",
      "ad.posted": "Posted {0}",
      "ad.views": "{0} views",
      "badge.saved": "saved",
      "badge.fetched": "fetched",
      "tab.where": "Where is the item",
      "tab.specs": "Product specs",
      "route.placeholder": "Your address / postcode",
      "route.go": "Route",
      "route.empty": "Enter your address or postcode above to see the route.",
      "route.openMaps": "Open in Google Maps: ",
      "travel.d": "Car",
      "travel.r": "Transit",
      "travel.w": "Walk",
      "travel.b": "Bike",
      "specs.openBrave": "Open in Brave",
      "specs.openBraveTitle": "Open the answer in Brave Search in a new tab",
      "specs.google": "Google AI Mode",
      "specs.googleTitle": "Ask Google AI Mode the same question in a new tab",
      "recent.pick": "Pick an ad to see the route to it",
      "recent.empty": "Ads you open will show up here, so you can check their route later.",
      "recent.showRoute": "Show route",
      "recent.messaged": "✉ Messaged",
      "recent.messagedTitle": "You already wrote to the seller of this ad",
      "recent.viewed": "Viewed {0}",
      "nav.messages": "Messages",
      "q.generic":
        "Specifications and key features of {0}. Include the launch date and the typical used price in " +
        "Germany (EUR). Answer as a compact table.",
      "q.device":
        "Full specifications of {0}. Include: RAM, storage (ROM), processor/chipset, display size and type, " +
        "battery capacity, cameras, launch date, operating system and latest software version, " +
        "current price in Germany (EUR, new and used) and price in Nepal (NPR). Answer as a compact spec table.",
      "q.adTitle": "(ad title: \"{0}\")",
    },
  };

  const t = (key, ...args) => {
    const s = (STRINGS[state.lang] || STRINGS.de)[key] ?? STRINGS.de[key] ?? key;
    return s.replace(/\{(\d+)\}/g, (_, i) => args[i] ?? "");
  };
  const locale = () => (state.lang === "en" ? "en-GB" : "de-DE");

  Object.assign(K, { t, LANGS, locale });
})();
