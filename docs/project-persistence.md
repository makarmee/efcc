# EFCC project persistence

## Records and validation

The browser opens IndexedDB database `efcc` at version 1. The `projects` object store uses the key `active`. Its record contains format version 1, a monotonic revision, a unique commit ID, a save timestamp, and the editor's serializable composition snapshot. The snapshot has its own schema version. The `assets` store uses the stable asset ID as the key. Each record contains the original filename, PNG MIME type, dimensions, and original Blob.

The persistence layer reads the project and its required originals in one read transaction. It checks the record format and validates the draft against the active card and team catalogs. Startup checks asset metadata, PNG structure, dimensions, and the runtime resource budget. It decodes only the originals referenced by the active composition, one at a time, and checks actual transparency. It publishes the validated card and registers the original IDs together, then enables editing and Auto Save. Those decoded resources serve the first preview. A blank database becomes ready without writing the default draft.

The IndexedDB version controls object-store upgrades. The record format and composition schema versions control validation and migration. The initial database upgrade creates both stores. A future migration should read and validate its source version, convert records and references explicitly, validate the result, then commit it transactionally. Unsupported versions and invalid data enter recovery, where the original records are protected pending a user decision.

## Auto Save and transactions

Zustand owns the active composition. Auto Save watches its validated project snapshots. It saves after a provisional 750 ms idle interval, with a 3-second maximum wait once an unsaved burst starts. A write already in progress finishes before another begins. Edits during a write coalesce into a later pass that captures the latest snapshot. Equivalent compositions, theme changes, loading states, and other editor interaction state require no write.

Each write acquires temporary ownership of its referenced originals. That ownership counts under the existing 64 MiB runtime encoded-image ceiling and ends after completion or failure. The write transaction checks the previous revision and commit ID, adds required assets, removes obsolete persisted assets, and updates the active record. All changes commit together. Metadata edits reuse existing Blob records for stable asset IDs. The status reports “Saved locally” only after the write transaction completes.

History remains in the session. Saving a removal can delete the original from IndexedDB while history still owns the runtime Blob. Undo can restore that original and save it again. Startup hydration starts with empty history. Reset All remains an undoable store operation. Its blank draft saves normally and the same transaction removes obsolete persisted assets.

## Tabs, errors, and recovery

Each tab compares its last observed revision and commit ID with the committed record inside the write transaction. A stale tab keeps its unsaved card and stops automatic writing. The user can choose “Replace saved card” and confirm saving the current tab over the revision shown by the conflict. The transaction still checks that revision, so a third change requires a fresh confirmation. To open the newer saved card, reload the page. A reload ends that tab's unsaved editing session.

Failed writes preserve the last committed records and keep the current card editable. Retry reconnects or tries the pending save. Unavailable storage, blocked upgrades, and invalid or incomplete saved cards leave a usable session. Editing in a recovery state keeps the saved data protected. Explicit replacement uses the current tab's card and the same revision check. Auto Save pauses after an error until the user acts.

## Browser lifecycle and privacy

When the document becomes hidden, on `pagehide`, and when the editor is detached, the coordinator attempts to flush pending work. The **EFCC home** link also waits for active and queued saves before leaving `/editor`. If saving fails it keeps the draft in the editor. A retained session can keep its history. A hard reload or closed session restores the last committed project with empty history. IndexedDB belongs to the website origin, so moving the editor from `/` to `/editor` requires no database or project record migration. A browser can terminate before pending transactions finish, so recent unsaved edits may be lost. [Visibility change](https://developer.mozilla.org/en-US/docs/Web/API/Document/visibilitychange_event) · [Page hide](https://developer.mozilla.org/en-US/docs/Web/API/Window/pagehide_event)

Projects and uploaded image bytes remain in the current browser profile and origin. The save path uses no network storage or image processing. The theme keeps its existing Local Storage settings. Browser storage can be cleared or evicted. `navigator.storage.estimate()` reports an origin-wide estimate whose available space can change. EFCC uses actual transaction results for quota handling and leaves browser persistence permissions to the user. [Storage estimates](https://developer.mozilla.org/en-US/docs/Web/API/StorageManager/estimate) · [Browser quotas and eviction](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)

Restoration checks each stored original's PNG structure and raster before either browser decoder runs. A validation or decoder failure uses the existing recovery path, which retains the saved record. [PNG validation and browser coverage](testing-and-optimization.md#png-validation-and-image-resources)

## Performance findings

The final headless Edge runs measured a small card transaction at about 24 ms in Turbopack development and 13 ms in production. A populated card with three original PNGs, including a 4,096 × 1,900 PNG, stored 2,082,687 encoded bytes. Its write took about 37 ms in development and 29 ms in production. Repeated typography edits, grouped transforms, and their metadata-only saves added zero asset writes.

After a graceful browser restart with the same profile, navigation to the verified preview took about 2.0 seconds in development and 1.0 second in production. The checks matched the composition, original PNG hashes, and rendered pixels. These timings include browser and application work on the test machine. Storage latency and decode costs vary by browser and device.
