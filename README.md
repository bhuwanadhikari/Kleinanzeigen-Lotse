# Kleinanzeigen-Lotse

[![Website](https://img.shields.io/badge/website-GitHub%20Pages-326916)](https://bhuwanadhikari.com.np/Kleinanzeigen-Lotse/)

**🌐 Website: https://bhuwanadhikari.com.np/Kleinanzeigen-Lotse/**

**🧩 [Add to Chrome – Chrome Web Store](https://chromewebstore.google.com/detail/kleinanzeigen-lotse/mjangmfbpimdegponbdihgaicjhcnlon)** · **▶️ [Watch the demo video](https://www.youtube.com/watch?v=4APPx1uPkSc)**

A browser extension that adds a handy panel next to every ad on [kleinanzeigen.de](https://www.kleinanzeigen.de): the route to the item, product specs, and your recently viewed ads.

*Deutsch: Eine Browser-Erweiterung, die neben jeder Anzeige auf kleinanzeigen.de ein Panel mit Route, Produktdaten und Verlauf einblendet.*

## Features

- **Route** – enter your address or postal code once and see the Google Maps route to the item by car, public transport, on foot or by bike.
- **Product data** – for phones, laptops, tablets and more, the "Produktdaten" tab shows specs from Brave's AI search, so you can judge whether the price is fair.
- **Recently viewed** – every ad you open is remembered; ads you have written to are marked.
- **Messages** – the panel also works inside conversations and adds a quick "Nachrichten" icon to the header.
- Ads open in a new tab from search results, so you never lose your list.
- Available in German (default) and English.

## Privacy

No account, no tracking, no server. Everything is stored locally in your browser. Your start address goes only to Google Maps, and the ad title only to Brave/Google to look up specs, exactly as if you had searched yourself. See [PRIVACY.md](PRIVACY.md).

## Install

**Recommended:** [install from the Chrome Web Store](https://chromewebstore.google.com/detail/kleinanzeigen-lotse/mjangmfbpimdegponbdihgaicjhcnlon) (works in Chrome, Brave and Edge, updates automatically).

### From source

1. Clone this repository.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select the project folder.
4. Open any ad on kleinanzeigen.de.

## Build a package

```sh
./build.sh
```

Creates `dist/kleinanzeigen-lotse-<version>.zip` (the Chrome Web Store upload package). Requires `node` and `zip`.

## Project layout

| Path | Purpose |
| --- | --- |
| `manifest.json` | Extension manifest (MV3) |
| `content.js`, `src/` | Content script: ad parsing, panel, views, i18n, storage |
| `panel.css` | Panel styles |
| `brave-frame.js`, `rules.json` | Embeds the Brave AI answer in the panel |
| `docs/` | Landing page served via GitHub Pages |
| `store/` | Chrome Web Store listing text and promo images |

## Disclaimer

Independent project, not affiliated with Kleinanzeigen, eBay, Google or Brave.
