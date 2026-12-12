# EFCC Phase 13.1 visual fidelity

Phase 13.1 corrects a measurable overflow in the supplied artwork and adds provisional Show Time and Big Time layouts from the written brief. It keeps the existing renderer, frame choices, stable identifiers, and saved project schema.

## Reference evidence

The brief describes five completed Show Time and Big Time cards. Only the text attachment was available in the workspace and attachment folder. The five reference files, their individual measurements, and side-by-side comparisons against them remain pending. The coordinates, type sizes, and effects below are authored logical settings. Exact correspondence to any of the five cards remains unverified. The Phase 13 renders used below show the previous app output. [Original artwork inventory](production-assets.md)

For reference calibration, record each finished card's native dimensions and the crop around the illustrated card. Mark the outer and frame boundaries, visible text boxes including date, team mark, portrait silhouette, stars and boosters. Record the glyph orientation and reading direction, styling and visible order. Normalize X and Y relative to the measured card crop and its corresponding 480 × 680 or 480 × 688 logical canvas. Separate pixel measurements from visual estimates such as shadow radius and occluded portrait edges.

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
| Name | X 30, Y 550, 360 px run centered and rotated −90°, reading from bottom to top | X 30, Y 525, horizontal, centered in 420 px | Show Time Sans Regular 400 and Big Time Sans Bold 700, 36 px, 16–50 px |
| Date | No date | X 30, Y 489, horizontal, centered in 420 px | eFootball Sans Bold 700, 22 px, 12–32 px |
| Team mark | X 385, Y 42, contained in 58 × 58 px | Same | A 4:3 flag uses X 385, Y 49.25, W 58, H 43.5 before the border. |
| Portrait fit | 405 × 490 px, center X 240, Y 338 | Same, with multiple layers permitted | Fits the source proportionally in the box before stored transforms. |

The foreground is white. A `#151515` outline uses 1.5 px for rating, 1.25 px for name and 1 px for position and date. The `#101010` shadow uses opacity 0.55, blur 2.5 px and offset (0, 1.5). The rating retains the specialized local Stencil face. Sans Light remains available to the Lab. The original dates, formatting, supported card types and manual font ranges are preserved. Very long names can still require manual size adjustment.

The white flag border is 2.5 logical px, applied around the actual fitted image and rotating with its group. The outline leaves the displayed flag pixels and aspect ratio intact. A crest has its own optional border setting. It has no border in the current catalog. The same configured lengths apply to preview and PNG export at 1×, 2× and 3×.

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

## Visual and browser evidence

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
