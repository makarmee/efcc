# EFCC editor state

## Store architecture

[The editor store](../src/stores/editor-store.mts) uses vanilla Zustand. Each factory call owns its project, UI state, and transition IDs. The factory accepts validated template and team catalogs. Treat the catalogs as immutable for the life of the store.

[The React provider](../src/stores/editor-store-provider.mts) binds an editor subtree to one store. Initialize the store once per editor mount. Supply the same initial catalog and project inputs on the server and in the browser. For a different editor session, mount a new provider with a new store.

| State | Contents |
| --- | --- |
| `project` | Schema version, selection IDs, player details, team, ordered image layers, and font sizes |
| `ui` | Active image ID, active tab, preview zoom, and a pending selection transition |
| `actions` | Methods that validate and publish edits |

The project is the persistence snapshot. Image layers reference asset IDs. The renderer can resolve those IDs to runtime images outside this snapshot. Callers treat each project snapshot as immutable.

## Initialization

`createEditorStore(templateCatalog, teamCatalog?)` starts with compatible template defaults. A fresh draft has blank player details, no team, and zero images. An empty template catalog produces an unselected draft. If the caller omits the team catalog, the store uses an empty team registry.

`createEditorStoreFromProject(templateCatalog, input, teamCatalog?)` validates a supplied snapshot. A valid input returns `created` with a store that owns its copy of the project. An invalid input returns `invalid-input` with field paths and messages. A saved team ID must resolve in the active team catalog. `replaceProject` applies the same check.

## Actions

| Area | Actions |
| --- | --- |
| Card selection | `requestSelection` accepts a card type, series, template, or frame change. `cancelTransition` and `resolveTransition` take the pending request ID. |
| Player | `setPlayerName`, `setOverallRating`, `setPlayerPosition`, `setCardDate` |
| Team | `selectClub`, `selectNation`, `clearTeamSelection` |
| Image layers | `addImageLayer`, `removeImageLayer`, `selectImage`, `reorderImageLayers`, `moveImageForward`, `moveImageBackward` |
| Image edits | `updateImageTransform`, `setImageCrop`, `resetImageTransform` |
| Typography | `setFontSize`, `resetFontSize`, `resetAllFontSizes` |
| UI | `setActiveTab`, `setPreviewZoom`, `clearInteraction` |
| Project lifecycle | `replaceProject`, `resetProject` |

Use a blank name or null rating and position for incomplete details. Pass null to clear the date or active image. Keep temporary form input in local form state until it meets the domain rules. Selecting a club or nation replaces the current team choice.

Team actions check ID syntax and kind. An unknown ID returns `missing-reference`. The team registry stays outside the project snapshot. Search, mode, and open state are local to the picker. Clear selection and Reset All clear the team ID.

## Action results and validation

| Status | Meaning |
| --- | --- |
| `applied` | The action published one update. |
| `noop` | The requested values already match state, or a layer is already at the requested boundary. |
| `invalid-input` | The result includes validation issues with field paths and messages. |
| `missing-reference` | The requested image or catalog entry is absent. |
| `incompatible-selection` | The requested catalog entry conflicts with the active hierarchy. |
| `transition-conflict` | The selection needs explicit choices. The result includes the request ID and conflicts. |
| `stale-transition` | The request ID no longer identifies the active pending transition. |

The store uses domain validation for project updates. The template registry defines the selection and image rules. Rejected project edits keep the current project intact. A selection conflict records the pending request in UI state.

## Selection transitions

1. Call `requestSelection(change)` with the requested selection.
2. If the result is `transition-conflict`, read the request ID and conflicts.
3. To abandon the request, call `cancelTransition(id)`.
4. To apply the request, submit the explicit choices in one call to `resolveTransition(id, choices)`.

`removeImageIds` lists the exact layers to remove. `clearDate: true` clears the date. `resetFontSizes` lists the conflicting fields that can adopt the target template defaults. The store accepts each choice only for a corresponding conflict. A resolution with remaining conflicts leaves all project data intact.

