# EFCC visual fidelity

## Phase 13.3 artwork

The 28 current backgrounds use the calibrated 480 × 680 or 480 × 688 card geometry listed below. The renderer fits new backgrounds and 1055 × 1490 frames proportionally and aligns both to the bottom. The new frames draw at about 678 px high at 480 px wide. The visible artwork clip follows those bounds. Saved projects with historical frames use their original 1452 × 2048 artwork and clip.

The approved portrait fit, flag and crest slots, text positions, sizes, alignment, outlines, and shadows use the same coordinates and styles. Highlight’s plain frame draws five separate stars near the lower edge at X 166 and Y 645 on its 480 × 680 canvas. Its booster frame embeds all five stars. Preview and PNG generation use the same composition. [Phase 13.3 verification](phase-13.3.md)

## Phase 13.1.4 unified card layout

All 19 supplied templates use the calibrated Big Time rating, position, and team rectangles. The origin follows the bottom-aligned fitted frame. Each Y value is listed for 480 × 680 and 480 × 688, respectively.

| Field | X | Y | Width × height or text alignment | Default (edit range) |
| --- | ---: | ---: | --- | --- |
| Overall rating | 0 | 7 / 15 | 174 px, center X 87 | 95 px (86–105) |
| Position | 19 | 100 / 108 | 136 px, center X 87 | 51 px (46–56) |
| Flag slot | 43 | 170 / 178 | 88 × 88, native proportions and 1.5 px inset white border | |
| Crest slot | 36 | 165 / 173 | 100 × 100, contained with no added border | |
| Epic and Big Time name | 18 | 474 / 482 | 444 px, center X 240 | 54 px (49–59) |
| Show Time and Highlight name | 117 | 281 / 289 | 336 px run, fixed start, +90° top to bottom | 54 px (49–59) |
| Big Time date | 16 | 437 / 445 | 448 px, center X 240 | 35 px (32–39) |

The rating uses eFootball Stencil Regular 400. Position, name, and date use eFootball Sans Bold 700. All use white fill and a `#151515` outline. Outline widths are 2.5 px for the rating, 2 px for the position, 1.75 px for the name, and 1.4 px for the date. The `#101010` shadow has 55% opacity, 2.5 px blur, and offset (0, 1.5). Konva uses line height 1 and letter spacing 0. All sliders use whole logical pixels.

At 54 px, the leading and top edges of the Neymar Jr and Lamine Yamal glyphs moved one pixel each from the 48 px samples. After the +90° rotation, moving the anchor right by 1 px and up by 1 px keeps the visible starting edge in place. The 336 px run accommodates the measured 317 px Yamal glyph bounds at the default size. Text retains the fixed font size when the content exceeds its layout width. [Local font measurements](../build/phase-13.1.3/development-metrics/font-metrics.json)

Saved drafts can reopen and export with their previously accepted font sizes. This includes the former Show Time integer bands of 83–101, 45–55, and 43–53 px, alongside the older ranges. Individual resets and Reset All Font Sizes use the current template defaults.

All five Big Time configurations matched the captured baseline. All 30 baseline and updated PNG pairs matched byte for byte, covering a flag and a crest at 1×, 2×, and 3× for each template. [Four-card comparison](../build/phase-13.1.4/comparisons/four-card-comparison.png) · [Before and after for Epic, Show Time and Highlight](../build/phase-13.1.4/comparisons/before-and-after.png) · [Big Time comparison](../build/phase-13.1.4/comparisons/big-time-unchanged.png) · [Pixel verification](../build/phase-13.1.4/comparisons/big-time-regression.json)

The 1× contact sheet shows all 19 templates with the same sample text, flag, and portrait asset. The development Lab checks covered position and typography edits, validated JSON copying, reference overlays and guides, and IndexedDB isolation. Busy artwork and portrait placement can still affect contrast. Very long names can exceed their fixed layout width. [All 19 templates](../build/phase-13.1.4/comparisons/all-19-templates.png) · [Template Lab results](../build/phase-13.1.4/development-controls-v3/editor-regression.log)

