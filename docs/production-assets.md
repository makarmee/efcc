# EFCC supplied artwork

Phase 12.1.2 integrates owner-supplied artwork for local verification. **Provisional artwork** identifies these cards in Live Preview. The catalog contains 19 supplied templates and four independently replaceable frames. All 44 supplied source files stay at their original paths. Technical integration and redistribution approval are separate decisions. [Catalog](../src/domain/cards/supplied-artwork-catalog.mts) · [Inspection report](../build/phase-12.1.1/report.md)

## Backgrounds, series and dimensions

Paths in the table are relative to `public/backgrounds/`. A canvas of **480 × 680** uses the original 240 × 340 aspect ratio, and **480 × 688** uses the original 240 × 344 ratio. Both axes scale equally. Backgrounds fill the canvas, and the supplied files are opaque. Labels follow the supplied filenames and use descriptive series groupings. Confirm the numbered labels and the two World Cup classifications against the owner's references before publishing. [Inspection measurements](../build/phase-12.1.1/measurements.json)

| Card type and series ID | Template ID | Background asset ID | Filename | Logical dimensions |
|---|---|---|---|---|
| Epic · `supplied-epic` | `supplied-epic-27` | `background-epic-27` | `epic27.webp` | 480 × 680 |
| Epic · `supplied-epic` | `supplied-epic-24` | `background-epic-24` | `epic24.webp` | 480 × 688 |
| Epic · `supplied-epic` | `supplied-epic-25` | `background-epic-25` | `epic25.webp` | 480 × 688 |
| Epic · `supplied-epic` | `supplied-epic-26` | `background-epic-26` | `epic26.webp` | 480 × 688 |
| Big Time · `supplied-big-time` | `supplied-big-time-24` | `background-big-time-24` | `bigtime24.webp` | 480 × 688 |
| Big Time · `supplied-big-time` | `supplied-big-time-25` | `background-big-time-25` | `bigtime25.webp` | 480 × 688 |
| Big Time · `supplied-big-time` | `supplied-big-time-26` | `background-big-time-26` | `bigtime26.webp` | 480 × 688 |
| Big Time · `supplied-big-time` | `supplied-big-time-27` | `background-big-time-27` | `bigtime27.webp` | 480 × 688 |
| Big Time · `supplied-big-time-world-cup` | `supplied-big-time-world-cup-26` | `background-big-time-world-cup-26` | `bigtimeworldcup26.webp` | 480 × 680 |
| Show Time · `supplied-show-time` | `supplied-show-time-22` | `background-show-time-22` | `showtime22.webp` | 480 × 680 |
| Show Time · `supplied-show-time` | `supplied-show-time-23` | `background-show-time-23` | `showtime23.webp` | 480 × 688 |
| Show Time · `supplied-show-time` | `supplied-show-time-24` | `background-show-time-24` | `showtime24.webp` | 480 × 688 |
| Show Time · `supplied-show-time` | `supplied-show-time-25` | `background-show-time-25` | `showtime25.webp` | 480 × 680 |
| Show Time · `supplied-show-time` | `supplied-show-time-26` | `background-show-time-26` | `showtime26.webp` | 480 × 688 |
| Show Time · `supplied-show-time` | `supplied-show-time-27` | `background-show-time-27` | `showtime27.webp` | 480 × 680 |
| Show Time · `supplied-show-time-world-cup` | `supplied-show-time-world-cup-26` | `background-show-time-world-cup-26` | `showtimeworldcup26.webp` | 480 × 680 |
| Highlight · `supplied-highlight` | `supplied-highlight-1` | `background-highlight-1` | `highlight1.webp` | 480 × 680 |
| Highlight · `supplied-highlight` | `supplied-highlight-2` | `background-highlight-2` | `hightlight2.webp` | 480 × 680 |
| Highlight · `supplied-highlight` | `supplied-highlight-3` | `background-highlight-3` | `highlight3.png` | 480 × 680 |

