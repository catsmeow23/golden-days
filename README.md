# Golden Days

**Small choices. A golden life.** Golden Days is a mobile-first personal wellness journal with **The Indulgence List**: little luxuries, well earned.

Earn points through daily check-ins and optional sewing bonuses, then spend available points on personal indulgences. Create and edit items with custom point costs, optional prices, photos, shopping links, and descriptions. Redemptions are confirmed and saved with their date in your Indulged history; lifetime earned points and wellness history remain intact. Dollar prices are informational only and never set point costs.

## Privacy first

The public GitHub Pages site contains only the application source. Calendar entries, notes, optional bonus activity history, indulgences, redemption history, settings, and point balances are stored in the browser's local storage on the device where they are entered. They are not uploaded to a server, and there are no analytics or account services. Clearing browser data removes the local journal; use **Settings → Download full backup** to save a private JSON backup and **Restore backup** to load it later. Keep backup files private.

Data does not automatically sync between devices or browsers. Offline changes remain saved locally on the current device. The service worker caches the app shell for offline use after the site has been loaded once online.

## Use on iPhone

Open [Golden Days](https://catsmeow23.github.io/golden-days/) in Safari, tap **Share**, then **Add to Home Screen**. The app opens in a standalone window. Your journal remains on that iPhone/browser.

## Run locally

```sh
npm install
npm run dev
```

Build the static site with `npm run build`. GitHub Pages deploys the `main` branch automatically using the included Actions workflow. No paid services or API keys are required.