Edge tested all 13 supported positions on each card type and verified 1×, 2×, and 3× preview-to-PNG parity at both canvas heights. It also exercised all 34 native flags, the fictional crest, the production Lab 404, and the persistence of a saved Show Time draft across reload, reset, and undo. Firefox 162 verified matching Show Time preview and export pixels at all three scales and both canvas heights. Both browsers ran headlessly. All 173 automated tests, TypeScript, lint, build, and whitespace checks passed. All 168 recorded asset hashes matched. [Edge production results](../build/phase-13.1.4/production-unified/editor-regression.log) · [Firefox results](../build/phase-13.1.4/firefox.log) · [Saved draft results](../build/phase-13.1.4/production-legacy/editor-regression.log) · [Asset verification](../build/phase-13.1.4/asset-preservation.json)

## Phase 13.1.3 reference calibration

All five supplied JPEGs were available locally and decoded at **480 × 678 px**. Show Time uses Neymar Jr and Lamine Yamal. Big Time uses Bruno Fernandes, Cristiano Ronaldo and Eden Hazard. Layouts apply to the supplied templates in those two families, including World Cup entries with their existing dimensions. The comparison templates exercise representative artwork at both canvas heights. They do not establish the original card's frame or series pairing. Epic and Highlight keep their prior typography and layout.

### Reference measurements

Boxes use **X, Y, width, height** in original JPEG pixels, with an exclusive right and bottom edge. The text values below measure visible light glyph fill. The measurement scanned near-white, low-chroma pixels within reviewed glyph regions and excluded tiny connected fragments. It excludes outlines and shadows. Team marks were estimated from their visible outer edges. Shadow and outline strengths remain visually estimated because JPEG compression and the busy artwork obscure their exact extents.

| Reference | Rating | Position | Team area, estimated | Name | Date |
| --- | --- | --- | --- | --- | --- |
| Neymar Jr | 16, 29, 137, 64 | 41, 114, 88, 34 | 37, 178, 99, 67 | 61, 284, 42, 209 | — |
| Lamine Yamal | 17, 25, 140, 66 | 39, 110, 98, 34 | 42, 180, 89, 62 | 70, 280, 35, 282 | — |
| Bruno Fernandes | 18, 25, 140, 66 | 39, 110, 95, 34 | 36, 163, 100, 98 | 48, 483, 386, 41 | 167, 443, 142, 28 |
| Cristiano Ronaldo | 18, 25, 142, 71 | 63, 109, 49, 36 | 42, 180, 89, 62 | 38, 485, 405, 39 | 161, 443, 158, 25 |
| Eden Hazard | 17, 26, 141, 70 | 36, 107, 98, 37 | 42, 180, 89, 62 | 98, 486, 284, 37 | 169, 444, 141, 24 |

The source box normalizes to `(x/480, y/678, width/480, height/678)`. Vertical positions project into the visible fitted frame of height `480 × 2048 / 1452` below the transparent inset. At canvas height `H`, the logical Y origin is `round(H − frameHeight + referenceY × frameHeight / 678)`. The viewport, screen zoom, and CSS do not enter that calculation. Both Show Time photographs read downward, with a fixed starting edge near Y 280. Big Time names and dates center near X 240. The reference rating is centered near X 87 across all five. The larger Bruno crest is represented by a separate contained crest slot. [Reference boxes and normalized values](../build/phase-13.1.3/reference-measurements.json)

### Calibrated template defaults

Coordinates below are **renderer box origins**, followed by the logical Y for **680 / 688** canvases. The white glyphs appear inside those boxes according to each font's measured metrics. Edge rendered the actual local Stencil and Sans faces using Konva at candidate whole-pixel sizes. Comparison used both white-glyph width and height. Bold 35 was retained for the Big Time date to match the visible weight, despite a smaller dimension-only residual for some lighter candidates. Padded dates retain the existing date format.

