# EFCC — eFootball Card Creator

EFCC is a free, unofficial browser editor for creating custom football player cards. It was developed by Mahdi. [Developer profile](https://github.com/makarmee)

- Create Epic, Big Time, Show Time, and Highlight cards with compatible templates and frames.
- Add player details, a national flag or available club crest, and transparent PNG portraits. Move, scale, rotate, flip, and crop portraits in the editor.
- Undo and redo edits. Auto Save stores the current project and its portraits in IndexedDB for the same browser profile and site origin.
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

Open the editor, choose a card style, and add a transparent PNG portrait and player details. Select a team mark and use **Export** to save the finished card. [Editor workflow](docs/editor-ui.md)

## Production configuration

Set `EFCC_SITE_URL` in the production build and runtime environments to the final public HTTPS origin, with no path, query, fragment, or credentials. Next.js uses it for canonical URLs, social images, and the seven-page sitemap. An unset value serves `noindex, nofollow`, a crawl-disallowing `robots.txt`, and an empty sitemap. Development and crest evaluation builds use the same crawler directives.

Development and production builds use the same 4,245-club pack under `assets/club-crests/`. Set `EFCC_LOCAL_CLUBS=0` at build and start for a fixtures-only build with national flags. Keep the crest pack out of publicly distributed artifacts until its artwork is cleared. [Crest pack](docs/club-catalog.md)

Use a Node.js deployment that supports the Next.js image optimizer and serve the public origin over HTTPS. If you use a CDN, preserve Next.js cache headers and request variants and purge cached pages when publishing a build. For a local production preview, build and start the server on loopback.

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
