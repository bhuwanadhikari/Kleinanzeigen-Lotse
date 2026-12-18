# Privacy Policy – Kleinanzeigen-Lotse

_Last updated: 18 December 2026_

Kleinanzeigen-Lotse is a browser extension that adds a side panel to kleinanzeigen.de showing the route to an ad's location, product specs, and a list of recently viewed ads.

**The developer does not operate any server and does not collect, receive, or sell any of your data.** Everything the extension stores stays in your browser.

## Data stored on your device

Using Chrome's local extension storage (`chrome.storage.local`), the extension saves:

- Ads you open on kleinanzeigen.de (title, price, location, description, image link, category, posting date, view count) so you can find them again in the "recently viewed" list.
- Whether you have written to the seller of an ad.
- Your settings: the starting address or postal code you type for route planning, travel mode, language, and panel size/collapsed state.

This data never leaves your browser through the extension. You can delete it at any time by removing the extension.

## Data sent to third parties

When you use the panel, your browser loads the following services directly, as it would if you opened them yourself:

- **Google Maps** (maps.google.com) – the starting address you entered and the ad's location are sent to Google to draw the route. See Google's privacy policy.
- **Brave Search** (search.brave.com) – on the "Produktdaten / Product data" tab, a question containing the ad title (and brand/model, if present) is sent to Brave's AI search to fetch product specs. See Brave's privacy policy.
- **Google Search / AI Mode** – only if you click the "Google AI Mode" button, which opens a new tab with the same question.
- **kleinanzeigen.de** – to show a previously unseen ad in the panel (for example from a message conversation), the extension requests that ad's page from kleinanzeigen.de with your normal session, like your browser would.

The extension has no analytics, no telemetry, and no advertising.

## Permissions

- `storage` – save the data described above locally.
- `declarativeNetRequest` – remove the frame-blocking headers from Brave Search responses, only when Brave is embedded inside kleinanzeigen.de, so the specs can be shown in the panel.
- Access to `kleinanzeigen.de` – read the ad you are viewing and show the panel.
- Access to `search.brave.com` – display the embedded Brave answer and hide Brave's own header inside the panel.

## Contact

Questions: open an issue at <https://github.com/bhuwanadhikari/Kleinanzeigen-Lotse/issues>

## Disclaimer

Kleinanzeigen-Lotse is an independent project. It is not affiliated with, endorsed by, or sponsored by Kleinanzeigen, eBay, Google, or Brave.