| Family and field | X, Y for 680 / 688 | Anchor and rotation | Face | Default (min–max), px |
| --- | --- | --- | --- | --- |
| Show Time rating | 0, 9 / 17 | Center X 87 within 174 px | eFootball Stencil Regular 400 | 92 (83–101) |
| Show Time position | 19, 103 / 111 | Center X 87 within 136 px | eFootball Sans Bold 700 | 50 (45–55) |
| Show Time name | 116, 282 / 290 | Fixed run start, +90°, run width 298 px | eFootball Sans Bold 700 | 48 (43–53) |
| Big Time rating | 0, 7 / 15 | Center X 87 within 174 px | eFootball Stencil Regular 400 | 95 (86–105) |
| Big Time position | 19, 100 / 108 | Center X 87 within 136 px | eFootball Sans Bold 700 | 51 (46–56) |
| Big Time name | 18, 474 / 482 | Center X 240 within 444 px | eFootball Sans Bold 700 | 54 (49–59) |
| Big Time date | 16, 437 / 445 | Center X 240 within 448 px | eFootball Sans Bold 700 | 35 (32–39) |

All seven Show Time templates use the Show Time rows and all five Big Time templates use the Big Time rows, selecting the Y column by their existing canvas height. New edit bands use nearest-integer 90% and 110% limits with a 1 px step. The rating stays at a fixed size for both two- and three-digit inputs. The text uses a `#151515` outline with widths 2.5 px (rating), 2 px (position), 1.75 px (name) and 1.4 px (date). The dark shadow uses `#101010`, 55% opacity, blur 2.5 px and offset (0, 1.5). [Local font raster measurements](../build/phase-13.1.3/development-metrics/font-metrics.json)

The flag slot on both families is **X 43, Y 170 / 178**, size 88 × 88 with center X 87. The Big Time crest slot is **X 36, Y 165 / 173**, size 100 × 100 with center X 86. It contain-fits the crest without a border or fill. The flag preserves its active intrinsic proportions and 1.5 px white inset border. This allows Belgium's 15:13 flag to be taller than the wide stylized flag in its reference. Prior Epic and Highlight team slots remain in place.

### Direct visual comparisons

Each sheet has the supplied reference, calibrated PNG, 50% blend aligned to the fitted frame and separate visible bounds. Portraits use the existing local synthetic artwork. Bruno's output uses the fictional crest. No reference portraits, frames or logos were imported into the catalog. [Previous and calibrated defaults](../build/phase-13.1.3/comparisons/before-and-after.png)

| Sample | Comparison sheet | Calibrated exports |
| --- | --- | --- |
| Neymar Jr | [Reference, output and overlay](../build/phase-13.1.3/comparisons/neymar.png) | [1×](../build/phase-13.1.3/development-calibration/neymar/supplied-show-time-22-lab-1x.png) · [2×](../build/phase-13.1.3/development-calibration/neymar/supplied-show-time-22-lab-2x.png) · [3×](../build/phase-13.1.3/development-calibration/neymar/supplied-show-time-22-lab-3x.png) |
| Lamine Yamal | [Reference, output and overlay](../build/phase-13.1.3/comparisons/yamal.png) | [1×](../build/phase-13.1.3/development-calibration/yamal/supplied-show-time-23-lab-1x.png) · [2×](../build/phase-13.1.3/development-calibration/yamal/supplied-show-time-23-lab-2x.png) · [3×](../build/phase-13.1.3/development-calibration/yamal/supplied-show-time-23-lab-3x.png) |
| Bruno Fernandes | [Reference, output and overlay](../build/phase-13.1.3/comparisons/bruno.png) | [1×](../build/phase-13.1.3/development-calibration/bruno/supplied-big-time-24-lab-1x.png) · [2×](../build/phase-13.1.3/development-calibration/bruno/supplied-big-time-24-lab-2x.png) · [3×](../build/phase-13.1.3/development-calibration/bruno/supplied-big-time-24-lab-3x.png) |
| Cristiano Ronaldo | [Reference, output and overlay](../build/phase-13.1.3/comparisons/ronaldo.png) | [1×](../build/phase-13.1.3/development-calibration/ronaldo/supplied-big-time-world-cup-26-lab-1x.png) · [2×](../build/phase-13.1.3/development-calibration/ronaldo/supplied-big-time-world-cup-26-lab-2x.png) · [3×](../build/phase-13.1.3/development-calibration/ronaldo/supplied-big-time-world-cup-26-lab-3x.png) |
| Eden Hazard | [Reference, output and overlay](../build/phase-13.1.3/comparisons/hazard.png) | [1×](../build/phase-13.1.3/development-calibration/hazard/supplied-big-time-27-lab-1x.png) · [2×](../build/phase-13.1.3/development-calibration/hazard/supplied-big-time-27-lab-2x.png) · [3×](../build/phase-13.1.3/development-calibration/hazard/supplied-big-time-27-lab-3x.png) |

