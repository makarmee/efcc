# EFCC Phase 13.3

Card Configuration now shows card type, template, and compatible frame. The 28 current templates load from the new background intake. Template captions are visually hidden and radio options keep their accessible names, focus indicators, and selected state. Internal series resolve on template selection. Saved projects retain their IDs and data.

## Template counts

| Card type | Current gallery | Archived supplied | Development fixtures | Registry total |
| --- | ---: | ---: | ---: | ---: |
| Epic | 5 | 3 | 4 | 12 |
| Big Time | 11 | 3 | 1 | 15 |
| Show Time | 5 | 5 | 1 | 11 |
| Highlight | 7 | 0 | 1 | 8 |
| **Total** | **28** | **11** | **7** | **46** |

The first new Epic template is the default for new and reset drafts. An archived template is shown in the gallery when it belongs to the active saved project. The Lab still exposes development fixtures.

## Asset inventory

The [machine-readable inventory](phase-13.3-assets.json) lists all 189 files under `public/` with size and SHA-256. It records image dimensions, formats, alpha measurements, inclusive outer bounds, corner and center alpha, and pixel hashes for the new intake. It also records font family, weight, format, and character coverage. The 4,245 crests are in the separate local evaluation pack and use their existing [pack verification](club-catalog.md).

Of the 168 historical hashes, 125 match at the same paths, 31 match the current intake at other paths, and 10 are now verified copies in `public/assets/legacy-card-art/`. The two removed, previously unclassified World Class files were absent from the supplied intake and were unused by saved template IDs. No intake file was converted or modified. The three asset folders contain 53 supplied files.

### Backgrounds

The 28 backgrounds are opaque. PNG files with an alpha channel, `highlight2.png` and `showtime4.png`, also decode fully opaque. The filenames and matching original bytes establish the card-type associations. The backgrounds contain no visible five-star row or booster plaque usable as a frame layer. Some include decorative rims, typography, or branding, including the gold ornamental panel in `bigtime8.png` and event graphics in `epic5.jpg`.

| Filename | Card type | Dimensions | Aspect ratio | Format |
| --- | --- | ---: | --- | --- |
| `bigtime1.png` | big-time | 480 × 680 | 12:17 | png |
| `bigtime10.png` | big-time | 1055 × 1490 | 211:298 | png |
| `bigtime11.png` | big-time | 1055 × 1490 | 211:298 | png |
| `bigtime2.png` | big-time | 1088 × 1536 | 17:24 | png |
| `bigtime3.webp` | big-time | 240 × 344 | 30:43 | webp |
| `bigtime4.webp` | big-time | 240 × 344 | 30:43 | webp |
| `bigtime5.jpg` | big-time | 1300 × 1834 | 650:917 | jpeg |
| `bigtime6.webp` | big-time | 240 × 344 | 30:43 | webp |
| `bigtime7.jpg` | big-time | 864 × 1235 | 864:1235 | jpeg |
| `bigtime8.png` | big-time | 1088 × 1536 | 17:24 | png |
| `bigtime9.png` | big-time | 1055 × 1490 | 211:298 | png |
| `epic1.png` | epic | 1089 × 1536 | 363:512 | png |
| `epic2.png` | epic | 1089 × 1536 | 363:512 | png |
| `epic3.png` | epic | 1085 × 1536 | 1085:1536 | png |
| `epic4.webp` | epic | 240 × 344 | 30:43 | webp |
| `epic5.jpg` | epic | 2888 × 4096 | 361:512 | jpeg |
| `highight4.webp` | highlight | 240 × 340 | 12:17 | webp |
| `highlight1.jpg` | highlight | 240 × 340 | 12:17 | jpeg |
| `highlight2.png` | highlight | 240 × 340 | 12:17 | png |
| `highlight3.webp` | highlight | 240 × 340 | 12:17 | webp |
| `highlight5.webp` | highlight | 240 × 340 | 12:17 | webp |
| `highlight7.webp` | highlight | 240 × 340 | 12:17 | webp |
| `highlight8.webp` | highlight | 240 × 340 | 12:17 | webp |
| `showtime1 (1).webp` | show-time | 240 × 340 | 12:17 | webp |
| `showtime2.jpeg` | show-time | 2149 × 3048 | 2149:3048 | jpeg |
| `showtime3.png` | show-time | 1090 × 1536 | 545:768 | png |
| `showtime4.png` | show-time | 480 × 678 | 80:113 | png |
| `showtime5.webp` | show-time | 240 × 344 | 30:43 | webp |

