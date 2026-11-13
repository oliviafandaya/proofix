# PROOFIX — The Right Product, The Right Proof

A mobile web app that scans cosmetic products and tells you whether they are **authentic**, **counterfeit**, or **not verifiable**. It is built from the PROOFIX Figma prototype (login → onboarding → scan → result → history → settings).

No build step and nothing to install. It's plain HTML, CSS and JavaScript, so you can host it on GitHub Pages for free.

---

## Why the original didn't scan

The Figma file is a click-through prototype, not an app. The camera button on the home screen has no link, and the "scanning" and "Authentic Product" screens are static pictures. There was no code to read a camera, decode a barcode or check authenticity. This project adds all three.

## What works now

| Feature | How |
|---|---|
| **Live camera scanning** | Reads EAN-13, EAN-8, UPC-A/E, QR, Data Matrix and Code 128 with [html5-qrcode](https://github.com/mebjas/html5-qrcode). Uses the phone's native detector when it has one (Android/Chrome) and ZXing otherwise (iPhone, Firefox). Has a flashlight toggle on supported phones. |
| **Scan from photo** | Upload a picture of the barcode instead. |
| **Type the code** | For damaged barcodes or no camera. |
| **Authenticity verdict** | See "How the check works" below. |
| **Accounts** | Firebase: email/password with verification email, Google sign-in, password reset, log out, delete account. Falls back to on-device accounts if Firebase is turned off. |
| **History** | Every scan is saved to your account (Firestore) and on the device, so it follows you across phones and still works offline. |
| **Community reports** | Reports are stored in Firestore. Anyone scanning the same product sees how many people reported it. |
| **Copied-code detection** | A signed code belongs to one pack. If 4+ different accounts scan the same serial it's flagged as a possible copy, at 10+ as counterfeit (thresholds in `js/config.js`). |
| **Product photos** | Results show the product photo from Open Beauty Facts when it has one. |
| **Offline** | A service worker keeps the app and the product registry available offline. |
| **Settings** | Dark mode, personal info, email verification, counterfeit alerts, privacy policy, help with in-app feedback, about. |
| **Installable** | Add to Home Screen from the browser (web app manifest). |

## How the check works

A barcode alone **cannot** prove a product is genuine, because counterfeiters copy barcodes. So PROOFIX uses several checks, from strongest to weakest:

1. **Brand-signed QR code (strongest).** The brand prints a unique QR code on each pack (`PFX1.…`), digitally signed with the brand's private key (ECDSA P-256). The app checks the signature with the brand's public key.
   - Valid signature → **Authentic** (also shows serial, batch and expiry).
   - Invalid signature → **Counterfeit**. A forger can copy a code but can't create a new valid one.
2. **Registered barcode + batch code.** If the barcode is in the PROOFIX registry (`data/registry.json`), the app asks for the batch/lot code printed on the pack.
   - Known batch → **Authentic**.
   - Unknown batch → **Counterfeit**.
   - Batch reported as fake → **Counterfeit**.
   - Skipped → **Partly verified**.
3. **Counterfeit watch-list.** Barcodes known to be used on fakes → **Counterfeit**.
4. **Barcode maths.** An invalid GS1 check digit → **Counterfeit**. Real manufacturers never print one.
5. **Public database.** Barcodes not in the registry are looked up in [Open Beauty Facts](https://world.openbeautyfacts.org).
   - Found → **Not verified**: the product is real, but we can't prove this particular item is.
   - Not found anywhere → **Unknown product**, with a warning.

Expired products are flagged even when genuine.

> The products in `data/registry.json` are **fictional demo data**. Replace them with real products as brands join.

## Try it

Open `tools/test-codes.html` on a laptop, then scan the codes on screen with your phone. It has signed, forged, registered, watch-listed and broken codes, each giving a different result. You can also scan real products you own.

Demo batch codes: `A24980-SV` (authentic), `LD-0999X` (reported fake batch), `LD-1007` (genuine but expired).

## Put it online with GitHub Pages (free, about 5 minutes, nothing to install)

The camera only works on a secure `https://` address, so the app must be hosted. Opening `index.html` straight from your computer won't work either.

1. Sign in at <https://github.com> and click **New repository**. Name it `proofix`, choose **Public**, then **Create repository**.
2. On the new repo page, click **uploading an existing file**.
3. Drag in **everything inside this `proofix` folder**: `index.html`, `manifest.webmanifest`, `README.md`, and the `assets`, `css`, `data`, `js` and `tools` folders. Then click **Commit changes**.
4. Go to **Settings → Pages**. Under *Branch*, pick `main` and `/ (root)`, then click **Save**.
5. Wait about a minute. Your app is live at `https://<your-username>.github.io/proofix/`. Open it on your phone and allow camera access.

## Adding real products

Edit `data/registry.json`:

```json
{
  "gtin": "the 13-digit barcode number",
  "brand": "Brand name",
  "product": "Product name",
  "region": "Where it's sold",
  "image": "serum | cleanser | jar | lotion",
  "batches": [{ "code": "LOT123", "expiry": "2028-10" }],
  "flaggedBatches": [{ "code": "FAKE99", "reason": "Why it's flagged" }]
}
```

Add barcodes that fakes are known to use under `flaggedGtins`. To point the app at your own server instead, change `registryUrl` in `js/config.js`.

## Issuing signed QR codes for a brand

1. Generate a P-256 key pair for the brand. You can reuse the demo key (see below) for testing only.
2. Put the **public** key in `CONFIG.trustedKeys` in `js/config.js`.
3. The brand opens `tools/issue.html`, pastes its **private** key, fills in the product and batch, and gets printable QR codes with unique serial numbers. Signing happens in the browser and the key is never uploaded.

**Never** put a private key in the GitHub repository. The demo private key is stored separately in Google Drive (`PROOFIX — PRIVATE keys`).

## Firebase (accounts and cloud data)

The live app uses the Firebase project `proofix-9d4d1`. It needs **Authentication** (Email/Password + Google, with your site under Authorized domains) and a **Firestore database** with the rules in `firestore.rules` pasted into Firestore → Rules. Feedback from users appears in Firestore → `feedback`; reports in `reports`.

### Setting up your own Firebase project

Without Firebase, accounts are stored in the browser on each device. That's fine for a demo. For real users:

1. Create a project at <https://console.firebase.google.com>. Add a **Web app** and copy its config.
2. Under **Authentication → Sign-in method**, enable **Email/Password** and **Google**.
3. Under **Authentication → Settings → Authorized domains**, add `<your-username>.github.io`.
4. Paste the config into `firebase:` in `js/config.js`.

Sign-up, log-in, Google sign-in and password-reset emails then use Firebase automatically.

## Project structure

```
index.html            app shell
css/styles.css        design tokens (light + dark) and all styles
js/app.js             screens, navigation, scan flow
js/verify.js          authenticity engine (signature, registry, batch, checksum, watch-list, lookup)
js/scanner.js         camera and photo barcode reading
js/store.js           accounts, history, settings, reports (localStorage / Firebase)
js/ui.js              logo, icons, illustrations
js/config.js          keys, registry URL, community thresholds, Firebase config
sw.js                 offline support (service worker)
firestore.rules       Firestore security rules
data/registry.json    genuine products, batches and watch-list (demo data)
tools/test-codes.html printable test barcodes and QR codes
tools/issue.html      brand tool to issue signed QR codes
```

## Next steps for a production launch

- Move the product registry into Firestore with a brand dashboard, so brands can add batches without editing JSON.
- Add a moderation view for community reports.
- Partner with brands to print signed PROOFIX QR codes. That's what turns "Not verified" into a real authentic/counterfeit answer.