Across ratings, positions and names, the projected output glyph origins differ from the references by at most **3 logical px horizontally** and **2.4 px vertically** in the sampled comparisons. Their visible sizes differ by at most **3 px in width** and **3.9 px in height**. The Bruno date is 13 px wider, with a leading zero from the existing formatter. Its fictional crest is 18.2 px narrower than the reference mark. The Belgium flag is 14.4 px taller than the estimated reference mark because the app keeps Belgium's native proportions. The Neymar flag is 11 px narrower than the estimated reference mark. See the linked per-field deltas for offsets and size differences. [Difference data](../build/phase-13.1.3/comparisons/differences.json)

### Saved projects and verification

New projects use the calibrated defaults. Explicit values from the previously accepted font-size ranges remain valid in loaded projects, history snapshots and exports. The editor labels a retained value outside the active range or step and displays its numeric value. Edits use the new whole-pixel range. Individual or all-field resets apply current defaults. Switching templates keeps the existing conflict flow if the target would require resetting a size. This policy leaves the stored record, portrait transforms and upload references intact. [Browser reload, reset and undo check](../build/phase-13.1.3/production-legacy-ui/editor-regression.log)

Edge verified all five Lab samples at 1×, 2× and 3× against the preview pixels. Enabling guides and a reference overlay left the 1× export bytes identical. The Lab loaded all 19 templates and left the existing IndexedDB record intact. The production regression covered both aspect ratios, desktop and mobile, all 13 positions, ratings 90–112, flags and a fictional crest. A 2× PNG remained byte-identical at 390 px under Dark theme and 150% preview zoom. The production Lab returned 404. Firefox 162 verified the vertical Show Time name, native Portugal flag and card alpha in a 2× production export. Physical devices and Safari remain unverified. [Edge Lab](../build/phase-13.1.3/development-calibration/editor-regression.log) · [Edge production](../build/phase-13.1.3/production-calibrated/editor-regression.log) · [Firefox](../build/phase-13.1.3/firefox.log)

All **172 tests**, TypeScript, lint, the production build and whitespace verification passed. The **134 earlier asset hashes** and **34 active native flag hashes** matched. The SRS, original artwork, asset paths and project IDs were preserved. [Automated tests](../build/phase-13.1.3/test-final.log) · [Asset hashes](../build/phase-13.1.3/asset-preservation.json)

## Prior rendering phases

Phase 13.1 corrects a measurable overflow in the supplied artwork and adds provisional Show Time and Big Time layouts from the written brief. It keeps the existing renderer, frame choices, stable identifiers, and saved project schema.

## Reference evidence

Phase 13.1.1 received all five reference images. Each JPEG measures **480 × 678 px** and shows its card edge to edge. The marks lie below the position text and share approximately the same horizontal center. Bounds below are visually estimated outer mark edges from the JPEGs. The files were used for inspection and were kept out of the shipped artwork.

