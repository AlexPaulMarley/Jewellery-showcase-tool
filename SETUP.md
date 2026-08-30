# Setup walkthrough

A step-by-step guide to running the Jewellery Showcase app locally, adding
your own ring models, and deploying it live on GitHub Pages for free.

If anything here doesn't work, jump to the [Troubleshooting](#troubleshooting)
section at the bottom.

---

## 1. What you need

- **Node.js 20 or newer** — check with `node -v`. If you don't have it,
  install the LTS build from <https://nodejs.org>.
- **Git** — to clone the repo and push changes. Check with `git --version`.
- **A phone** — to actually test the camera / try-on flow. Needs a modern
  Chrome or Safari.
- **A GitHub account** — only if you want to publish the app for free on
  GitHub Pages.
- **One or more `.glb` files** — the 3D models of your rings. You can export
  these from Blender, Rhino, ZBrush, Substance 3D Stager, or any modeller
  that supports glTF 2.0 binary.

You already have Node 22 and npm 11 on this machine, so you can jump straight
to step 2.

---

## 2. First-time setup (once per machine)

Open a terminal (Git Bash on Windows works well) in the project folder:

```bash
cd "C:/Users/APMar/A P Marley ltd/A P Marley Jewellery Repairs - Documents/programs/Jewellery hand tracking app"
```

Install dependencies:

```bash
npm install
```

That pulls down Next.js, React, three.js, MediaPipe, and the rest. It takes
a minute or two the first time and only needs to be run again when
`package.json` changes.

---

## 3. Run the app locally

The app uses the phone camera for QR scanning and the front-camera try-on.
Browsers **only allow camera access over HTTPS or `localhost`**, so you have
two options:

### Option A — desktop only (quickest sanity check)

```bash
npm run dev
```

Then open <http://localhost:3000>. You can click through the UI and view the
3D model on your PC, but any camera feature will ask your webcam for
permission. Good enough to confirm the code runs.

### Option B — phone + desktop over your Wi-Fi (recommended)

```bash
npm run dev:https
```

This starts Next.js in HTTPS mode using a self-signed certificate stored in
`certificates/`. Next.js will print something like:

```
- Local:        https://localhost:3000
- Network:      https://192.168.1.42:3000
```

On your **phone**, connected to the same Wi-Fi:

1. Open `https://192.168.1.42:3000` (use whatever "Network" URL Next printed).
2. Your phone will show a scary "connection is not private" warning because
   the certificate is self-signed. Tap **Advanced → Proceed** to continue.
3. The homepage should load. Tap **Scan QR code** and allow camera access.

> **On iPhone / Safari**: self-signed certs can be rejected outright. If you
> hit a wall, skip to Option C.

### Option C — tunnel through the internet (for iPhone or stubborn devices)