### Frames

All nine supplied frames are PNGs at 1055 × 1490. Their centers are transparent and the nontransparent pixels span X 0–1054 and Y 0–1489. They fit proportionally and align to the bottom. The visible background and portrait clip follows the fitted frame rectangle.

| Group | Frame ID | File | Embedded stars | Embedded boosters |
| --- | --- | --- | ---: | --- |
| E · Epic and Big Time | `epic-frame-single-blue` | `epic_single_blue.png` | 5 | Single blue booster |
| E · Epic and Big Time | `epic-frame-blue-blue` | `epic_lime_blue_blue.png` | 5 | Two blue boosters |
| E · Epic and Big Time | `epic-frame-blue-orange` | `epic_lime_blue_orange.png` | 5 | Blue and orange boosters |
| E · Epic and Big Time | `epic-frame-blue-yellow` | `epic_lime_blue_yellow.png` | 5 | Blue and yellow boosters |
| S · Show Time | `show-time-frame-blue-blue` | `showtime_blue_blue.png` | 5 | Two blue boosters |
| S · Show Time | `show-time-frame-blue-orange` | `showtime_blue_orange.png` | 5 | Blue and orange boosters |
| S · Show Time | `show-time-frame-blue-yellow` | `showtime_blue_yellow.png` | 5 | Blue and yellow boosters |
| H · Highlight | `highlight-frame-plain` | `highlight.png` | 0 | No booster |
| H · Highlight | `highlight-frame-single-blue` | `highlight_single_blue.png` | 5 | Single blue booster |

The owner confirmed that Epic and Big Time share the gold-rim set. The plain Highlight frame uses a separate five-star decoration. The eight supplied booster frames already contain five stars, as do the four historical frames.

### Fonts

All 16 supplied font files are byte-identical to the old files and now live in `public/fonts/`. The approved assignments use the two faces listed as card text below. The other two faces are still available for local calibration.

| File stem | Family | Face | Weight | Formats | Role |
| --- | --- | --- | ---: | --- | --- |
| `eFootballSans-Bold` | eFootball Sans | Bold | 700 | EOT, TTF, WOFF, WOFF2 | Position, player name, Big Time date |
| `eFootballSans-Regular` | eFootball Sans | Regular | 400 | EOT, TTF, WOFF, WOFF2 | Local calibration |
| `eFootballSans-Light` | eFootball Sans | Light | 300 | EOT, TTF, WOFF, WOFF2 | Local calibration |
| `eFootballStencil-Regular` | eFootball Stencil | Regular | 400 | EOT, TTF, WOFF, WOFF2 | Rating |

## Template and frame matrix

E, S, and H refer to the ordered frame sets above. L contains the four historical frame IDs `supplied-frame-blue`, `supplied-frame-blue-blue`, `supplied-frame-blue-gold`, `supplied-frame-blue-orange`. “Gallery + saved L” means that those legacy pairs can reopen with their frame, while the editor offers the listed current choices for new edits. Saved-only templates retain their own compatible frames. The paths and internal series for every ID are in the [catalog](../src/domain/cards/supplied-artwork-catalog.mts).

