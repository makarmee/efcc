# EFCC v1.1.0 — eFootball Card Creator

EFCC is a free, unofficial browser editor for creating custom football player cards. It was developed by Mahdi. [Developer profile](https://github.com/makarmee)

- Create Epic, Big Time, Show Time, and Highlight cards with compatible templates and frames.
- Add player details, a national flag or available club crest, and still PNG, JPEG, or WebP portraits.
- Open **Edit Player Image** for AI Background Removal, Eraser, Restore Brush, rectangular Crop, straight, circular, or elliptical Bottom Cut, Bottom Fade, and Flip Horizontal. Image edits preserve the original file. [Image editor](docs/image-editor.md)
- Place, scale, and rotate portraits using their visible bounds. The transformation fields show whole numbers and retain full precision internally.
- Undo and redo edits during the session. Auto Save stores the current project, original portraits, and image edits in IndexedDB for the same browser profile and site origin. EFCC v1.1 reads v1.0 projects. [Project persistence](docs/project-persistence.md)
- Export PNGs at 1×, 2×, or 3× and share them on supported browsers.

The app uses Next.js App Router, React, TypeScript, Tailwind CSS, and Lucide. Konva renders the card preview and exports, Zustand manages editor state, and IndexedDB stores the local project.

## Run locally

Use Node.js 22.18 or later and the pnpm version declared in `package.json`.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [the homepage](http://localhost:3000/) or [go straight to the editor](http://localhost:3000/editor).

| Route | Page |
| --- | --- |
| `/` | Home |
| `/editor` | Card Editor |
| `/about` | About |
| `/credits` | Credits & Licenses |
| `/privacy` | Privacy Policy |
| `/terms` | Terms of Use |
| `/help` | Illustrated guide and FAQ |

Choose a card style and enter the player details. Pick a club crest or national flag. Add a portrait and select its pencil button to edit it. Select **Export** to download the PNG. [Editor workflow](docs/editor-ui.md)

The Card, Player, Team, Images, and Text tabs sit above the settings panel. On desktop the settings scroll beneath the tabs, and on mobile the tabs sit below the preview. The image editor has one toolbar on desktop and two stacked rows on mobile. The advanced image editor loads when opened, and the AI model loads when you request removal. The club catalog loads for club search or when restoring a card that uses an imported club. The preview can use smaller artwork at suitable display sizes. PNG export uses the original card artwork. [Release notes](CHANGELOG.md) · [Performance audit](docs/performance-v1.1.md)

## Production configuration

Set `EFCC_SITE_URL` in the production build and runtime environments to the final public HTTPS origin, with no path, query, fragment, or credentials. Next.js uses it for canonical URLs and social images. The seven-page sitemap and indexing directives require a production build with that origin and `EFCC_LOCAL_CLUBS=0`. Other builds serve `noindex, nofollow`, a crawl-disallowing `robots.txt`, and an empty sitemap. Clear the release items below before setting the final public origin.

Development and production builds use the same 4,245-club pack under `assets/club-crests/`. Set `EFCC_LOCAL_CLUBS=0` at build and start for a fixtures-only build with national flags. Keep the crest pack out of publicly distributed artifacts until its artwork is cleared. [Crest pack](docs/club-catalog.md)

Use a Node.js deployment that supports the Next.js image optimizer and serve the public origin over HTTPS. If you use a CDN, preserve Next.js cache headers and request variants and purge cached pages when publishing a build. For a local production preview, build and start the server on loopback.

Serve the model and runtime files under `public/ai/` on the same origin. The browser requests these files when you use AI Background Removal and processes the portrait locally. Keep the Help originals and WebP previews, the content-hashed files in `public/preview-art/`, and all cleared card originals and fonts in the deployment artifact. [Bundled AI notices](public/ai/NOTICE.txt)

```sh
pnpm build
pnpm start --hostname 127.0.0.1 --port 3000
```

Before public release, close the existing artwork, font, and policy items in the release checklist. The repository bundles evaluation card artwork and fonts under `public/`. [Release readiness](docs/release-readiness.md) · [Asset inventory](docs/production-assets.md)

## Verify

```sh
pnpm test
python tests/club-import.test.py
pnpm lint
pnpm build
pnpm exec tsc --noEmit
git diff --check
```

The public site runs without accounts, analytics, or advertising. See the Credits & Licenses page for software notices and asset attribution.
