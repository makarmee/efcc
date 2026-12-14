# EFCC Phase 13.5

EFCC now has a public site and a separate card editor. The public site uses a temporary EFCC wordmark and favicon, a responsive menu, a shared footer, and Light, Dark, and System themes. Public pages prerender as static content. Each page has a unique title and description, Open Graph metadata, and `noindex, nofollow` for local evaluation. The original SRS remains the baseline document for scope and traceability.

## Routes and screenshots

| Route | Page | Desktop at 1440 × 900 | Mobile at 390 × 844 |
| --- | --- | --- | --- |
| `/` | Home | [Viewport](../build/phase-13.5/screenshots/home-desktop-light.png) · [Full page](../build/phase-13.5/screenshots/home-desktop-full.png) | [Viewport](../build/phase-13.5/screenshots/home-mobile-light.png) · [Full page](../build/phase-13.5/screenshots/home-mobile-full.png) |
| `/editor` | Card Editor | [Viewport](../build/phase-13.5/screenshots/editor-desktop-light.png) | [Viewport](../build/phase-13.5/screenshots/editor-mobile-light.png) |
| `/about` | About | [Viewport](../build/phase-13.5/screenshots/about-desktop-light.png) | [Viewport](../build/phase-13.5/screenshots/about-mobile-light.png) |
| `/credits` | Credits & Licenses | [Viewport](../build/phase-13.5/screenshots/credits-desktop-light.png) | [Viewport](../build/phase-13.5/screenshots/credits-mobile-light.png) |
| `/privacy` | Privacy Policy | [Viewport](../build/phase-13.5/screenshots/privacy-desktop-light.png) | [Viewport](../build/phase-13.5/screenshots/privacy-mobile-light.png) |
| `/terms` | Terms of Use | [Viewport](../build/phase-13.5/screenshots/terms-desktop-light.png) | [Viewport](../build/phase-13.5/screenshots/terms-mobile-light.png) |
| `/help` | Illustrated Guide and FAQ | [Viewport](../build/phase-13.5/screenshots/help-desktop-light.png) · [Full page](../build/phase-13.5/screenshots/help-desktop-full.png) | [Viewport](../build/phase-13.5/screenshots/help-mobile-light.png) · [Full page](../build/phase-13.5/screenshots/help-mobile-full.png) |

[Desktop Home in Dark](../build/phase-13.5/screenshots/home-desktop-dark.png) · [Desktop editor in Dark](../build/phase-13.5/screenshots/editor-desktop-dark.png) · [Mobile Help in Dark](../build/phase-13.5/screenshots/help-mobile-dark.png) · [Open mobile menu in Light](../build/phase-13.5/screenshots/home-mobile-menu-light.png)

These files are local verification artifacts. The guide's six original fixture screenshots are included in the [public guide assets](../public/site/guide).

[Download all 22 verification screenshots](../build/phase-13.5/screenshots.zip)

## Removed routes and files

- `/prototype` now returns HTTP 404. Removed `src/app/prototype/` and its `page.tsx`, `prototype-loader.tsx`, `prototype-editor.tsx`, `card-model.ts`, `card-preview.tsx`, and `preview-files.ts`.
- `/template-lab` now returns HTTP 404. Removed `src/app/template-lab/page.tsx`, `template-lab-loader.tsx`, and the lab’s `calibration-controls.tsx`, `calibration-model.mts`, `lab-preview.tsx`, `template-lab.tsx`, and teal portrait. Moved the original amber test portrait into `tests/fixtures/`.
- Moved the editor entry to `src/app/editor/page.tsx` and removed the prototype navigation. The template registry, validation, composition layers, and export renderer continue to use the existing source data. Retired the lab-specific tests and retained the shared validation and rendering cases. [Source calibration workflow](template-calibration.md)

## Editor migration

The new editor link waits for the current save and queued changes. A failed save keeps the user in the editor with the draft and existing recovery controls. The project, portrait assets, and version 1 IndexedDB schema use the same website origin. The Edge check seeded a pre-move project record, opened it through Create Card, then edited the name, selected a flag, uploaded an original PNG, and changed the portrait transform. The edited project restored after returning through the homepage and again after a hard reload. The standard production editor shell remains separate from the site header and footer. [Editor UI](editor-ui.md) · [Project persistence](project-persistence.md) · [Edge evidence](../build/phase-13.5/edge-results.json)

The existing team browser exercised desktop and mobile selection, flag geometry, and save restoration on the local evaluation editor. All 24 PNGs across the four card types were pixel- and byte-identical to the Phase 13.4 baseline. Iran, Nepal, Great Britain, and Vatican City covered all three export scales. [PNG comparison](../build/phase-13.5/baseline-pixels.json)

## Privacy, terms, and artwork

