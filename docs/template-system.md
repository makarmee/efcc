# EFCC template system

## Domain models

| Source | Responsibility |
| --- | --- |
| [card-rules.mts](../src/domain/cards/card-rules.mts) | Card types, date rules, image limits, card dimensions, and export scales |
| [player.mts](../src/domain/cards/player.mts) | Player details, positions, team selections, and calendar dates |
| [player-image.mts](../src/domain/cards/player-image.mts) | Image asset IDs, transforms, and source crop rectangles |
| [template.mts](../src/domain/cards/template.mts) | Series, templates, frames, local assets, typography, layouts, and rendering layers |
| [catalog.mts](../src/domain/cards/catalog.mts) | Catalog structure and reference validation |
| [team-catalog.mts](../src/domain/cards/team-catalog.mts) | Club and national team entries and asset references |
| [team-registry.mts](../src/domain/cards/team-registry.mts) | Team lookups and search |
| [registry.mts](../src/domain/cards/registry.mts) | Catalog lookups and selection defaults |
| [editor-state.mts](../src/domain/cards/editor-state.mts) | Drafts, completed-card checks, and selection transitions |

`EditorState` is the serializable card composition. It contains schema version 1, selection IDs, player details, an optional team selection, image layers, and font sizes. The image layers store stable asset IDs for future IndexedDB records. The template supplies all other typography and layout values. `EditorUiState` holds transient values such as the active image ID, active tab, preview zoom, and open dialog.

The production models and registry use TypeScript and Zod. Maintain calibration in the supplied artwork catalog and review the result in `/editor`. The prototype and browser-based Template Lab were removed in Phase 13.5. [Source template calibration](template-calibration.md)

## Card hierarchy and assets

`CardType → CardSeries → CardTemplate → CardFrame`

A series identifies its card type. The editor lists current templates from every series in the selected card type. Selecting a template resolves its series automatically. A template identifies its series and lists compatible frame IDs in display order. The template also identifies one compatible frame as its default. A template derives its card type through its series.

Epic and Big Time support multiple images. Show Time and Highlight use exactly one image in a completed card. A template can set a stricter image range.

An `AssetReference` has a kind and a local public path. The general schema uses `/assets/`. Supplied backgrounds and frames can reference local files under `/backgrounds/` and `/frames/`. Local fonts resolve under `/fonts/`. Archived card assets use `/assets/legacy-card-art/`. Supplied backgrounds and frame assets carry stable IDs independent of their paths and catalog display names. Frames can include a descriptive booster label. The frame artwork contains the boosters. [Supplied artwork mappings](production-assets.md)

The [development catalog](../src/domain/cards/fixtures/development-catalog.mts) uses original placeholder graphics from `public/assets/template-fixtures/`. Production catalog entries require approved assets. Catalog schema validation checks path format and asset kind. The fixture tests check that the referenced files exist.

## Template configuration

