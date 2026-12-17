# EFCC image editor

## Upload and validation

Open **Player Images** and select **Choose or drop images**. Upload still PNG, JPEG, or WebP files within the size and layer limits. The editor accepts opaque and transparent images. It adds each valid layer at the front of the stack.

The main editor detects the format from the file bytes. It checks dimensions and the file structure before the browser decodes the image. For PNG, the shared validator checks CRCs, scanline lengths, and filter bytes. The editor rejects animated PNG and WebP files. The registry keeps the original Blob. [Format validation](../src/domain/images/player-image-file.mts) · [PNG validation](testing-and-optimization.md#png-validation-and-image-resources)

| Resource | Limit |
| --- | --- |
| Encoded input per file | 10 MiB |
| Decoded dimensions | 4,096 px per side and 8,000,000 pixels per file |
| Original and masked bitmap area | 32,000,000 pixels per editor session |
| Concurrent decodes | One per editor session |
| Encoded assets across the session and history | 64 MiB |
| Unowned cached assets | 32 assets and 32 MiB within the session budget |

The largest allowed image uses about 31 MiB for one RGBA bitmap. The session pixel budget excludes extra decoder buffers, editor canvases, and the AI runtime. Browser memory and canvas limits vary by device.

## Layers and placement

Select a layer from the list or click its visible pixels on the card. Drag the image or enter **Position X** and **Position Y** in logical card pixels. Enter **Scale** as a whole percentage of fit. Enter **Rotation** in whole clockwise degrees.

The original image fits the template proportionally. The effective bounds use source alpha, composed masks, crop, and bottom effects. Handles scale and rotate around the visible center. The stored source anchor preserves placement as the visible bounds change. The controls round the displayed values and retain internal precision.

**Reset Transformation** restores the template anchor, scale, and rotation. The layer keeps its crop, masks, bottom effects, and flip. The layer list remains accessible when an image is fully transparent. The preview hides its canvas handles.

## Edit Player Image

Open the image editor with the pencil button on the card or **Edit Image** in the layer list.

1. Use **Crop** to set a rectangle. Drag the boundary or enter percentages under **Trim edges (%)**.
2. Use **Eraser** or **Restore Brush** for local adjustments.
3. Use **Bottom Cut** for a straight, circular, or elliptical lower edge. Move the shape or use its size controls.
4. Use **Bottom Fade** to set the start and end of the fade.
5. Use **Flip Horizontal** to mirror the draft.
6. Select **Apply** to commit the draft. Select **Cancel** to discard it.

Use **Pan preview** to move the zoomed image. The toolbar keeps its zoom and pan settings as you switch tools. Image gestures are inactive in pan mode.

Local **Undo** and **Redo** affect only the draft. A finished gesture adds one local history entry. **Reset All** in the image editor clears the edits after confirmation. The reset is undoable until the dialog closes. **Apply** creates one entry in the main editor history.

## Masks and effective bounds

The editor stores every mask in original-image coordinates. Brush and AI coverage multiply the source alpha. Restore Brush reduces both types of coverage and respects the original alpha. **Reset AI Mask** clears AI coverage and keeps brush edits.

The editor preview combines masks with the source before scaling. The runtime reuses the same mask composition for the card and export. It measures effective bounds in source-pixel strips. The sampled hit mask controls pointer selection. The renderer applies crop and bottom effects within the effective bounds.

Older round crops keep their appearance until a crop edit replaces them. Older curved bottom cuts retain their appearance until a shape edit replaces their stored curvature with explicit geometry.

## AI Background Removal

Select **Remove Background** under **AI Background Removal**. Wait for the result or select **Cancel background removal**. Compare **Before** and **After**. Use **Eraser** and **Restore Brush** to refine the mask.

The first request loads the U²-Netp model and ONNX Runtime Web from local site assets. The editor sends 320 × 320 pixels to a browser worker. The worker prefers WebGPU when an adapter is available. It falls back to single-threaded WASM. The browser sends no portrait data to the server.

Opening **Edit Player Image** loads its dialog code. The model and runtime files load only when you select **Remove Background**. The production server allows the browser to cache those files for one day. Use new URLs when replacing the model or runtime binaries with incompatible versions.

The settings show model download progress when the server provides the file size. They then show runtime download, initialization, and processing as those steps run. The model and runtime downloads can take as long as needed while data continues to arrive. A minute without data ends a stalled transfer. Initialization and processing each have a separate two-minute limit.

The worker reuses its model and session across requests. Cancellation, a timeout, or a worker error terminates it. After one minute without a request, the editor terminates an idle worker. The browser can reuse completed downloads from its HTTP cache when a new worker starts. Fine edges depend on the model and source image. The model license, checksum, runtime license, and download sizes are in the [bundled notices](../public/ai/NOTICE.txt).

## History and storage

The registry holds ready bitmaps and thumbnail URLs for referenced assets. History retains encoded Blobs within its budgets. The registry releases unreferenced decoded images and revokes their thumbnail URLs. A later undo can decode the asset again. Upload and restoration check that their results still belong to the active editor.

Local brush history allows up to 25 entries and 24 MiB of mask snapshots. The main history stores project snapshots and references the source and mask assets. IndexedDB saves the active project and its required assets. See [Editor history](editor-history.md) and [Project persistence](project-persistence.md).