| Reference | Team mark | Estimated bounds (X min–max, Y min–max) |
| --- | --- | --- |
| Neymar Jr, Show Time | Brazil flag | X 37–136, Y 178–245 |
| Bruno Fernandes, Big Time | Club crest | X 36–136, Y 163–261 |
| Lamine Yamal, Show Time | Spain flag | X 42–131, Y 180–242 |
| Cristiano Ronaldo, Big Time | Portugal flag | X 42–131, Y 180–242 |
| Eden Hazard, Big Time | Belgium flag | X 42–131, Y 180–242 |

Phase 13.1.1 uses these references for team placement. The references show rectangular flags. The square shape and 1.5 px outline follow the owner's explicit refinement. The club crest illustrates placement and is excluded from the asset catalog. Epic and Highlight use the reviewed shared team placement provisionally. Full-card comparison with the five references remains outside this team-slot refinement. [Production artwork inventory](production-assets.md)

## Measured overflow and clipping

The 19 registered background sources are fully opaque and sized exactly 240 × 340 or 240 × 344. Each matches its template's aspect ratio. The four frame files carry identical artwork and SHA-256 hashes. Their native size is 1452 × 2048. An alpha scan found frame pixels at X = 0 and X = 1451 on every row, including at alpha 254 or higher. The frame interior is deliberately open. [Source inventory and decoded alpha](../build/phase-12.1.1/report.md#3-frame-inventory-and-visible-details)

| Logical canvas | Fitted frame rectangle in logical px | Cause of visible strip |
| --- | --- | --- |
| 480 × 680 | X 0, Y 2.9752, W 480, H 677.0248 | The full-height opaque background extended roughly 3 px above the proportionally fitted bottom-aligned frame. |
| 480 × 688 | X 0, Y 10.9752, W 480, H 677.0248 | The same fit left roughly 11 px above the frame when the matching taller background filled its canvas. |

The rectangle follows the actual fitted frame each time a compatible frame is selected. The composition applies that mask to the background and the interactive or detached player-image group. The source artwork retains its aspect ratio and placement. Pixels outside the registered frame can remain transparent, and the open frame center still reveals both background and portraits. The frame and its embedded five stars and two booster-like emblems draw independently over the clipped artwork. This avoids treating the interior transparency as cutouts. The separate outer canvas clip still applies to the whole composition and can round its corners. [Shared renderer](../src/components/preview/card-composition.tsx)

The Lab can use the frame mask, select explicit artwork bounds with an optional radius, or return to the fixture-compatible unmasked setting. The pink dashed guide shows the artwork clip. Rectangular and rounded rectangular bounds cover the current evidence. Irregular path authoring remains open if a future frame requires it. No new mark, star, booster or logo layer was introduced.

## Provisional Show Time and Big Time layout

Coordinates are the top-left origins of the renderer's logical layout boxes before text rotation. They differ from tight ink bounds around actual glyphs.

| Element | Show Time | Big Time | Font, default and range |
| --- | --- | --- | --- |
| Rating | X 34, Y 34, left | Same | eFootball Stencil Regular 400, 64 px, 24–80 px |
| Position | X 34, Y 112, left | Same | eFootball Sans Bold 700, 28 px, 12–40 px |
| Name | X 30, Y 565, 286 px run centered and rotated −90°, reading from bottom to top | X 30, Y 525, horizontal, centered in 420 px | Show Time Sans Regular 400 and Big Time Sans Bold 700, 36 px, 16–50 px |
| Date | No date | X 30, Y 489, horizontal, centered in 420 px | eFootball Sans Bold 700, 22 px, 12–32 px |
| Team mark | X 43, Y 181 or 183, 88 × 88 px | Same | Native square flag or centered contained crest. |
| Portrait fit | 405 × 490 px, center X 240, Y 338 | Same, with multiple layers permitted | Fits the source proportionally in the box before stored transforms. |