The Epic 24/25, Big Time 26/27, and Big Time/Show Time World Cup pairs have identical bytes. Each points to its own path and retains its own template and background IDs. `ballondor25.webp`, `ballondor26.webp`, `worldclass26.webp`, and `worldclass27.webp` remain present and outside the gallery pending an owner-approved mapping to an existing card type and series. The Ballon d'Or pair is 240 × 344 and the World Class pair is 240 × 340. Both pairs also contain identical bytes. [Full image inventory](../build/phase-12.1.1/report.md#2-background-inventory-by-probable-card-type)

## Independent frames

| Frame ID | Asset ID | File in `public/backgrounds/` | Display label |
|---|---|---|---|
| `supplied-frame-blue` | `frame-art-blue` | `frameblue.webp` | Blue |
| `supplied-frame-blue-blue` | `frame-art-blue-blue` | `frameblueblue.webp` | Blue / Blue |
| `supplied-frame-blue-gold` | `frame-art-blue-gold` | `framebluegold.webp` | Blue / Gold |
| `supplied-frame-blue-orange` | `frame-art-blue-orange` | `frameblueorange.webp` | Blue / Orange |

All 19 supplied templates list all four frame IDs as **provisional local pairings**, with Blue as the default. The labels identify the replaceable files. Each thumbnail loads its own frame and shows transparency on a checkerboard. The four originals are temporarily byte-identical at 1452 × 2048. Each has five embedded stars and a lower plaque with cyan and gray booster-like emblems. Templates use embedded star mode and leave boosters in the frame artwork.

