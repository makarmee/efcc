# EFCC supplied artwork

Phase 13.3 integrates 28 supplied backgrounds, nine frame files, and four font faces for local evaluation. The editor keeps the existing card dimensions and shared layout. Preview identifies supplied artwork as provisional. [Asset inventory and SHA-256 baseline](phase-13.3-assets.json) · [Template and frame matrix](phase-13.3.md)

## Backgrounds and compatibility

The new gallery uses filenames from `public/backgrounds/` and groups the cards by the supplied prefixes. `highight4.webp` belongs to Highlight. `showtime1 (1).webp` keeps its supplied filename. JPEG, PNG, and WebP remain in their original formats. All 28 backgrounds decode as opaque, including two PNGs with an alpha channel. Distinct files stay independently selectable even where motifs repeat.

| Card type | Gallery templates | Compatible frames, in order |
| --- | ---: | --- |
| Epic | 5 | Gold rim single blue, blue/blue, blue/orange, blue/yellow |
| Big Time | 11 | The same four gold-rim frames as Epic, confirmed by the project owner |
| Show Time | 5 | Blue/blue, blue/orange, blue/yellow |
| Highlight | 7 | Plain, single blue |

The first frame in each row is the default. The nine PNGs under `public/frames/` all measure 1055 × 1490. Their nontransparent outer bounds span the raster and their centers are transparent. The eight frames with booster plaques each embed five stars. The plain Highlight frame uses the existing separate five-star decoration. Boosters come from the selected frame artwork. Backgrounds and frames fit proportionally, align to the bottom, and use the existing frame-bound clip for player images and background artwork. [Frame inspection and visual evidence](phase-13.3.md) · [Rendering geometry](visual-fidelity.md)

## Fonts and typography

The four faces moved from the root of `public/` to `public/fonts/`. Every font file matches its previous SHA-256. TrueType metadata confirms the upright families and weights below. The existing canvas font loader uses WOFF2, WOFF, and TrueType in that order. EOT originals remain in the intake and the original, unreferenced `public/stylesheet.css` is preserved as a source artifact.

| Family | Weight | Role |
| --- | ---: | --- |
| eFootball Stencil | 400 | Overall rating |
| eFootball Sans | 700 | Position, name, and Big Time date |
| eFootball Sans | 400 | Preserved Regular face for local calibration |
| eFootball Sans | 300 | Preserved Light face for local calibration |

The eFootball fonts cover Latin, Greek, and Cyrillic. The editor reports system fallback for characters outside the configured ranges. Missing configured faces block PNG generation after source fallbacks fail. [Typography coordinates and styles](visual-fidelity.md#phase-1314-unified-card-layout)

## Existing projects and artwork replacements

All 19 previous supplied template IDs and four previous frame IDs still resolve. Exact background matches reuse current file paths. Eight templates with exact matches in their previous card families also retain their IDs in the active galleries. Historical duplicates and templates with reassigned artwork retain their original card type, series, dimensions, frame, and typography on reopen. Six unmatched backgrounds and four historical frames are verified copies in `public/assets/legacy-card-art/`. The four historical frame files contain identical bytes and keep separate IDs and paths. [Replacement and archive mappings](phase-13.3.md)

The editor shows a saved template when an archived project is active. Eight current templates also accept their original frames when opening an existing project. The frame gallery for those templates offers the current family choices and identifies the saved frame until the user switches. A frame outside the template’s current or historical compatibility receives the existing invalid-project recovery flow. Development fixtures remain in the catalog and Lab and can reopen with their original IDs. Version 1 IndexedDB records and image blobs reopen without a schema migration. [Persistence](project-persistence.md)

## Replacing artwork

1. Preserve the asset and template IDs when replacing equivalent artwork. Record the old and new paths and verify the input hashes.
2. Check the source aspect ratio, transparent bounds, and visible anchors. Compare preview and PNG output at all export scales. Coordinate changes need a compatibility review because saved image transforms use logical pixels.
3. Verify each frame’s embedded stars and boosters before updating the compatibility list and default. Review the team and text placements against the new frame.
4. Check a replacement font’s metadata, weight, and glyph coverage before assigning it to an existing field.

## Local use and rights

The supplied card artwork and fonts are for local evaluation. The intake contains no verified grant for public redistribution or branded output. Some backgrounds show wordmarks, emblems, or event branding. The booster plaques show stylized emblems. Confirm usage rights and the SRS logo exclusion before public release. Files under `public/`, including archived art and originals without gallery entries, are directly served by Next.js. [Release readiness](release-readiness.md) · [Team asset rights](team-assets.md)
