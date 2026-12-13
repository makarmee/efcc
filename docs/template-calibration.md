# EFCC visual calibration and Template Lab

Start the local development server with `pnpm dev` and open `http://localhost:3000/template-lab`. The route returns 404 in production. The Lab uses temporary copies of the selected template in the browser tab. It shares the existing layer model, composition renderer, local fonts and detached PNG renderer with the editor. [Lab route](../src/app/template-lab/page.tsx) · [Composition](../src/components/preview/card-composition.tsx) · [PNG renderer](../src/components/preview/render-card-png.tsx)

The Lab starts from the shared Big Time baseline for each supplied template. Use the same sample name, rating, position and team across the four card types when comparing their alignment. Epic and Big Time share the centered horizontal name. Show Time and Highlight share the +90° name, whose left-aligned run starts at the top of the visible name. Only Big Time has a date control. The Team panel can configure an independent crest rectangle. Use reference opacity, Element bounds and PNG output together to check the visible glyph fit. The Lab can copy a validated template-specific override while keeping editor drafts isolated. [Shared layout coordinates](visual-fidelity.md#phase-1314-unified-card-layout)

## Calibrate a template

1. Choose a **Template** and **Preview frame**. The Lab includes all 19 supplied templates, their four independently selectable frames, and fixture templates for separate stars, rounded clipping and rotated names. The preview frame choice leaves the template's default and compatibility list intact.
2. Choose a **Calibration target**. Canvas controls change logical dimensions and outer corner radius. Artwork clipping can follow the fitted frame or use custom bounds and radius. Use the Card boundary guide to see the artwork mask in pink. Background and frame controls fit artwork proportionally within a positioned box. Player controls set the default image center and fit dimensions. Team controls set X, Y, width, height, rotation, independent flag and crest alignment, and border color and width. Element bounds and Selected element guides show the team rectangle.
3. Select rating, player position, player name, or Big Time date to set coordinates, family, weight, default/minimum/maximum sizes, color, outline and shadow, rotation, orientation, alignment and optional clip bounds. The local face picker offers all supplied weights. The rotated mode turns the existing glyph run, including a vertical run at ±90°. Clip bounds use the text's local coordinates.
4. Use **Layer order** to change which elements sit above others. The background remains first. A frame with an explicit player-order override retains that relationship. **Separate stars** applies to fixtures with a fixed stars layer. The supplied frames carry their stars in the artwork.
5. Select Brazil, Portugal, Spain, Belgium or a fictional crest. The slot guide shows the maximum team rectangle. The green dashed guide shows the flag's contained bounds at its native proportions. Adjust the flag border width or color in Team settings to inspect the inset stroke. Edit the sample name and add a second synthetic portrait where the card type permits it. The second portrait exercises crop, flip and rotation. [Flag fit and border geometry](visual-fidelity.md#phase-1312-flag-fit-and-border)

Logical coordinates start at the card's top-left. X increases rightward and Y increases downward. The viewport scales independently. Toggle the 25 px grid, center lines, element bounds, selected element highlight, card boundary and pointer coordinates separately. Element guides show the configured box or measured text bounds. The player area indicates the nominal fit around the default image center. It is a sizing guide rather than a clipping mask.

## Reference overlay and configuration output

Choose a local PNG, JPEG or WebP up to 16 MiB. The image is centered and contained in the logical card with its original aspect ratio. Use the opacity control and visibility toggle to compare it, or remove it. The file stays in the browser and its temporary URL is released on replacement, removal or unmount. The overlay and guides are separate DOM elements above the rendered card. The PNG renderer receives only the card composition.

**Modified** marks changed configuration. If a value is invalid, the Lab reports the issue and shows the last valid preview. Copying and exporting are disabled until validation passes. **Copy configuration** copies the actual validated template JSON. You can also select it manually. **Reset template** restores the selected template and preview frame. Drafts are kept per template until reload. The Lab creates no editor store, Auto Save session or IndexedDB record.

## Apply the calibration to the catalog

1. Review the copied JSON and compare against an approved finished card. Put the changed layout, typography, dimensions or order into the selected entry in the [supplied artwork catalog](../src/domain/cards/supplied-artwork-catalog.mts). Keep the other fields and stable template, asset and frame IDs. The browser does not write repository files.
2. For a background or frame replacement, keep the existing compatible file path and dimensions where possible. A new aspect ratio calls for a matching logical canvas or an explicit proportion-preserving box. Confirm the frame fit, overlays, composition order and alignment.
3. Recheck the team box, portrait anchor and fit, typography, and star treatment. Update compatibility and star mode together when a replacement changes embedded stars. The expected total is five. Keep source and rights metadata with the replacement. [Artwork replacement guide](production-assets.md#replacing-artwork)
4. Run the tests and verify preview and PNG output at 1×, 2× and 3×. Check a saved project because image transforms retain their values when a new default fit changes how large a portrait appears.

## Evidence and calibration status

The available visual material consists of the supplied artwork, the asset inspection sheets, and previous EFCC renders. The brief includes no authoritative finished card images. EFCC renders can establish a regression baseline but cannot verify the original card design.

**Phase 12.1.4 geometry correction.** The old 332 × 438 box centered at `(240, 338)` let a default portrait extend to Y = 557, into the name area that starts at Y = 525. The 332 × 356 fit uses Y = 160–516 and is retained for Epic and Highlight. The table below records the Phase 12.1.4 observations. Phase 13.1 uses a 405 × 490 fit for Show Time and Big Time, so portraits can run behind the higher-contrast text. Image IDs, saved transforms and anchors retain their values. [Current per-template status](visual-fidelity.md#calibration-status-of-all-19-templates)

| Template | Canvas | Reference status and remaining calibration |
| --- | --- | --- |
| Epic 27 | 480 × 680 | Portrait clearance corrected and compared with the prior fit. Grid placement, text and frame pairing remain provisional. |
| Epic 24 | 480 × 688 | Shared correction applied. Bright panels and top frame inset need a finished reference. |
| Epic 25 | 480 × 688 | Shared correction applied. Its independent entry uses the same supplied picture as Epic 24 and needs its own approved reference. |
| Epic 26 | 480 × 688 | Shared correction applied. Confirm text contrast and framing over the green highlights. |
| Big Time 24 | 480 × 688 | Shared correction applied. Date placement and contrast against gold are provisional. |
| Big Time 25 | 480 × 688 | Shared correction applied. Check the date display against the bright lines. |
| Big Time 26 | 480 × 688 | Shared correction applied. Confirm date rotation and ring artwork contrast. |
| Big Time 27 | 480 × 688 | Shared correction applied. Duplicate art retains its independent entry. |
| Big Time World Cup 26 | 480 × 680 | Shared correction applied. Filename classification and trophy branding remain unresolved. |
| Show Time 22 | 480 × 680 | Shared correction applied. Name orientation and frame pairing remain provisional. |
| Show Time 23 | 480 × 688 | Shared correction applied. Check text contrast over the light trails. |
| Show Time 24 | 480 × 688 | Shared correction applied. Embedded wording can compete with the portrait and text. |
| Show Time 25 | 480 × 680 | Shared correction applied. Check placement against the central design. |
| Show Time 26 | 480 × 688 | Shared correction applied. Embedded lettering and frame inset need a finished reference. |
| Show Time 27 | 480 × 680 | Shared correction applied. Confirm framing and text contrast over the effects. |
| Show Time World Cup 26 | 480 × 680 | Shared correction applied. Trophy branding and its relationship to the Big Time duplicate remain unresolved. |
| Highlight 1 | 480 × 680 | Shared correction applied. Confirm portrait scale for the green design. |
| Highlight 2 | 480 × 680 | Shared correction applied. Confirm player and team position over the red design. |
| Highlight 3 | 480 × 680 | Shared correction applied. Embedded MVP lettering may compete with the portrait or name. |

The frame remains bottom-aligned at its native proportions. The top inset is approximately 3 logical pixels or 11 logical pixels depending on the canvas ratio. A finished reference or matching replacement frame is needed to decide its final alignment. The supplied artwork includes five embedded stars, booster-like emblems and marks that require review against the SRS logo exclusion, including the two World Cup backgrounds. Typography, exact portrait and team placements, intended frame pairings, and redistribution rights remain provisional or unresolved. The supplied font coverage includes Latin, Greek and Cyrillic, and names with other glyphs can use the existing system fallback. Real club crest rights and Ballon d’Or and World Class classifications remain open. [Production artwork and release blockers](production-assets.md) · [SRS](srs.md#46-efootball-logo)
