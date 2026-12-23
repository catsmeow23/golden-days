# Golden Days

**Small choices. A golden life.** Golden Days is a mobile-first personal wellness and rewards journal.

## Privacy first

The public GitHub Pages site contains only the application source. Calendar entries, notes, optional bonus activity history, reward history, settings, and balances are stored in the browser's local storage on the device where they are entered. They are not uploaded to a server, and there are no analytics or account services. Clearing browser data removes the local journal; use **Settings → Download full backup** to save a private JSON backup and **Restore backup** to load it later. Keep backup files private.

Data does not automatically sync between devices or browsers. Offline changes remain saved locally on the current device. The service worker caches the app shell for offline use after the site has been loaded once online.

## Use on iPhone

Open [Golden Days](https://catsmeow23.github.io/golden-days/) in Safari, tap **Share**, then **Add to Home Screen**. The app opens in a standalone window. Your journal remains on that iPhone/browser.

## Run locally

```sh
npm install
npm run dev
```

Build the static site with `npm run build`. GitHub Pages deploys the `main` branch automatically using the included Actions workflow. No paid services or API keys are required.