| Card type | Template ID | Background | Canvas | Frame choices | Default | Availability |
| --- | --- | --- | ---: | --- | --- | --- |
| epic | `supplied-epic-art-1` | `epic1.png` | 480 × 680 | E | `epic-frame-single-blue` | Gallery |
| epic | `supplied-epic-art-2` | `epic2.png` | 480 × 680 | E | `epic-frame-single-blue` | Gallery |
| epic | `supplied-epic-art-3` | `epic3.png` | 480 × 680 | E | `epic-frame-single-blue` | Gallery |
| epic | `supplied-epic-24` | `epic4.webp` | 480 × 688 | E | `epic-frame-single-blue` | Gallery + saved L |
| epic | `supplied-epic-art-5` | `epic5.jpg` | 480 × 680 | E | `epic-frame-single-blue` | Gallery |
| big-time | `supplied-big-time-art-1` | `bigtime1.png` | 480 × 680 | E | `epic-frame-single-blue` | Gallery |
| big-time | `supplied-big-time-art-2` | `bigtime2.png` | 480 × 680 | E | `epic-frame-single-blue` | Gallery |
| big-time | `supplied-big-time-art-3` | `bigtime3.webp` | 480 × 688 | E | `epic-frame-single-blue` | Gallery |
| big-time | `supplied-big-time-25` | `bigtime4.webp` | 480 × 688 | E | `epic-frame-single-blue` | Gallery + saved L |
| big-time | `supplied-big-time-art-5` | `bigtime5.jpg` | 480 × 680 | E | `epic-frame-single-blue` | Gallery |
| big-time | `supplied-big-time-24` | `bigtime6.webp` | 480 × 688 | E | `epic-frame-single-blue` | Gallery + saved L |
| big-time | `supplied-big-time-art-7` | `bigtime7.jpg` | 480 × 688 | E | `epic-frame-single-blue` | Gallery |
| big-time | `supplied-big-time-art-8` | `bigtime8.png` | 480 × 680 | E | `epic-frame-single-blue` | Gallery |
| big-time | `supplied-big-time-art-9` | `bigtime9.png` | 480 × 680 | E | `epic-frame-single-blue` | Gallery |
| big-time | `supplied-big-time-art-10` | `bigtime10.png` | 480 × 680 | E | `epic-frame-single-blue` | Gallery |
| big-time | `supplied-big-time-art-11` | `bigtime11.png` | 480 × 680 | E | `epic-frame-single-blue` | Gallery |
| show-time | `supplied-show-time-25` | `showtime1 (1).webp` | 480 × 680 | S | `show-time-frame-blue-blue` | Gallery + saved L |
| show-time | `supplied-show-time-art-2` | `showtime2.jpeg` | 480 × 680 | S | `show-time-frame-blue-blue` | Gallery |
| show-time | `supplied-show-time-art-3` | `showtime3.png` | 480 × 680 | S | `show-time-frame-blue-blue` | Gallery |
| show-time | `supplied-show-time-art-4` | `showtime4.png` | 480 × 680 | S | `show-time-frame-blue-blue` | Gallery |
| show-time | `supplied-show-time-24` | `showtime5.webp` | 480 × 688 | S | `show-time-frame-blue-blue` | Gallery + saved L |
| highlight | `supplied-highlight-art-1` | `highlight1.jpg` | 480 × 680 | H | `highlight-frame-plain` | Gallery |
| highlight | `supplied-highlight-3` | `highlight2.png` | 480 × 680 | H | `highlight-frame-plain` | Gallery + saved L |
| highlight | `supplied-highlight-2` | `highlight3.webp` | 480 × 680 | H | `highlight-frame-plain` | Gallery + saved L |
| highlight | `supplied-highlight-art-4` | `highight4.webp` | 480 × 680 | H | `highlight-frame-plain` | Gallery |
| highlight | `supplied-highlight-1` | `highlight5.webp` | 480 × 680 | H | `highlight-frame-plain` | Gallery + saved L |
| highlight | `supplied-highlight-art-7` | `highlight7.webp` | 480 × 680 | H | `highlight-frame-plain` | Gallery |
| highlight | `supplied-highlight-art-8` | `highlight8.webp` | 480 × 680 | H | `highlight-frame-plain` | Gallery |
| epic | `supplied-epic-27` | `highlight7.webp` | 480 × 680 | L | `supplied-frame-blue` | Saved only |
| epic | `supplied-epic-25` | `epic4.webp` | 480 × 688 | L | `supplied-frame-blue` | Saved only |
| epic | `supplied-epic-26` | `epic26.webp` | 480 × 688 | L | `supplied-frame-blue` | Saved only |
| big-time | `supplied-big-time-26` | `bigtime26.webp` | 480 × 688 | L | `supplied-frame-blue` | Saved only |
| big-time | `supplied-big-time-27` | `bigtime27.webp` | 480 × 688 | L | `supplied-frame-blue` | Saved only |
| big-time | `supplied-big-time-world-cup-26` | `highight4.webp` | 480 × 680 | L | `supplied-frame-blue` | Saved only |
| show-time | `supplied-show-time-22` | `showtime22.webp` | 480 × 680 | L | `supplied-frame-blue` | Saved only |
| show-time | `supplied-show-time-23` | `showtime23.webp` | 480 × 688 | L | `supplied-frame-blue` | Saved only |
| show-time | `supplied-show-time-26` | `showtime26.webp` | 480 × 688 | L | `supplied-frame-blue` | Saved only |
| show-time | `supplied-show-time-27` | `highlight8.webp` | 480 × 680 | L | `supplied-frame-blue` | Saved only |
| show-time | `supplied-show-time-world-cup-26` | `highight4.webp` | 480 × 680 | L | `supplied-frame-blue` | Saved only |
| epic | `fixture-epic` | Development fixture | 480 × 678 | `fixture-frame-plain`, `fixture-frame-accent` | `fixture-frame-plain` | Saved only |
| big-time | `fixture-big-time` | Development fixture | 480 × 678 | `fixture-frame-plain`, `fixture-frame-accent` | `fixture-frame-plain` | Saved only |
| show-time | `fixture-show-time` | Development fixture | 480 × 678 | `fixture-frame-accent` | `fixture-frame-accent` | Saved only |
| highlight | `fixture-highlight` | Development fixture | 480 × 678 | `fixture-frame-stars` | `fixture-frame-stars` | Saved only |
| epic | `fixture-study-plain` | Development fixture | 480 × 678 | `fixture-frame-plain` | `fixture-frame-plain` | Saved only |
| epic | `fixture-study-accent` | Development fixture | 480 × 678 | `fixture-frame-accent` | `fixture-frame-accent` | Saved only |
| epic | `fixture-study-warm` | Development fixture | 640 × 904 | `fixture-frame-accent` | `fixture-frame-accent` | Saved only |

