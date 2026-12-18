# Chrome Web Store listing – copy/paste

## Name
Kleinanzeigen-Lotse

## Summary (max 132 chars; same as manifest description)
Route to the item, product specs and your recently viewed ads – right next to every Kleinanzeigen ad.

## Category
Shopping

## Language
German (primary), English

## Detailed description (English)
Kleinanzeigen-Lotse adds a handy panel next to every ad on kleinanzeigen.de.

• Route: enter your address or postal code once and instantly see the Google Maps route to the item – by car, public transport, on foot or by bike.
• Product data: for phones, laptops, tablets and more, the "Produktdaten" tab shows the specs from Brave's AI search, so you can check whether the price is fair.
• Recently viewed: every ad you open is remembered, so you can come back and check the route later. Ads you have written to are marked.
• Messages: the panel also works inside your conversations and adds a quick "Nachrichten" icon to the header.
• Ads open in a new tab from search results, so you never lose your list.
• Available in German and English.

Privacy: no account, no tracking, no server. Everything is stored locally in your browser. Your start address goes only to Google Maps, and the ad title only to Brave/Google to look up specs – exactly as if you had searched yourself.

Independent project – not affiliated with Kleinanzeigen, eBay, Google or Brave.

## Detailed description (Deutsch)
Kleinanzeigen-Lotse blendet neben jeder Anzeige auf kleinanzeigen.de ein praktisches Panel ein.

• Route: Adresse oder Postleitzahl einmal eingeben und sofort die Google-Maps-Route zum Artikel sehen – mit Auto, ÖPNV, zu Fuß oder mit dem Fahrrad.
• Produktdaten: Bei Handys, Laptops, Tablets und mehr zeigt der Tab „Produktdaten“ die technischen Daten aus der KI-Suche von Brave – so erkennst du, ob der Preis passt.
• Zuletzt angesehen: Jede geöffnete Anzeige wird gemerkt, damit du die Route später in Ruhe prüfen kannst. Angeschriebene Anzeigen sind markiert.
• Nachrichten: Das Panel funktioniert auch in deinen Unterhaltungen und ergänzt ein „Nachrichten“-Symbol in der Kopfzeile.
• Anzeigen aus Suchergebnissen öffnen sich in einem neuen Tab, damit deine Liste erhalten bleibt.
• In Deutsch und Englisch verfügbar.

Datenschutz: kein Konto, kein Tracking, kein Server. Alles wird lokal in deinem Browser gespeichert. Deine Startadresse geht nur an Google Maps, der Anzeigentitel nur an Brave/Google für die Produktdaten – genau so, als hättest du selbst gesucht.

Unabhängiges Projekt – nicht mit Kleinanzeigen, eBay, Google oder Brave verbunden.

## Privacy practices tab

**Single purpose:**
Show a side panel on kleinanzeigen.de ads with the route to the item's location, product specs and a list of recently viewed ads.

**Permission justifications**
- storage: Saves recently viewed ads and the user's settings (start address, travel mode, language, panel size) locally in the browser.
- declarativeNetRequest: Removes the X-Frame-Options / Content-Security-Policy response headers from search.brave.com sub-frame responses, only when requested by a kleinanzeigen.de page, so the Brave AI answer can be shown inside the panel's iframe. The rule applies to nothing else.
- Host permission https://www.kleinanzeigen.de/*: Content script that reads the ad being viewed (title, price, location, description) and injects the panel.
- Host permission https://search.brave.com/*: Content script that hides Brave's own header inside the embedded frame, and allows the header rule above.

**Remote code:** No. All code is bundled in the extension.

**Data usage disclosures (tick):**
- "Website content" (ad text read from the page, stored locally and used to build the route/specs queries)
- "Personally identifiable information" is NOT collected by the developer. If you prefer to be conservative, also tick "Location" for the typed start address, since it is passed to Google Maps. Nothing is transmitted to the developer.
- Certify: not sold to third parties; not used for unrelated purposes; not used for creditworthiness/lending.

**Privacy policy URL:** host PRIVACY.md somewhere public (e.g. GitHub Pages or a public GitHub repo) and paste the URL.

## Assets
- Icon 128x128: icons/icon-128.png
- Small promo tile 440x280: store/promo-small-440x280.png
- Marquee 1400x560: store/promo-marquee-1400x560.png
- Screenshots (required, 1280x800 or 640x400, 1-5): take real ones – see README