A valid resolution publishes the new selection, project edits, and cleared pending state together. A new request that produces conflicts replaces the pending request. A successful project change invalidates the old request. UI-only edits such as zoom keep the request active. `clearInteraction` clears the active image and pending request.

## Image layers and typography

Supply a unique layer ID and a stable asset ID for each image. New images go at the front. If a template is selected, the store can create the default transform. A caller can supply a valid transform for an incomplete draft.

`addImageLayer({ id, assetId, select: true })` adds and selects a layer in one update. Callers that omit `select` retain the current active layer. `getProjectEpoch()` advances on successful history restoration, reset, or accepted project replacement. Reset and replacement can advance the epoch even when the composition is unchanged. The upload coordinator uses it to invalidate asynchronous work. The epoch is outside the project snapshot.

`reorderImageLayers` takes every current ID once, from back to front. Forward moves one step toward the front. If the active image is removed, the store selects the nearest surviving image in front, then behind. With no surviving image, the active selection is empty.

Transforms apply independently to each layer. Crop edits use normalized source coordinates. Reset uses the current template dimensions to center the original image and restore the full crop.

The [runtime registry](image-editor.md) owns original Blobs, decoded images, and thumbnail URLs separately from the store. Image layer removal releases decoded resources when the last reference disappears. The registry retains a bounded set of detached originals.

Typography actions change font sizes. The current template supplies the allowed ranges and defaults. The template also supplies font families, colors, positions, and rotation.

## Selectors

| Area | Selectors |
| --- | --- |
| Composition | `project`, `selection`, `player`, `team`, `images`, `typography` |
| Catalog | `template`, `frame`, `teamEntry`, `availableSeries`, `availableTemplates`, `compatibleFrames`, `imageLimits` |
| Interaction | `activeImage`, `pendingConflicts` |
| Validation | `draftValidation`, `completedValidation`, `canExport` |

Selectors resolve catalog entries from selection IDs. `teamEntry` resolves the active team. `store.teams` exposes the indexed lists, lookups, and search. `canExport` reflects completed-card validation of project metadata. File decoding and availability are separate checks.

## Example

```tsx
"use client";

import { useState, type ReactNode } from "react";
import type { TemplateCatalog } from "../domain/cards/catalog.mts";
import type { TeamCatalog } from "../domain/cards/team-catalog.mts";
import { createEditorStore } from "./editor-store.mts";
import { EditorStoreProvider } from "./editor-store-provider.mts";

export function EditorSession({ catalog, teams, children }: { catalog: TemplateCatalog; teams: TeamCatalog; children: ReactNode }) {
  const [store] = useState(() => createEditorStore(catalog, teams));
  return <EditorStoreProvider store={store}>{children}</EditorStoreProvider>;
}
```

Inside the provider, select one value with `useEditorStore((state, select) => select.player(state).name)`. Select a method with `useEditorStore((state) => state.actions.setPlayerName)`. In a vanilla caller, use `store.getState().actions` and `store.selectors`.

`useEditorStoreApi()` gives event handlers access to the store in the current provider. The player and typography controls use `getState()` to associate temporary input with the current project snapshot. React components use `useEditorStore` to subscribe to values.

## Session history and future persistence

The store records frozen composition snapshots outside the project. It publishes a validated project and its history in one update. `canUndo`, `canRedo`, `undoCount`, and `redoCount` expose history availability. Undo and Redo keep applicable editor controls and clear pending selection requests.

A confirmed selection resolution and a completed Canvas gesture each count as one edit. Text edits, continuous sliders, and multi-file uploads can pass a group token to the existing validated actions. See [editor history](editor-history.md) for boundaries, asset retention, and budget rules.

Future persistence can write `store.getState().project` with its schema version and keep image bytes in separate asset records. Use `replaceProject` to validate a restored snapshot, clear transient UI, and establish a new history baseline. Storage transactions, migrations, and orphaned asset cleanup remain open.

`resetProject` returns to the blank catalog draft and clears transient UI state. The UI requests confirmation before it invokes Reset All. Undo can restore the card and the originals still owned by history.