The foreground is white. A `#151515` outline uses 1.5 px for rating, 1.25 px for name and 1 px for position and date. The `#101010` shadow uses opacity 0.55, blur 2.5 px and offset (0, 1.5). The rating retains the specialized local Stencil face. Sans Light remains available to the Lab. The original dates, formatting, supported card types and manual font ranges are preserved. Very long names can still require manual size adjustment.

## Phase 13.1.1 team slot

All 19 supplied templates use a left-edge anchor at X 43 (center X 87 on a 480 px canvas), width 88 and height 88. The brief's Y 180 on a 678 px reference normalizes to Y 181 for 480 × 680 and Y 183 for 480 × 688 after rounding. The position text ends above the slot. The Show Time name box begins at visual Y 279 after rotation, clearing the bottom border, which reaches at most Y 272.5. This is the sole typography layout adjustment in this phase. Big Time's lower text and the Epic and Highlight text layouts retain their previous positions. The fitted frame starts above the slot on both ratios, and portraits may sit behind it as before.

Phase 13.1.1 used square flags with a 1.5 logical px outside stroke. Phase 13.1.2 retains the team slot coordinates and uses the original-proportion flags and inset stroke described below. Crests remain contained with original transparency and no catalog border or backing fill. [Asset variants and workflow](team-assets.md)

Edge 150 on Windows compared preview and PNG pixels for all four supplied card types, both canvas ratios and all three scales. It exercised square Brazil, Portugal, Spain, and Belgium flags, the unbordered fictional crest, and team restoration and history. The development Lab loaded all 19 templates and the four frames and verified the separate flag/crest alignment and valid JSON. The default production Lab returned 404. Firefox 162 produced a 2× Show Time PNG with an 88 × 88 logical flag at (43, 181), a white border pixel and a transparent top inset. Both browsers ran headlessly. No physical-device checks were performed. [Edge production](../build/phase-13.1.1/production-team-slot/editor-regression.log) · [Edge Lab](../build/phase-13.1.1/development-team-slot/editor-regression.log) · [Firefox](../build/phase-13.1.1/firefox.log)

[Team slot before and after](../build/phase-13.1.1/team-slot-before-and-after.png) · [Decoded PNG checks](../build/phase-13.1.1/pixel-checks.json) · [Brazil 1×](../build/phase-13.1.1/production-team-slot/samples/brazil-big-time-1x.png) · [Portugal 3×](../build/phase-13.1.1/production-team-slot/samples/portugal-epic-3x.png) · [Spain 2×](../build/phase-13.1.1/production-team-slot/samples/spain-show-time-2x.png) · [Belgium 3×](../build/phase-13.1.1/production-team-slot/samples/belgium-highlight-3x.png) · [Fictional crest](../build/phase-13.1.1/production-team-slot/samples/fixture-club-epic-1x.png)

All **168 tests** passed, including all 165 prior tests with the intended border expectation updated. TypeScript, lint, production build and whitespace checks passed. All **100 original recorded files** and **34 new square SVGs** matched their hashes. Team IDs, project records, clipping, frame IDs, rectangular SVGs and the SRS were preserved. The five references guide team positioning on Show Time and Big Time. Portrait-specific occlusion and exact team layout for other card families remain provisional. [Automated tests](../build/phase-13.1.1/test.log) · [Production build](../build/phase-13.1.1/build.log) · [Asset preservation](../build/phase-13.1.1/asset-preservation.json)

The larger Show Time and Big Time fit permits a tall portrait to run behind the name or date. Big Time supports overlap between existing independent layers. A saved layer retains its source, position, multiplier, rotation, flip and crop. The shared fit remains the base for its scale multiplier, so existing cards using these 12 templates can show larger portraits after reopening without any stored data change. Epic and Highlight retain the 332 × 356 fit and existing text styles.

## Calibration status of all 19 templates

All rows use the measured frame mask. References are needed for exact finished-card composition, intended frame pairings and nearby embedded marks.

