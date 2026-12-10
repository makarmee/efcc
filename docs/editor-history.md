# EFCC editor history

## Snapshots and capacity

Each editor store owns its history for the current session. The Zustand project is the current card. The history stores frozen prior and future composition snapshots. Snapshots share unchanged values and refer to original images by asset ID. The project schema and serialized project contain no history, UI state, or binary data.

The provisional capacity is 50 combined Undo and Redo entries. The store can configure it at initialization. New entries evict the oldest Undo entries at capacity. An open editing group temporarily holds one baseline before it becomes an entry. The selectors include this edit in Undo availability and cap the Undo count at the configured capacity.

The store records validated changes to the card selection, frame, player details, team, typography, and player image layers. It also records transformation resets, confirmed selection conflicts, and confirmed Reset All. Theme, zoom, Fit, section and tab state, selection, search, dialogs, loading, runtime decoding, validation failures, and no-ops leave history alone.

## Navigation and editing groups

Undo and Redo validate the target draft and check that its images can be restored. A successful action changes the project and both stacks in one store update. Navigation keeps the current tab and zoom, preserves a surviving image selection, and clears any pending selection conflict. A new discrete edit discards the Redo branch. A failed or unchanged edit preserves it.

Focused text, numeric, and date fields apply valid values to the preview as the user edits. A field closes its group on blur, Enter, or unmount. Temporary invalid values stay in the control. Text composition commits after the input method finishes. Undo and Redo replace the project used by any temporary draft. A group that returns to its starting composition keeps the previous history and Redo branch.

A font-size slider applies live values during a pointer gesture and closes the group on release or interruption. Keyboard slider steps are discrete edits. An unrelated composition edit seals the previous group. Undo seals a changed group and undoes it in the same operation. Redo is unavailable while a changed group is open. A deliberate rollback can restore the group's baseline and keep the previous Redo branch.

Canvas drag, resize, and rotation update the preview during the gesture and commit at the end. Gesture completion clears matrix skew and ignores floating-point jitter below a billionth of a transform unit. Cancellation, an unchanged transform, and image selection alone produce no entry. Crop Apply commits once. Cancel discards the crop draft.

A multi-file upload groups its successful adds. Validation feedback remains per file. A failed file creates no entry. If an unrelated composition edit interrupts the upload between files, it closes the group. Later successful files start a new group. Undo, Redo, Reset All, and replacement advance the project epoch on successful restoration or reset. Pending uploads, Canvas gestures, crop drafts, and selection conflicts then use the restored project as their boundary.

## Original images and memory

The runtime registry tracks asset IDs for the current project, retained Undo and Redo entries, and an open group's baseline. Only the current composition owns decoded resources. When its last layer reference disappears, the registry releases the bitmap and thumbnail URL. Restoration queues a new decode from the original Blob, with one decode at a time.

The 64 MiB encoded-byte budget covers current, historical, and cached originals. Each asset counts once, even when many snapshots reference it. The unowned cache retains at most 32 originals and 32 MiB. History-pinned originals use the shared 64 MiB budget. This lets Reset All remain undoable when a card's valid originals total more than 32 MiB.

The budget gives priority to current and transaction-owned assets. The cache uses any space left by these assets and retained history. If owned assets exceed the total, the store evicts the farthest Redo entries from a pending group, then the oldest Undo entries, until the originals fit. The runtime releases an original when its last history owner disappears and the current card has no reference. The header reports byte-budget eviction. An edit fails if its required current and transaction assets cannot fit.

Before navigation, the store checks that all required originals exist and that the target fits the decoded pixel budget. A failed preflight leaves the card and history pointers intact. The preview can load after the composition is restored. If decoding fails, the layer remains in the composition and its source remains available. The layer list shows the error and lets the user retry the preview. A stale decode releases its output when the current composition no longer wants it.

## Reset, replacement, and shortcuts

Reset All asks for confirmation and restores the default draft and its initial editor controls. Undo can restore the prior draft, including image sources. Redo reapplies the reset. These operations trigger Auto Save. IndexedDB hydration uses the project replacement boundary and starts a clean history after associating the original Blobs with their asset IDs. See [project persistence](project-persistence.md).

The header exposes the current Undo and Redo availability. Use Ctrl+Z or Cmd+Z to undo, and Ctrl+Shift+Z or Cmd+Shift+Z to redo. These shortcuts apply to the active editor. Text and date fields, editable content, input method composition, and open dialogs keep their native keyboard behavior.

## Known limitations

History ends when the editor session closes or reloads. The last committed card can still restore from IndexedDB. A same-tab navigation can keep the editor cached. While it is hidden, the runtime closes decoded resources and retains the bounded originals that the editor will need on return. The entry limit remains provisional. The image-element fallback can accept a malformed PNG stream that the bitmap decoder rejects. Broader cross-browser PNG validation is deferred to Phase 13.
