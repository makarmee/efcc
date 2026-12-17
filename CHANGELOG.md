# Changelog

## v1.1.0

### Added

- Still PNG, JPEG, and WebP uploads, including images with or without existing transparency.
- **Edit Player Image** with local AI Background Removal, Eraser, Restore Brush, rectangular Crop, straight, circular, and elliptical Bottom Cut, Bottom Fade, and Flip Horizontal.
- Non-destructive image drafts with Undo, Redo, Reset All, Apply, and Cancel. Applied edits keep the original portrait and are saved with the project.

### Changed

- Desktop and mobile share the Card, Player, Team, Images, and Text tabs. The desktop tab bar stays visible while the settings panel scrolls.
- The card canvas uses effective visible image bounds for selection, resizing, and rotation. Transformation controls use a compact, whole-number grid and retain internal precision.
- The image editor keeps action and preview controls in one desktop toolbar and two mobile rows. The site and illustrated Help guide reflect the current editor.

### Improved

- Prebuilt gallery thumbnails and size-appropriate card previews reduce artwork transfer. Saved background and frame artwork can start loading while portraits are restored. PNG export still uses the original artwork.
- The advanced image editor, AI assets, and full club catalog load when needed. The selected card artwork and required fonts can load in parallel.
- In the documented local throttled-browser audit, editor startup transfer fell from **9.39 MB to 1.64 MB** across two optimization phases. In the second phase, median canvas readiness fell from **23.18 seconds to 9.33 seconds**. Real-world performance varies. [Performance audit](docs/performance-v1.1.md)

### Fixed

- The image preview now composites masks before scaling to prevent hidden colors from bleeding into the visible portrait.
- Undo and Apply stay disabled during a Bottom Cut or Bottom Fade adjustment until the gesture finishes or is canceled.
- Crest evaluation builds stay out of search indexing even when the crest setting is left at its default.

### Known Limitations

- AI results vary by image. Hardware WebGPU coverage and peak memory on low-memory devices remain unverified. The browser can fall back to WASM.
- High zoom and large displays can require the original artwork files. PNG sharing through the device menu depends on browser support.
- v1.1 opens v1.0 projects at the same origin and browser profile. Saved cards with imported clubs still need that catalog. Older builds can lack support for newer image edits.
- Public distribution awaits artwork, font, branding, and crest clearance, plus hosting and policy review. [Release readiness](docs/release-readiness.md)