| Family | Templates | Status |
| --- | --- | --- |
| Epic | Epic 24, 25, 26, 27 | Verified overflow correction. Existing type-specific composition retained. |
| Big Time | Big Time 24, 25, 26, 27, Big Time World Cup 26 | Provisional horizontal date and name, outlined white type, flag border and larger portrait fit. |
| Show Time | Show Time 22, 23, 24, 25, 26, 27, Show Time World Cup 26 | Provisional vertical name, outlined white type, flag border and larger portrait fit. |
| Highlight | Highlight 1, 2, 3 | Verified overflow correction. Existing type-specific composition retained. |

Ballon d’Or and World Class remain unclassified. The existing embedded branding and provisional rights status remain release concerns. [Release checklist](release-readiness.md)

## Phase 13.1.2 flag fit and border

The square appearance came from the shared asset resolver preferring the 512 × 512 variants. The renderer preserved the selected image proportions. The previous image and border met exactly at their edges as separate shapes. Subpixel antialiasing or slight alpha at the artwork edge could expose the card at that join. The inset stroke overlaps the edge to remove that seam.

The active native SVGs have 11 distinct ratios. The flag is contain-fitted and centered in the existing 88 × 88 slot. Space above and below a wide flag sits outside the border. For stroke width `s`, its path starts at `(flagX + s/2, flagY + s/2)` and uses size `(flagWidth − s, flagHeight − s)`. Konva centers the stroke on the path. The outer stroke bounds coincide with the flag bounds, and the interior stroke overlaps the edge without adding a fill or padding. [All 34 proportions and sources](team-assets.md#active-native-proportions)

The Lab shows the fitted flag in green, independently of the team-slot guide. Club crests retain their original proportions, transparency and alignment. Switzerland retains its native square proportions. Where multiple flag proportions exist, including for England, the manifest records the selected upstream variant. Team IDs, slot positions, clipping and the saved-project schema remain in place.

Edge 150 on Windows loaded all 34 active SVGs through the editor and checked intrinsic aspect ratios, slot centering and all four border edges. Representative live previews matched the exported PNG pixels across all four card types, both logical canvas ratios, and 1×, 2× and 3× exports. The old and new fictional crest exports are pixel-identical. Edge also verified the Lab guides and saved-project restoration. Firefox 162 decoded a 2× Portugal export with the 3:2 flag, white inset border and transparent card inset. Both browsers ran headlessly. Physical devices and other engines remain unverified. [Edge production](../build/phase-13.1.2/production-flags/editor-regression.log) · [Edge Lab](../build/phase-13.1.2/development-flags/editor-regression.log) · [Firefox](../build/phase-13.1.2/firefox.log)

[Flag before-and-after comparison](../build/phase-13.1.2/flag-before-and-after.png) · [Border pixel samples](../build/phase-13.1.2/pixel-checks.json) · [Brazil 3×](../build/phase-13.1.2/production-flags/samples/brazil-big-time-3x.png) · [Portugal 1×](../build/phase-13.1.2/production-flags/samples/portugal-epic-1x.png) · [Spain 2×](../build/phase-13.1.2/production-flags/samples/spain-show-time-2x.png) · [Belgium 3×](../build/phase-13.1.2/production-flags/samples/belgium-highlight-3x.png)

All **170 tests**, TypeScript, lint, production build and whitespace checks passed. The **134 prior asset hashes** still match, and the 34 native SVG hashes match their new manifest entries. The SRS is unchanged. [Automated tests](../build/phase-13.1.2/test.log) · [Asset preservation](../build/phase-13.1.2/asset-preservation.json)

## Phase 13.1 visual and browser evidence

- [Before-and-after comparison of all four card types](../build/phase-13.1/before-and-after.png) · [Decoded PNG pixel checks](../build/phase-13.1/pixel-comparison.json). The sampled 1× short cards have three fully transparent rows at the top and the tall Big Time card has eleven. Each card's bottom frame row and sampled flag interior match the previous output. The Show Time and Big Time border sample is opaque white.
- [Phase 13 Show Time PNG](../build/phase-13/production-variants/samples/portugal-show-time-1x.png) and [current Lab Show Time screenshot](../build/phase-13.1/development-fidelity/show-time-default.png).
- [Phase 13 Big Time PNG](../build/phase-13/production-variants/samples/brazil-big-time-1x.png) and [current Big Time Lab screenshot](../build/phase-13.1/development-fidelity/template-lab-big-time.png).
- [Rounded artwork mask screenshot](../build/phase-13.1/development-fidelity/show-time-rounded-probe.png) and [Lab tests](../build/phase-13.1/development-fidelity/editor-regression.log).
- Show Time Lab outputs at [1×](../build/phase-13.1/development-fidelity/samples/show-time-default/supplied-show-time-22-lab-1x.png), [2×](../build/phase-13.1/development-fidelity/samples/show-time-default/supplied-show-time-22-lab-2x.png), and [3×](../build/phase-13.1/development-fidelity/samples/show-time-default/supplied-show-time-22-lab-3x.png) matched the preview canvas pixels. The Lab also verified optional stroke and shadow, rounded artwork bounds, the flag and crest distinction, and export independence from guides and the local reference overlay.
- A [2× portrait clipping stress export](../build/phase-13.1/development-final/samples/show-time-portrait-overflow/supplied-show-time-22-lab-2x.png) used a 600 px fit height and moved the portrait center to Y = −35. The interior sample changed from background to portrait color, while the sample in the top inset had alpha zero. [Final Lab results](../build/phase-13.1/development-final/editor-regression.log)
- Production Edge 150.0.4078.99 on Windows verified pixel-identical preview/export for all four card types. It exercised ratings 90–112, all 13 positions, short and long names, six responsive widths, flags and a fictional crest, Undo/Redo, and saved transformed portraits. Big Time exports matched at [1×](../build/phase-13.1/production-final/samples/brazil-big-time-1x.png), [2×](../build/phase-13.1/production-final/samples/brazil-big-time-2x.png) and [3×](../build/phase-13.1/production-final/samples/brazil-big-time-3x.png), with a separate [two-portrait sample](../build/phase-13.1/production-final/samples/brazil-big-time-two-portraits-2x.png). The Lab returned HTTP 404 in production. [Edge results](../build/phase-13.1/production-final/editor-regression.log)
- Production Firefox 162.0 on Windows rendered a 960 × 1360 Show Time PNG with the transparent inset, white border and vertical name. The test decoded the generated export in the browser and intercepted the OS download prompt. Firefox development, physical devices and Apple browsers remain unverified. [Firefox results](../build/phase-13.1/firefox.log)

All **165 tests** passed, including the 162 prior tests with the catalog font expectation updated for the new Big Time assignments. TypeScript, lint, the production build and `git diff --check` passed. All **44 supplied artwork and font files**, **34 flags**, and **22 other baseline public files** matched their recorded hashes. The SRS and artwork paths are unchanged. [Test results](../build/phase-13.1/test.log) · [Build results](../build/phase-13.1/build-final.log) · [Hash results](../build/phase-13.1/asset-preservation.json)

## Implementation paths

- [Template validation](../src/domain/cards/template.mts), [supplied layouts](../src/domain/cards/supplied-artwork-catalog.mts), [preview geometry](../src/components/preview/preview-model.mts) and [shared composition](../src/components/preview/card-composition.tsx).
- [Editor canvas](../src/components/preview/card-canvas.tsx), [PNG preparation](../src/components/preview/prepare-card-export.mts) and [detached PNG renderer](../src/components/preview/render-card-png.tsx).
- [Lab controls](../src/components/template-lab/calibration-controls.tsx), [Lab preview](../src/components/template-lab/lab-preview.tsx), and [Lab sample data](../src/components/template-lab/template-lab.tsx).
- [Catalog and saved-project tests](../tests/supplied-artwork.test.mts) and [configuration regression tests](../tests/template-calibration.test.mts).