Install [ngrok](https://ngrok.com/) (free account is fine), then:

```bash
npm run dev            # regular HTTP dev server
# in a second terminal:
ngrok http 3000
```

ngrok prints a public HTTPS URL like `https://abc123.ngrok.app`. Open that
on your phone — real HTTPS, no certificate warnings, works on any device.

---

## 4. Add your own ring models

The repo ships with two placeholder products (`sku-001`, `sku-002`) but
**no actual `.glb` files** — `public/models/` is empty. Until you add
models, the 3D viewer will show a blank canvas and the try-on will fail.

### 4a. Drop your GLB files in

Export each ring as a `.glb` (glTF 2.0 binary) and copy it into:

```
public/models/
```

Use short, lower-case filenames, e.g. `ring-001.glb`, `solitaire.glb`.

**Modelling tips for try-on:**

- Model the ring so the **band lies in the XZ plane** with +Y pointing
  outward from the top of the finger. The tracker assumes this.
- Origin at the centre of the band hole.
- Keep the scale reasonable (the loader auto-normalises the longest side
  to 1 unit, so the exact scale isn't critical — just avoid ridiculous
  values).
- Save with compressed textures / Draco mesh compression if your rings
  are heavy — mobile browsers load `.glb` over the network.

### 4b. Edit `data/products.json`

Each entry is keyed by the SKU you'll embed in the QR code:

```json
{
  "sku-001": {
    "name": "Classic Solitaire",
    "description": "18k gold, brilliant-cut centre stone.",
    "glb": "/models/ring-001.glb",
    "tryOn": true,
    "ringAnchor": "base",
    "ringScaleK": 0.0025
  }
}
```

Field reference:

| field         | purpose                                                      |
| ------------- | ------------------------------------------------------------ |
| `name`        | Shown as the page title                                      |
| `description` | Shown under the title                                        |
| `glb`         | Path to the model file, **always starting with `/models/`**  |
| `tryOn`       | `true` to enable the WebAR try-on, `false` for view-only     |
| `ringAnchor`  | `"base"` (near the knuckle) or `"mid"` (further up)          |
| `ringScaleK`  | Tuning constant for on-screen size — start at `0.0025`       |

Add as many products as you like. Each one gets its own pre-rendered page at
`/product/<sku>` and `/try-on/<sku>`.

### 4c. Restart the dev server after editing products

The product pages are pre-rendered at build time. While `npm run dev` picks
up most changes instantly, adding a new SKU means a new static route — stop
the server (`Ctrl+C`) and restart it to be sure.

### 4d. Tune the `ringScaleK`

Hold your hand up to the camera on the try-on page. If the ring is tiny,
raise `ringScaleK` (try `0.003`, `0.0035`). If it's huge, lower it
(`0.002`, `0.0015`). You're adjusting how the on-screen finger thickness
maps to the model's world-size. Save the JSON, the dev server hot-reloads,
try again.

---

## 5. Try the full flow

1. `npm run dev:https`, open on your phone.
2. Homepage → **Sample product** → you should see the 3D ring, orbit with
   one finger, pinch to zoom.
3. Tap **Try it on** → allow camera access.
4. Hold your hand ~30 cm from the front camera, palm open, fingers spread.
   The ring should snap onto your ring finger and follow it.
5. Move your hand out of frame — within about 300 ms the ring hides.
6. Move it back — the ring reappears.

If step 4 fails, open the browser's DevTools (remote debug a phone from
Chrome desktop at `chrome://inspect`) and check the console for errors from
`HandTracker` or the GLB loader.

---

## 6. Generate QR codes

QR codes should encode a URL like:

```
https://your-deployed-site.example.com/product/sku-001/
```

Any free generator works — <https://www.qr-code-generator.com>,
<https://qrcode-monkey.com>, etc. Print them on hang tags, display cards,
shop-window stickers. When a customer scans, their phone goes straight to
the 3D viewer; no app install, no login.

> **Important**: use the full URL of your deployed site, **not**
> `localhost`. Customers won't be on your Wi-Fi.

---

## 7. Deploy for free to GitHub Pages

The repo already includes a workflow at `.github/workflows/deploy.yml` that
publishes the app automatically when you push to `main`. Here's how to turn
it on for the first time.

### 7a. Create the GitHub repo

If the project isn't on GitHub yet, create an empty repo on github.com
(don't add a README or .gitignore — this repo already has them), then push:

```bash
git remote add origin https://github.com/<your-username>/<repo-name>.git
git branch -M main
git push -u origin main
```

### 7b. Match the base path to your repo name

GitHub Pages project sites are served from
`https://<user>.github.io/<repo>/`. That `/<repo>/` prefix is called the
"base path" and the app has to be built knowing about it, otherwise
asset and route URLs will point at the wrong place.

Open `.github/workflows/deploy.yml` and find:

```yaml
NEXT_PUBLIC_BASE_PATH: /jewellery-showcase-tool
```

Change the value to match your repo name exactly — with the leading slash,
no trailing slash. If your repo is called `marley-ring-showcase`, make it:

```yaml
NEXT_PUBLIC_BASE_PATH: /marley-ring-showcase
```

Commit and push.

### 7c. Enable Pages in the repo settings

On github.com, go to the repo → **Settings → Pages** → under **Source**,
pick **GitHub Actions**. (Not "Deploy from a branch" — the workflow handles
it.)

### 7d. Run the workflow

Push any commit to `main`, or on github.com go to **Actions → Deploy to
GitHub Pages → Run workflow**. The first run takes about a minute. When
it finishes you'll see the deployment URL on the Actions run page, e.g.
`https://<your-username>.github.io/<repo-name>/`.

### 7e. Hit the deployed URLs

Your product pages are now live at:

```
https://<your-username>.github.io/<repo-name>/product/sku-001/
https://<your-username>.github.io/<repo-name>/try-on/sku-001/
```

Embed those in QR codes and you're done.

---

## 8. Everyday workflow (after the first deploy)

Once step 7 is done once, your everyday loop is:

```bash
# edit data/products.json, drop new .glb under public/models/
git add data/products.json public/models/new-ring.glb
git commit -m "Add Product 2026 Collection"
git push
```

The Actions workflow rebuilds and redeploys within about a minute. No
manual steps.

---

## Troubleshooting

### "Camera permission was denied"

iOS and Android won't let the camera run on plain HTTP (except on
`localhost`). Use `npm run dev:https`, ngrok, or the live GitHub Pages
URL. If you already granted permission and still see this error, clear
the site's camera permission in the browser settings and reload.

