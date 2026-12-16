# EFCC card export

## Export from the editor

Open **Export** in the main editor. The dialog lists missing card requirements, defaults to **2×**, and shows the output dimensions for the selected template. Enter a filename or keep the suggested one. **Download PNG** generates and downloads the file. When file sharing is available, **Prepare to share** generates the PNG and **Share PNG** opens the operating system share sheet from a separate click.

| Logical canvas | 1× | 2× | 3× |
|---|---|---|---|
| Supplied 480 × 680 | 480 × 680 | 960 × 1360 | 1440 × 2040 |
| Supplied 480 × 688 | 480 × 688 | 960 × 1376 | 1440 × 2064 |
| Standard fixture 480 × 678 | 480 × 678 | 960 × 1356 | 1440 × 2034 |
| Warm study fixture 640 × 904 | 640 × 904 | 1280 × 1808 | 1920 × 2712 |

All sizes are in pixels. Width and height come from the selected template and are multiplied by the requested scale. The current caps are 4,096 px per side and 8 million output pixels. Higher resolutions improve the sampling of text and higher-resolution layers. A 240 px source background is still limited by the detail present in that source. [Export model](../src/domain/export/export-model.mts)

## Validation and preparation

1. Capture the current project reference and epoch. Require a completed card with a valid selection, player name, rating, position, team, and the required number of images. Big Time also requires a valid date.
2. Lease the source and mask Blobs while the export runs. Reuse ready decoded assets and retry unavailable decodes where possible. Load local background, frame, separate stars if configured, and the selected team artwork through the shared loader.
3. Load the configured text faces before measuring or drawing the card. Local faces try WOFF2, WOFF, then TrueType where those sources are configured. The preview and export dialog indicate when characters fall back to a system face. A required font that fails to load blocks export.
4. Cancel or discard results when the composition or its epoch changes. Closing the dialog clears its prepared file. The editor can retry preparation or encoding after a failure. [Export session](../src/domain/export/export-session.mts) · [Preparation](../src/components/preview/prepare-card-export.mts) · [Asset and font loader](../src/components/preview/rendering-assets.mts)

## Rasterization and delivery

Export uses applied image settings from the captured project. The open image editor keeps its draft outside that project. The card preview and PNG use the same effective bounds, mask composition, crop, and bottom effects. PNG export loads the original backgrounds and frames at every output scale. The editor can use smaller copies of those files for the live preview at suitable display sizes.

A detached Konva stage draws the shared card composition into the selected output bounds. Preview and export use the same logical coordinates, team fitting and border, text strokes and shadows, configured frame fitting and order, canvas and artwork clipping, and player image transforms. These settings scale with the output's pixel ratio. The export stage omits the Transformer and HTML overlays. The supplied backgrounds remain visible through the open center of the frame. The frame-fit mask removes background and portrait pixels outside its bounds, and the inset retains alpha. Fixtures with rounded outer clipping retain transparent corners. [Shared composition](../src/components/preview/card-composition.tsx) · [PNG renderer](../src/components/preview/render-card-png.tsx)

The browser encodes the canvas as a PNG Blob and checks the output dimensions. Download uses a temporary object URL that is released after the browser starts the download. The filename is sanitized and gets one `.png` suffix. Native sharing uses a PNG `File` in a secure context where supported. Download remains available if sharing is unavailable or fails. Export makes no changes to the project, history or IndexedDB record. [File actions](../src/domain/export/file-actions.mts) · [Export dialog](../src/components/editor/export-dialog.tsx)