## Historical artwork mappings

These mappings use SHA-256 equality. The first eight historical templates in this table are active in the current gallery. The other exact matches continue to render in historical projects with their original types and frame rules. Six older backgrounds with no byte-identical counterpart remain in the archive.

| Historical template artwork | Current path under `public/backgrounds/` | Use |
| --- | --- | --- |
| `epic24.webp` | `epic4.webp` | Epic 24 in the gallery |
| `bigtime24.webp` | `bigtime6.webp` | Big Time 24 in the gallery |
| `bigtime25.webp` | `bigtime4.webp` | Big Time 25 in the gallery |
| `showtime24.webp` | `showtime5.webp` | Show Time 24 in the gallery |
| `showtime25.webp` | `showtime1 (1).webp` | Show Time 25 in the gallery |
| `highlight1.webp` | `highlight5.webp` | Highlight 1 in the gallery |
| `hightlight2.webp` | `highlight3.webp` | Highlight 2 in the gallery |
| `highlight3.png` | `highlight2.png` | Highlight 3 in the gallery |
| `epic25.webp` | `epic4.webp` | Saved Epic 25 duplicate |
| `epic27.webp` | `highlight7.webp` | Saved Epic 27 and current Highlight 7 |
| `bigtimeworldcup26.webp`, `showtimeworldcup26.webp` | `highight4.webp` | Both saved World Cup templates and current Highlight 4 |
| `showtime27.webp` | `highlight8.webp` | Saved Show Time 27 and current Highlight 8 |
| `ballondor25.webp`, `ballondor26.webp` | `bigtime3.webp` | Current Big Time Ballon d’Or series |