A template defines a fixed background, compatible frames, card dimensions, and image limits. It also defines typography, the team mark location, the image fit rectangle size, and the rendering order. A thumbnail is optional. A template can be archived and still resolve by ID. The editor shows it when it is part of the active saved project. Highlight uses a frame-dependent star mode that draws the separate decoration when the selected frame contains zero stars. [Current compatibility matrix](phase-13.3.md#template-and-frame-matrix)

The `teamMark` rectangle specifies `x`, `y`, `width`, and `height`. It can also specify `align`, `verticalAlign`, and `rotation`. Contain fitting defaults to center alignment on both axes. Rotation uses degrees around the rectangle origin. Optional `flagBorder` and `crestBorder` settings specify independent hex colors and widths in logical pixels. An omitted or zero-width border is hidden.

Each text field has a font family, optional local font asset, numeric weight, hex color, and minimum, default, and maximum font sizes. Its layout defines an origin, alignment, orientation, rotation, and optional width and height. Optional `stroke` specifies a color and width. Optional `shadow` specifies a color, opacity, blur and offsets. Horizontal text has a rotation of zero. Rotated text uses degrees. The editor exposes the font size. A Big Time template also defines date typography.

Current and archived supplied templates share the Big Time rating, position, flag and crest layout. Epic uses the Big Time horizontal name. Show Time and Highlight share a fixed top-to-bottom name layout. The date applies only to Big Time. Catalog entries can override the shared layout and typography for a specific template.

All calibrated fields set `fontSize.step` to 1. `fontSize.legacyRange` preserves earlier accepted values. Show Time also uses `fontSize.legacyWholePixelRange` to restore its previous integer bands. Both apply to restored records and history snapshots. New size edits must satisfy the active range and step. A saved value outside the current edit band remains exportable until the user changes or resets it. Switching to a template that cannot edit that value uses the existing confirmation flow. `layout.teamMark.crestSlot` can override the flag slot rectangle for crests. [Shared anchors and ranges](visual-fidelity.md#phase-1314-unified-card-layout)

`backgroundFit` and `frameFit` place artwork proportionally inside a configured box. `contentClip` can follow the actual fitted frame rectangle or use explicit bounds and an optional corner radius. It clips the background and player artwork. The outer card bounds and `cornerRadius` apply to the entire composition. Fixtures that omit the new fields retain their existing defaults. [Rendering geometry and styling](visual-fidelity.md)

### Example development template

This example shows the key fields from `fixture-epic`. The development catalog contains the complete template and its shared layout and typography values.

```ts
{
  id: "fixture-epic",
  name: "Epic fixture",
  seriesId: "fixture-epic-series",
  dimensions: { width: 480, height: 678 },
  background: { kind: "background", path: "/assets/template-fixtures/background.svg" },
  frameIds: ["fixture-frame-plain", "fixture-frame-accent"],
  defaultFrameId: "fixture-frame-plain",
  imageConstraints: { max: 3 },
  renderOrder: ["background", "player-images", "frame", "stars", "team", "rating", "position", "name"]
}
```

The Show Time fixture rotates its player name and puts its frame below the images. The Big Time fixture includes a date. The Highlight fixture uses five stars embedded in its frame. Epic and Big Time use temporary fixture caps of three and four images, respectively.

## Image coordinates and rendering

| Property | Convention |
| --- | --- |
| Card coordinates | Origin at the top-left. Positive X goes right. Positive Y goes down. Units are logical card pixels. |
| Image pivot | The center of the original uncropped image. Transform X and Y locate that pivot on the card. |
| Base fit and scale | Fit the original image inside `layout.imageFit` and preserve its aspect ratio. Scale 1 keeps that fit size. |
| Rotation and flip | Positive rotation is clockwise in degrees. Horizontal flip mirrors across the vertical axis of the image pivot. |
| Crop | `x`, `y`, `width`, and `height` are fractions of the original, unflipped image. The full image is `{ x: 0, y: 0, width: 1, height: 1 }`. |
| Transform order | Crop in source coordinates, map to the base fit, flip, scale, rotate, then translate to the card position. The original image remains intact. |
| Image order | The first image is at the back. The last image is at the front within the `player-images` layer. |

The template lists layers from back to front. The background comes first. The other layers can move within the order, including the frame and player images. A frame can override its position relative to player images. When the template supplies `layout.frameFit`, the renderer fits the frame proportionally inside that box. Templates can set an `imageAnchor` for initial player placement and image transform resets. A fixed star element specifies exactly five stars and requires frames with zero embedded stars. An embedded star configuration requires five stars in each compatible frame and omits the separate star layer. Only Big Time includes the date layer.

## Draft and completed-card validation

| Stage | Checks |
| --- | --- |
| Structural | Zod checks types, IDs, dates, finite coordinates, crop bounds, and font ranges. |
| Catalog | `templateCatalogSchema` checks unique IDs, hierarchy, frame references, date rules, star modes, and the rendering order. |
| Draft | `validateEditorDraft` checks the selected hierarchy, the image maximum, unique image layer IDs, and applicable dates and font sizes. |
| Completed card | `validateCompletedCard` also requires every selection, player details, a club or national team, and the image minimum. Big Time also requires a calendar date. |

Drafts allow a partial hierarchy. A series needs its parent card type, and subsequent selections need their parents. A blank player name, null rating or position, null team, and zero images are valid draft values. A name has a provisional limit of 30 Unicode code points. A rating is an integer from 90 to 112.

Dates use `YYYY-MM-DD`, and `formatCardDate` produces values such as `23 Jun '26` from the calendar components. Both project validators accept a team registry as their third argument. A non-null team ID must resolve to the correct kind. A completed card requires a team. An omitted registry represents an empty team catalog. File availability and decoding remain separate from structural validation. See the [asset guide](team-assets.md) for catalog details.

## Registry API

| Function | Result |
| --- | --- |
| `listCardTypes()` | Supported card type IDs |
| `listSeries(catalog, cardType)`, `listTemplates(catalog, seriesId)` | Matching entries in catalog order |
| `resolveTemplate(catalog, templateId)` | Template by ID |
| `listCompatibleFrames(catalog, templateId)` | Frames in the order that the template specifies |
| `resolveCompatibleFrame(catalog, templateId, frameId)`, `resolveDefaultFrame(catalog, templateId)` | Compatible frame or template default |
| `resolveImageLimits(catalog, templateId)` | Effective `{ min, max }` from the card type and template. A null maximum means no configured cap. |
| `resolveDefaultTypography(template)`, `resolveTemplateLayout(catalog, templateId)` | Default font sizes and template element layout |
| `isSelectionCompatible(catalog, selection)`, `getSelectionIssue(catalog, selection)` | Whether the IDs form a compatible hierarchy, or the first incompatible field and its message |
| `resolveDefaultSelection(catalog, hints?)` | Compatible defaults. Unknown or incompatible hints return `undefined`. |

The registry takes a validated catalog as an argument. Missing individual lookups return `undefined`. List operations with no matches return an empty array. Default selection uses catalog order and prefers a series that has a template. Explicit null values stop default selection at that level.

## Proposed transition policy

`createInitialEditorDraft` supplies the default selection and its font sizes. `createDefaultImageTransform` centers the original image with the full crop. `transitionSelection` returns an applied draft or a list of conflicts.

- If the current frame is compatible, the next template retains it. Otherwise, the next template uses its default frame.
- The next template keeps custom font sizes that fit its ranges. Sizes equal to the previous defaults adopt the new defaults.
- If the target image limit is lower than the current count, the transition reports an image conflict.
- If a custom font size has no target range or exceeds its limits, the transition reports a font conflict.
- If the target does not use an existing date, the transition reports a date conflict. A new Big Time draft can start without a date.
- Applied transitions preserve player details, team selection, and ordered image layers. Conflicts leave the input draft intact.

The confirmation flow remains open. The transition function expects the caller to resolve conflicts explicitly before another attempt. Product decisions about cropping and positions across templates with different dimensions also remain open.

## Add catalog entries

### Add a series

1. Choose a stable series ID.
2. Add the series with its display name and supported card type.

### Add a template

1. Choose a stable template ID and an existing series ID.
2. Add local assets and reference their paths.
3. Define the dimensions, layouts, typography, and image limits.
4. Add compatible frame IDs and choose a default.
5. Define the star mode and the rendering order.

### Add a compatible frame

1. Add the frame asset under `public/assets/`.
2. Add its frame ID, display name, asset reference, and embedded star count.
3. Add its ID to each compatible template.
4. Run `pnpm test` to validate the development catalog on Node 22.18 or later.

Use `templateCatalogSchema.parse(catalog)` to validate a new catalog before you pass it to the registry.

## Pending asset decisions

Final card dimensions, fonts, font sizes, background and frame assets, team asset coverage, and any production image caps require owner input. The development catalog uses the provisional 480 × 678 dimensions. Production artwork also requires a review of asset rights and embedded star counts.
