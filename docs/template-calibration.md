# EFCC source template calibration

The browser-based Template Lab was removed in Phase 13.5. The editor at `/editor` and the automated rendering tests use the existing source configuration. [Template registry](template-system.md) · [Composition](../src/components/preview/card-composition.tsx) · [PNG renderer](../src/components/preview/render-card-png.tsx)

## Calibrate a template

1. Locate the template in the [supplied artwork catalog](../src/domain/cards/supplied-artwork-catalog.mts). Keep its template, frame, and background IDs stable so existing projects can resolve them.
2. Update the card dimensions, fitted background or frame bounds, portrait anchor and fit, and the team box as needed. Coordinates are in logical card pixels from the top left. Keep the source proportions and review how the frame masks the composition.
3. Review the layer order and star treatment. Keep required layers and the current compatibility list unless the artwork actually requires new pairings. Specify any separate star asset together with its bounds.
4. Set supported text layout, size ranges, font face, and optional outline or shadow in the source. Set positions and rotations for text such as the Big Time date in the template configuration.
5. Run `pnpm test`, then compare an approved reference with the editor preview and PNGs at 1×, 2×, and 3×. Reopen a saved project with a portrait so you can check whether its stored transform still produces the intended placement. Record updates to the artwork and rights metadata. [Artwork replacement](production-assets.md#replacing-artwork)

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