The frame fits proportionally inside a template-configured box and aligns to the bottom. The frame draws at approximately 480 × 677 logical px. The artwork clip follows that fitted rectangle, leaving a transparent inset of about 3 px on short templates and 11 px on tall templates. The order is background, player images, frame, team mark, rating, position, name, and date where applicable. A frame can override its position relative to player images. Fixture templates also support separate five-star art with frames that carry zero embedded stars. [Frame detail](../build/phase-12.1.1/frame-detail.png) · [Measured clipping](visual-fidelity.md#measured-overflow-and-clipping)

## Fonts and typography

The table below describes the earlier supplied configuration. From Phase 13.1.3, the seven Show Time templates use Stencil 92 px and Sans Bold 50 px for rating and position, with a 48 px top-to-bottom name. The five Big Time templates use Stencil 95 px and Sans Bold 51 px, 54 px and 35 px for position, name and date. Each calibrated field has a whole-pixel adjustment band around its measured default. Epic and Highlight retain their prior defaults. Frame and flag assets remain in their existing paths. [Reference measurements and exact coordinates](visual-fidelity.md#phase-1313-reference-calibration)

| Field | Internal family | Face and weight | Provisional default and range |
|---|---|---|---|
| Player name | eFootball Sans | Upright Regular 400 or Big Time Bold 700 | 36 px, 16–50 px |
| Overall rating | eFootball Stencil | Upright Regular 400 | 64 px, 24–80 px |
| Position | eFootball Sans | Upright Bold 700 | 28 px, 12–40 px |
| Big Time date | eFootball Sans | Upright Bold 700 | 22 px, 12–32 px |

Each face uses its unchanged file at the root of `public/`. The four stems are `eFootballSans-Regular`, `eFootballStencil-Regular`, `eFootballSans-Bold`, and `eFootballSans-Light`. Each uses `.woff2` first, then `.woff`, then `.ttf`. The four EOT originals and the supplied `stylesheet.css` remain present. The canvas loader supplies its own URLs and shares each loaded face between templates, preview and export. The browser only needs to load a fallback format if a preferred source is unavailable or unsupported. [Font specimens and source formats](../build/phase-12.1.1/report.md#5-font-inventory)

The measured face coverage includes Latin, Greek and Cyrillic. Names with other characters can use browser system fallback. The preview and Export dialog indicate this, and an unavailable configured face prevents PNG generation after all of its source choices fail. The preview redraws once the requested faces load. Output with system fallback can vary by installed fonts and platform. Size controls remain manual. Font assignments remain provisional pending approved finished references. [Template calibration](template-calibration.md)

### Epic 27 reference configuration

Epic 27 is the default for a new or reset draft. The logical canvas is **480 × 680**. The portrait fits a 332 × 356 box at anchor `(240, 338)`. The team slot is an 88 × 88 box at `(43, 181)`, beneath the rating at `(34, 34)` and position at `(40, 112)`. The name is centered in a 420 px box starting at `(30, 525)`. The three fields use `#fff8e9`. Epic uses the foreground frame and five embedded stars. The shorter portrait fit clears the name box at default placement. Show Time and Big Time have separate provisional name orientation, text effects and portrait fit. [Current team layout](visual-fidelity.md#phase-1311-team-slot)

## Existing projects and development fixtures

The main editor uses the combined catalog. Development series, templates, frame IDs and the development team catalog remain available. The version 1 IndexedDB record still stores the selected card type, series ID, template ID and frame ID, and resolves those through the catalog when it reopens. Existing fixture records reopen with their original composition and original player image Blobs. No migration, automatic substitution or IndexedDB deletion is needed. To choose a development card manually, select its series from the series menu. Unknown or invalid records still use the existing recovery flow. The `/prototype` retains its own fixtures and renderer. [Persistence](project-persistence.md) · [Template rules](template-system.md)

## Replacing artwork

1. Replace the approved local file at the exact path above. Preserve its asset ID and its template or frame ID. The four frame paths and duplicate background paths can be replaced independently. Reload the editor after replacement so its in-session artwork cache starts fresh.
2. Keep the aspect ratio and visual anchor points for a drop-in replacement. Higher-resolution backgrounds can use the same logical dimensions if their ratio and layout match. Compare preview and PNG output to check alignment. A higher export scale cannot restore missing source detail. [Export sizes](card-export.md)
3. If the ratio changes, revise template dimensions, portrait fit and anchor, team and text coordinates, and frame fit. Existing saved image transforms use logical coordinates. Review how previously saved projects look and use an explicit migration plan if coordinate preservation requires one.
4. If the star count or placement changes, revalidate compatible frames and choose a supported embedded or separate five-star mode. When booster placement, border overlap or wordmarks move, review the fit box, alignment, layer order and suspected SRS conflicts.
5. If replacing a font, confirm its true weight, names and coverage, then update the sources and measured Unicode range. Recheck fallback in the preview and export. Keep references on the same origin.

## Calibration and public release

- The transparent top inset follows the fitted frame and is larger on 480 × 688 cards. The frame rim, lower plaque, typography, and player and team positions need calibration against approved references. Bright backgrounds and embedded Show Time or Highlight lettering can compete with a light player name or with the player image. Portraits can obscure background lettering.
- Every supplied template currently displays the frame plaque with stylized e-like booster emblems. The two World Cup backgrounds also show a prominent stylized mark. The [SRS](srs.md#46-efootball-logo) excludes the eFootball logo. The owner must confirm whether these marks fall under that rule and provide an approved replacement where applicable. The original images were preserved.
- The supplied set has no verified redistribution grant in the inspection records. Confirm permissions for public hosting of card graphics and fonts and for distribution of generated cards, including applicable branding permissions. Files in `public/` are served directly by the host, even where a catalog entry is absent. Keep this provisional integration local until the release blockers are resolved. [Inspection rights findings](../build/phase-12.1.1/report.md)
- Team artwork includes 34 native square flags alongside the preserved 4:3 variants and fictional club and national team fixtures. Real club crests await asset-specific permission. Confirm the card classifications, frame pairings and intended artwork references before publication. [Team asset coverage and rights](team-assets.md)
