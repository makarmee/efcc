# EFCC — eFootball Card Creator

EFCC is a free, unofficial browser editor for creating custom football player cards. Choose a template and frame, add player details and a transparent PNG portrait, select a team mark, and export the finished card as a PNG. Your current project is saved in this browser. EFCC is developed by [Mahdi](https://github.com/makarmee).

## Run locally

Use Node.js 22.18 or later and the pnpm version declared in `package.json`.

```sh
pnpm install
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

The editor uses the same origin-scoped IndexedDB project and assets after its move to `/editor`. The rendering prototype and browser-based Template Lab have been retired. [Editor workflow](docs/editor-ui.md) · [Source template calibration](docs/template-calibration.md)

## Verify

```sh
pnpm test
python tests/club-import.test.py
pnpm lint
pnpm build
pnpm exec tsc --noEmit
git diff --check
```

The public site runs without accounts, analytics, or advertising. The supplied card artwork and fonts are for local evaluation pending a public rights decision. The standard production build excludes the real crest library from the editor. [Asset inventory](docs/production-assets.md) · [Crest pack](docs/club-catalog.md) · [Release readiness](docs/release-readiness.md) · [Phase 13.5](docs/phase-13.5.md)
