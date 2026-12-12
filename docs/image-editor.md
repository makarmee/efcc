# EFCC image editor

## Upload and validation

Player Images accepts files from the native chooser or the drop area. The chooser supports multiple files for templates with more than one slot. The editor processes one batch at a time, in file order. It reports the result for each rejected file. Each valid file takes the next available slot. The editor adds the new layer at the front and selects it.

The main editor and the prototype share the PNG validator and decoder. The file limit is 10 MiB (10 × 1024 × 1024 bytes), the existing 10 MB convention. The validator reads the PNG signature and IHDR before it reads the remaining bytes. It checks chunk boundaries, order, and CRCs. The browser decodes the image, and the validator compares its dimensions with IHDR. It then reads pixels in tiles of up to 512 × 512. The PNG must have at least one pixel with an alpha value below 255. The filename and MIME type do not determine acceptance. [W3C PNG specification](https://www.w3.org/TR/png-3/)

The main editor accepts still PNGs. It rejects APNG animation chunks before decode to keep the allocation tied to one image. All processing occurs in the browser. The registry retains the original bytes.

### Development size limits

| Resource | Limit |
| --- | --- |
| Decoded width or height | 4,096 px per side |
| Decoded area | 8,000,000 pixels per file |
| Ready bitmap area | 32,000,000 pixels per editor session |
| Concurrent decodes | One per editor session, including restoration |
| Live and retained originals | 64 MiB of encoded data per editor session |
| Unowned cached originals | At most 32 assets and 32 MiB, within the session total |

The image limit applies before decode. At four bytes per pixel, 8 million pixels require about 31 MiB for one RGBA buffer. The session limit allows approximately 122 MiB of RGBA bitmap data. Decoder internals, GPU copies, and the card canvases can increase actual memory use. The separate tile buffer uses up to 1 MiB of RGBA data. These provisional limits protect browser resources. They are independent of the template rules for the number of layers. Browser canvas limits vary by device. [MDN canvas size limits](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/canvas#maximum_canvas_size)

## Runtime assets

Each editor owns an [image registry](../src/domain/images/editor-image-runtime.mts). The registry holds the original Blob, filename, PNG MIME type, dimensions, and stable asset ID. A ready entry holds a decoded bitmap and a small thumbnail URL. The decoder uses `createImageBitmap` when available. In Edge, it rejects malformed image data that the image element accepted. Browsers without `createImageBitmap` use the image element decoder. The project stores layer IDs, asset IDs, and transformations.

Multiple layers can reference one asset. When its last current layer disappears, the registry releases the decoded resource and revokes the thumbnail URL. Undo, Redo, and active transaction references pin the original within the shared session budget. An original can decode again if a later composition references it.

Reset All clears the image layers and triggers the same release rules. Hiding a cached editor releases decoded resources and retains originals for the session. Disposal releases resources and clears the registry. A temporary decode URL, if needed, is revoked after decoding. If an add operation fails, the registry removes the incomplete entry and releases its resources.

Uploads check the project epoch, card selection, pending transition, and available slots before publishing. A reset, replacement, or card selection change can invalidate in-flight work. The editor discards resources from expired operations. The preview reports missing or unavailable image resources and continues to draw the other layers.

## Layers and placement

The project stores layers from back to front. The list shows the front layer first. Move Forward and Move Backward update the same project order. After removal, the editor selects a surviving neighbor if one is available.

The original image fits inside the template's `imageFit` rectangle with equal horizontal and vertical scaling. The initial factor is the smaller of fit width divided by source width and fit height divided by source height. The initial `Scale` value of 1 uses that fitted size. The center of the uncropped image starts at the template's `imageAnchor`, which defaults to the card center. A compatible template change retains logical coordinates and recomputes the fit from the target template.

The template places its player image layer before or after the frame. The composition clips at the card edges. The Transformer lives on a separate editor layer. The image hit mask approximates alpha with a sample up to 128 px on the longest side. A fully transparent region can pass selection through to an image below it. Decorative elements do not take image selection.

## Transformations and crop

Position X and Position Y use logical pixels from the card's top-left corner. Positive rotation is clockwise. Scale is a positive uniform multiplier. The controls accept finite numbers. A temporary invalid value stays in the field until it becomes valid or loses focus.

Dragging moves the original image center. Corner handles scale uniformly around that center. The rotation handle uses the same pivot. The handles stay a consistent screen size as preview zoom changes. A direct resize stops before a handle box becomes smaller than 2 screen pixels. The numeric scale field uses the domain's positive-value rule. [Konva Transformer](https://konvajs.org/docs/react/Transformer.html)

Crop edits percentages of the original image from its four edges. The editor converts them to a normalized source rectangle with `x`, `y`, `width`, and `height`. Opposite trim values must add up to less than 100%. Apply commits the rectangle. Cancel and Escape close the dialog with the prior crop.

The crop applies in the original unflipped source coordinates. The visible portion stays in its original position relative to the uncropped center. Horizontal flip mirrors that portion around the same center. Uniform scaling and rotation then operate around that center. The crop dialog shows the original orientation for repeated edits.

Each position field, scale, rotation, flip, and crop has a reset. Reset image transformations restores the selected image to the template's default anchor, scale 1, zero rotation, the original orientation, and the full crop. Other layers keep their transformations.

## History and storage boundaries

Konva changes the displayed node during a gesture. Drag end and Transform end publish one validated edit. Cancelling a crop discards its draft, and Apply publishes one edit. An uninterrupted multi-file upload groups its successful adds. Focused numeric fields group valid edits until blur, Enter, or unmount.

A conflict dialog can identify real uploaded layers by filename and thumbnail. Confirmation removes the explicitly selected layer IDs in one project update with any accompanying date and font choices. The registry follows the same rules for releasing the images removed by a conflict.

See [editor history](editor-history.md) for pinning, byte-budget eviction, and restore behavior. [IndexedDB persistence](project-persistence.md) saves original Blobs and metadata by asset ID. Saves and PNG exports hold their original images until the operation finishes. The preview and export share the same card composition.

The image-element fallback accepted a malformed stream that Edge's bitmap decoder rejected. Cross-browser decoder validation is deferred to Phase 13.