The editor processes portraits and generates exports in the browser. IndexedDB stores the current project and the PNGs it references. Local Storage holds the theme preference. Downloads remain under browser and device control. Native sharing hands the generated file to the chosen app where supported. EFCC has no backend, accounts, analytics, or advertising integration. Hosting provider logs and retention settings are pending, and Privacy and Terms are drafts for pre-release review.

The landing-page showcase uses generated fictional players and an independent card treatment, and Help uses the actual editor with the original fictional fixture catalog and portrait. The homepage lists four card types, 220 flags, and up to 3× output from the source catalog and card rules. The local evaluation catalog contains 28 active supplied templates, nine frame files, 16 font files, and 4,245 club crests. The homepage does not advertise the restricted template, frame, font, or crest counts as public availability. The default production build keeps the real crest pack gated, and the public pages make no requests for evaluation artwork or club data. The supplied artwork and fonts under `public/` require release-package review before any public deployment. Credits provides pinned upstream source links and retained software and flag notices. [Asset inventory](production-assets.md) · [Release readiness](release-readiness.md)

The built-in image generation tool produced the 1200 × 800 WebP saved at `public/site/card-showcase.webp`. The guide images are full-size 1280 × 850 WebPs from the editor, with normal lazy loading and links for magnification. [Landing artwork](../public/site/card-showcase.webp)

<details>
<summary>Landing artwork generation prompt</summary>

```text
Use case: product-mockup. Asset: landscape hero graphic for EFCC, an independent football trading card creator. Make an original premium studio product photograph of three foil football collectible cards fanned slightly, upright in a dark near-black midnight navy sports studio. A central tall card fronts the other two; its full-bleed black-and-cyan graphic field has precise fine electric-blue keyline detailing, a single fluorescent yellow-green detail and an editorial waist-up action portrait of a fictional adult male footballer in a plain off-white jersey with no marks, focused pose. Side cards are slightly angled, one with aubergine and ultramarine graphic geometry and a different fictional adult athlete with a plain black kit, the other with burnt gold metallic geometry and a distant fictional player. Make realistic collectible objects, off-center spectators' arena-like strip lights and atmospheric cold cyan rim illumination, deep shadow on all four edges flowing to the studio background. Slight surface reflections, premium foil finish, tightly composed, fully visible silhouettes. Card shapes and their graphic systems should feel original and modern, with thin architectural geometric lines. Avoid any writing, text, numbers, flags, emblems, sport federation branding, team badges, watermarks, interface, famous people, eFootball/Konami logos, or imitation of any existing card asset. This is only the artwork on the right side of a web page, no type over or around the composition.
```

</details>

## Performance and accessibility

Cold-cache Edge desktop sample with a local production server. Byte counts use the browser's transferred size and include response overhead. The samples show local behavior. Performance on user devices and networks will vary.

| Page | HTML | JavaScript | CSS | Images loaded | First contentful paint | Load |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Home | 8,220 B | 152,808 B | 11,183 B | 169,546 B | 436 ms | 333 ms |
| Help | 9,255 B | 152,808 B | 11,183 B | 61,942 B | 224 ms | 459 ms |

No editor bundle, Konva, large team catalog, or restricted asset request appeared on any public route. Navigation to the editor starts from user action. Sampled text contrast ranged from 5.91:1 for selected Light navigation to 17.12:1 for Dark body headings. Edge exercised keyboard navigation, focus after Escape, FAQ toggling, and reduced-motion preferences. [Browser timings and route checks](../build/phase-13.5/edge-results.json) · [Contrast samples](../build/phase-13.5/contrast.json)

## Verification

- `pnpm test` passed 181 tests, including pending autosave and failed-save navigation.
- `python tests/club-import.test.py` passed three tests.
- `pnpm exec tsc --noEmit`, `pnpm lint`, `pnpm build`, and `git diff --check` passed.
- Edge 150 verified the seven routes, two removed route responses, public assets and metadata, keyboard navigation, FAQ, saved-project restoration, and width checks at 320, 390, and 1440 px. Its gallery regression also exercised keyboard radio navigation, selected-state accessible names, session Undo and Redo, and 15 preview-to-export pixel comparisons. [Site results](../build/phase-13.5/edge-results.json) · [Gallery run](../build/phase-13.5/edge-card-gallery.log)
- Firefox 162 verified all seven routes, the removed pages, layout at all three widths, keyboard menu and FAQ controls, the shared theme, and restoration after leaving the editor. [Firefox results](../build/phase-13.5/firefox-results.json)

## Release blockers

Confirm rights to host and redistribute supplied artwork and fonts, review embedded branding and national flag use, and approve or replace the crest artwork. Prepare a production asset package with only cleared files. Complete legal review and confirm hosting, log retention, and the production domain before publishing the privacy policy, terms, canonical URLs, sitemap, and launch robots policy. Production distribution, physical-device QA, and a full assistive-technology audit remain release tasks. [Release readiness](release-readiness.md)