The original `bigtime26.webp`, `bigtime27.webp`, `epic26.webp`, `showtime22.webp`, `showtime23.webp`, and `showtime26.webp` are archived by filename. The four former `frameblue*.webp` files keep separate IDs in the archive, even though they share the same hash. The saved cards use their original dimensions and typography values.

## Unresolved associations and limits

All supplied card-type and frame associations are established. Numbered backgrounds use the named card type and preserve file identity. Specific seasonal or event associations for the numbered artwork remain unverified, except where an existing byte-identical source supplies that metadata. The high-resolution ring artwork in `bigtime5.jpg` and lightning artwork in `showtime2.jpeg` differ from the older files, so those earlier saved cards still use their archived versions. There is no new World Class artwork or requested card-type mapping.

Artwork, fonts, team crests, and embedded branding retain their local-evaluation status. No public deployment was performed. [Release readiness](release-readiness.md)

## Screenshots

The Card Configuration crops show the complete gallery panel. The before captures use the Phase 13.2 checkout at `cd74109` and its original artwork. Mobile browser checks ran at 390 × 844. The screenshots include the full scrollable gallery.

| Gallery | Desktop | Mobile |
| --- | --- | --- |
| Before Phase 13.3 | [Before](../build/phase-13.3/configuration-before.png) | [Before](../build/phase-13.3/configuration-mobile-before.png) |
| Epic | [After](../build/phase-13.3/configuration-after.png) | [After](../build/phase-13.3/configuration-mobile-after.png) |
| Big Time | [Gallery](../build/phase-13.3/gallery-big-time.png) | [Gallery](../build/phase-13.3/gallery-big-time-mobile.png) |
| Show Time | [Gallery](../build/phase-13.3/gallery-show-time.png) | [Gallery](../build/phase-13.3/gallery-show-time-mobile.png) |
| Highlight | [Gallery](../build/phase-13.3/gallery-highlight.png) | [Gallery](../build/phase-13.3/gallery-highlight-mobile.png) |

[Background contact sheet](../build/phase-13.3/backgrounds.png) · [Frame contact sheet](../build/phase-13.3/frames.png)

## Verification

| Check | Result |
| --- | --- |
| `pnpm test` | 178 passed |
| `python tests/club-import.test.py` | 3 passed |
| `pnpm exec tsc --noEmit` | Passed |
| `pnpm lint` | Passed |
| `pnpm build` | Passed with the local crest pack disabled |
| `git diff --check` | Passed |

- Edge exercised all four galleries on desktop and an emulated mobile viewport, verified the absence of the series selector and visible template captions, and confirmed that thumbnails have native radio semantics, accessible names, arrow-key navigation, visible selection, and consistent sizes.
- Edge selected the Big Time Ballon d’Or template by keyboard and resolved its internal series. The store tests cover frame preservation between Epic and Big Time, configured defaults for incompatible transitions, and rejection of unrelated frame IDs in actions and restored data.
- Edge downloaded 15 PNGs, three scales each for Epic, Big Time, Show Time, plain Highlight, and boosted Highlight. Every decoded export matched the live composition pixel for pixel. The samples covered both card heights and the Arsenal crest. France’s national flag was also verified in the live composition.
- The automated tests restored all 76 historical supplied template/frame pairs and the development fixture records. Edge reopened a version-1 IndexedDB record with its original template, frame, player text, typography, uploaded PNG, image transform and team. Undo and Redo restored edits after reopening.
- Browser checks were headless on Windows. Mobile verification used viewport emulation. Physical touch, a manual screen reader pass, and other browsers were outside this run.

[Browser results and PNG hashes](../build/phase-13.3/browser-results.json) · [Browser log](../build/phase-13.3/browser-regression.log) · [Automated test log](../build/phase-13.3/test.log)

The [browser regression](../tests/card-gallery.browser.cjs) runs against a local server with the club pack enabled and a fresh Edge profile with remote debugging. It accepts `EFCC_QA_URL` and `EFCC_QA_EDGE_PORT` and writes evidence under `build/phase-13.3/` by default.