### The 3D viewer is blank

The GLB file path is wrong or the file isn't in `public/models/`. Check
the browser DevTools Network tab — you'll see a 404 on the missing
`.glb`. The `glb` field in `products.json` must start with `/models/`
and match the filename exactly (Linux/Pages is case-sensitive; Windows
locally is not).

### The ring doesn't appear on my finger

- Are you on the try-on page (not the product viewer)?
- Is the **front** camera permission granted (not the rear)?
- Is your hand at least 30 cm from the camera with good lighting?
- Check the DevTools console — if you see "HandLandmarker GPU delegate
  failed", the code falls back to CPU automatically, which is slower but
  should still track.
- If the ring appears but is tiny or huge, tune `ringScaleK` in
  `products.json`.

### "connection is not private" on my phone

That's the self-signed HTTPS cert from `dev:https`. Tap **Advanced →
Proceed / Visit site**. This is just for local testing. On the deployed
GitHub Pages URL there is no warning — Pages uses a real cert.

### Build fails in GitHub Actions with "Module not found" for a model

GLB files under `public/models/` are committed to the repo and deployed
as-is. If a build fails, make sure you actually committed the `.glb`
file (not just referenced it in `products.json`). Run `git status` to
check for untracked files.

### I renamed the repo and the deployed site is broken

Update `NEXT_PUBLIC_BASE_PATH` in `.github/workflows/deploy.yml` to the
new repo name, commit, push. The old site URL will stop working
immediately — re-generate any QR codes that pointed at the old URL.

### The app works on Android but not iPhone

Safari is stricter about camera access and WebGL. Make sure:

- You're on HTTPS (live GitHub Pages URL or ngrok, not the self-signed
  cert).
- iOS is on version 16 or newer.
- Low Power Mode is off — it throttles WebGL.

### I broke something and want to start over

```bash
git status              # see what's changed
git stash               # shelve local changes
# or, to throw local changes away:
# git checkout -- .
```

Nothing outside this folder is affected. Worst case, delete the
`node_modules/`, `.next/`, and `out/` folders and run `npm install`
again.

---

## Where each part of the code lives

For reference, if you ever want to dig in:

| thing                                 | file                         |
| ------------------------------------- | ---------------------------- |
| Product catalog                       | `data/products.json`         |
| 3D model files                        | `public/models/`             |
| Landing page                          | `app/page.tsx`               |
| QR scanner page                       | `app/scan/page.tsx`          |
| Product (3D viewer) page              | `app/product/[id]/page.tsx`  |
| Try-on page                           | `app/try-on/[id]/page.tsx`   |
| Hand-tracking pipeline                | `components/ArTryOn.tsx`     |
| MediaPipe wrapper                     | `components/HandTracker.ts`  |
| three.js ring overlay                 | `components/RingOverlay.ts`  |
| Smoothing filters                     | `components/LowPassFilter.ts`|
| Base-path helper for asset URLs       | `lib/basePath.ts`            |
| GitHub Pages deploy pipeline          | `.github/workflows/deploy.yml` |

You're done. Run `npm run dev:https` and go put a ring on.
