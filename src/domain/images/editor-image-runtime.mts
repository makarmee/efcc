import type { EditorStore } from "../../stores/editor-store.mts";
import { getHistoryAssetIds, type HistoryAssetPolicy } from "../../stores/editor-history.mts";
import type { CardDimensions } from "../cards/card-rules.mts";
import type { EditorState } from "../cards/editor-state.mts";
import { imageAssetIds, type BottomEffects, type ImageCrop, type PlayerImage } from "../cards/player-image.mts";
import { ALPHA_MASK_MIME_TYPE } from "./alpha-mask.mts";
import { createMaskedImageResource, decodeImageResource, dimensionsMatch, preparePlayerImage, type ImageResource } from "./browser-image.mts";
import { inspectPlayerImage, MAX_PLAYER_IMAGE_BYTES, type PlayerImageMimeType } from "./player-image-file.mts";

const MAX_LIVE_PIXELS = 32_000_000;
const MAX_SESSION_BYTES = 64 * 1024 * 1024;
const MAX_RETAINED_BYTES = 32 * 1024 * 1024;
const MAX_RETAINED_ASSETS = 32;

export type OriginalImage = {
  readonly id: string;
  readonly name: string;
  readonly blob: Blob;
  readonly mimeType: PlayerImageMimeType;
  readonly dimensions: Readonly<CardDimensions>;
};
type MaskAsset = Omit<OriginalImage, "mimeType"> & {
  readonly mimeType: typeof ALPHA_MASK_MIME_TYPE;
  readonly sourceId: string;
};
type AssetSource = OriginalImage | MaskAsset;
type RuntimeState =
  | { status: "ready"; resource: ImageResource }
  | { status: "retained" }
  | { status: "loading" }
  | { status: "error"; message: string };
export type RuntimeImage = AssetSource & RuntimeState;

type UploadState = { busy: boolean; added: number; errors: readonly string[] };
const initialUpload: UploadState = { busy: false, added: 0, errors: [] };
const uploadBusy = "Wait for the current upload to finish.";
const uploadExpired = "The selected card or project changed during this upload. Choose the files again.";
const limitReached = "This template has reached its image limit.";
const describeError = (error: unknown) => error instanceof Error ? error.message : "The image could not be loaded.";

function sourceOf(asset: AssetSource): AssetSource {
  const { id, name, blob, dimensions } = asset;
  return asset.mimeType === ALPHA_MASK_MIME_TYPE
    ? { id, name, blob, mimeType: asset.mimeType, dimensions, sourceId: asset.sourceId }
    : { id, name, blob, mimeType: asset.mimeType, dimensions };
}

function retainedImage(image: AssetSource): RuntimeImage {
  return { ...sourceOf(image), status: "retained" };
}

function assetSuffix() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (word) => word.toString(16).padStart(8, "0")).join("");
}

export function createEditorImageRuntime(store: EditorStore, loaders: {
  preparePlayerImage: typeof preparePlayerImage;
  decodeImageResource: typeof decodeImageResource;
  createMaskedImageResource?: typeof createMaskedImageResource;
} = { preparePlayerImage, decodeImageResource }) {
  const entries = new Map<string, RuntimeImage>();
  const listeners = new Set<() => void>();
  const uploadListeners = new Set<() => void>();
  const originalLeases = new Map<string, number>();
  let references = new Set<string>();
  let historyReferences = new Set<string>();
  let latestUpload = initialUpload;
  let version = 0;
  let connected = false;
  let generation = 0;
  let decoder: Promise<unknown> = Promise.resolve();
  const maskDecode = loaders.createMaskedImageResource ?? createMaskedImageResource;

  function publishImages() {
    version++;
    for (const notify of listeners) notify();
  }

  function publishUpload(state: UploadState) {
    latestUpload = state;
    for (const notify of uploadListeners) notify();
  }

  function runDecode<Value>(task: () => Promise<Value>) {
    const request = decoder.then(task);
    decoder = request.catch(() => undefined);
    return request;
  }

  function assertMemory(dimensions: CardDimensions, bytes = 0, includePending = false) {
    let pixels = dimensions.width * dimensions.height;
    for (const entry of entries.values()) {
      if (entry.status === "ready" || (includePending && references.has(entry.id))) pixels += entry.dimensions.width * entry.dimensions.height;
      if (references.has(entry.id) || originalLeases.has(entry.id)) bytes += entry.blob.size;
    }
    if (pixels > MAX_LIVE_PIXELS || bytes > MAX_SESSION_BYTES) {
      throw new Error("This session has reached its image memory limit. Remove a layer or use a smaller image.");
    }
  }

  const policy: HistoryAssetPolicy = {
    maxEncodedBytes: MAX_SESSION_BYTES,
    sizeOf: (id) => entries.get(id)?.blob.size,
    pinnedIds: () => originalLeases.keys(),
    checkRestore(project) {
      const problem = checkAssetLinks(project, entries);
      if (problem) return problem;
      let pixels = 0;
      for (const id of imageAssetIds(project.images)) {
        const entry = entries.get(id)!;
        pixels += entry.dimensions.width * entry.dimensions.height;
      }
      if (pixels > MAX_LIVE_PIXELS) return "This card would exceed the decoded image budget. Remove a layer or use a smaller image.";
    },
  };

  function checkAssetLinks(project: EditorState, assets: ReadonlyMap<string, AssetSource>) {
    for (const { assetId, maskId } of project.images) {
      const source = assets.get(assetId);
      if (!source || source.mimeType === ALPHA_MASK_MIME_TYPE) {
        return "An original player image is missing. Reopen the project with the original image files.";
      }
      if (maskId) {
        const mask = assets.get(maskId);
        if (mask?.mimeType !== ALPHA_MASK_MIME_TYPE || mask.sourceId !== source.id
          || !dimensionsMatch(mask.dimensions, source.dimensions)) {
          return "An image mask is missing or does not match its original image.";
        }
      }
    }
  }

  function decode(entry: AssetSource, available: ReadonlyMap<string, RuntimeImage>) {
    if (entry.mimeType !== ALPHA_MASK_MIME_TYPE) return loaders.decodeImageResource(entry.blob, entry.dimensions, entry.mimeType);
    const source = available.get(entry.sourceId);
    if (source?.status !== "ready") throw new Error("The mask's original image could not be loaded.");
    return maskDecode(source.resource.image, entry.blob, entry.dimensions);
  }

  function prune() {
    const retained = [...entries.values()].filter(({ id }) => !references.has(id) && !historyReferences.has(id) && !originalLeases.has(id));
    let bytes = retained.reduce((sum, entry) => sum + entry.blob.size, 0);
    let total = [...entries.values()].reduce((sum, entry) => sum + entry.blob.size, 0);
    let count = retained.length;
    for (const entry of retained) {
      if (bytes <= MAX_RETAINED_BYTES && total <= MAX_SESSION_BYTES && count <= MAX_RETAINED_ASSETS) break;
      if (entry.status === "ready") entry.resource.release();
      entries.delete(entry.id);
      bytes -= entry.blob.size;
      total -= entry.blob.size;
      count--;
    }
  }

  function restore(entry: AssetSource) {
    const pending = { ...entry, status: "loading" } as const;
    entries.set(entry.id, pending);
    void runDecode(async () => {
      const isCurrent = () => connected && references.has(entry.id) && entries.get(entry.id) === pending;
      if (!isCurrent()) return;
      try {
        assertMemory(entry.dimensions);
        const resource = await decode(entry, entries);
        if (!isCurrent()) {
          resource.release();
          return;
        }
        entries.set(entry.id, { ...entry, status: "ready", resource });
      } catch (error) {
        if (!isCurrent()) return;
        entries.set(entry.id, { ...entry, status: "error", message: describeError(error) });
      }
      publishImages();
    });
  }

  function reconcile() {
    const { project, history } = store.getState();
    const next = imageAssetIds(project.images);
    const pinned = getHistoryAssetIds(history);
    const sameRefs = (a: Set<string>, b: Set<string>) => a.size === b.size && [...a].every((id) => b.has(id));
    if (sameRefs(next, references) && sameRefs(pinned, historyReferences)) return;
    const previouslyPinned = historyReferences;
    references = next;
    historyReferences = pinned;
    for (const entry of entries.values()) {
      if (!references.has(entry.id)) {
        const { id } = entry;
        if (entry.status === "ready") entry.resource.release();
        if (previouslyPinned.has(id) && !pinned.has(id) && !originalLeases.has(id)) entries.delete(id);
        else if (entry.status !== "retained") entries.set(id, retainedImage(entry));
      }
    }
    // Queue originals ahead of their dependent masks.
    for (const id of [...new Set(project.images.map(({ assetId }) => assetId)), ...references]) {
      const entry = entries.get(id);
      if (entry?.status === "retained") restore(entry);
    }
    prune();
    publishImages();
  }

  function acquireOriginals(project: EditorState) {
    const assets = [...imageAssetIds(project.images)].map((id) => {
      const asset = entries.get(id);
      if (!asset) throw new Error("A player image or mask is unavailable. Remove or re-add that layer, then retry.");
      return sourceOf(asset);
    });
    for (const { id } of assets) originalLeases.set(id, (originalLeases.get(id) ?? 0) + 1);
    let released = false;
    return {
      assets,
      release() {
        if (released) return;
        released = true;
        for (const { id } of assets) {
          const count = originalLeases.get(id) ?? 0;
          if (count > 1) originalLeases.set(id, count - 1);
          else {
            originalLeases.delete(id);
            if (!imageAssetIds(store.getState().project.images).has(id) && !historyReferences.has(id)) entries.delete(id);
          }
        }
      },
    };
  }

  async function restoreSavedProject(project: EditorState, originals: readonly AssetSource[], wanted: () => boolean) {
    const startGeneration = generation;
    const epoch = store.getProjectEpoch();
    const current = () => wanted() && connected && generation === startGeneration && store.getProjectEpoch() === epoch;
    const required = imageAssetIds(project.images);
    if (required.size !== originals.length || originals.some(({ id }) => !required.delete(id) || entries.has(id))) {
      throw new Error("The saved player image sources do not match the card.");
    }
    const problem = checkAssetLinks(project, new Map(originals.map((entry) => [entry.id, entry])));
    if (problem) throw new Error(problem);
    const bytes = originals.reduce((sum, asset) => sum + asset.blob.size, 0);
    const pixels = originals.reduce((sum, { dimensions }) => sum + dimensions.width * dimensions.height, 0);
    const held = [...entries.values()];
    const heldBytes = held.reduce((sum, asset) => sum + asset.blob.size, 0);
    const heldPixels = held.reduce((sum, asset) =>
      sum + (asset.status === "ready" ? asset.dimensions.width * asset.dimensions.height : 0), 0);
    if (heldBytes + bytes > MAX_SESSION_BYTES || heldPixels + pixels > MAX_LIVE_PIXELS) {
      throw new Error("The saved player images exceed the editor’s resource limits.");
    }
    const staged = new Map<string, Extract<RuntimeImage, { status: "ready" }>>();
    let adopted = false;
    try {
      const ordered = [...originals.filter((asset) => asset.mimeType !== ALPHA_MASK_MIME_TYPE),
        ...originals.filter((asset) => asset.mimeType === ALPHA_MASK_MIME_TYPE)];
      for (const original of ordered) {
        if (!current()) return false;
        const resource = await runDecode(async () => {
          if (!current()) return undefined;
          if (original.mimeType !== ALPHA_MASK_MIME_TYPE) {
            const { dimensions, mimeType } = await inspectPlayerImage(original.blob);
            if (!current()) return undefined;
            if (mimeType !== original.mimeType || !dimensionsMatch(dimensions, original.dimensions, mimeType !== "image/png")) {
              throw new Error(`The saved metadata for "${original.name}" does not match its image content.`);
            }
          }
          return decode(original, staged);
        });
        if (resource) staged.set(original.id, { ...sourceOf(original), status: "ready", resource });
      }
      if (!current()) return false;
      for (const asset of staged.values()) entries.set(asset.id, asset);
      const result = store.getState().actions.replaceProject(project);
      if (result.status !== "applied" && result.status !== "noop") throw new Error("The saved card could not be restored.");
      adopted = true;
      return true;
    } finally {
      if (!adopted) {
        for (const asset of staged.values()) {
          if (entries.get(asset.id) === asset) entries.delete(asset.id);
          asset.resource.release();
        }
      }
    }
  }

  function connect() {
    connected = true;
    const detachPolicy = store.attachHistoryAssets(policy);
    const unsubscribe = store.subscribe((state, previous) => {
      if (state.project.images !== previous.project.images || state.history !== previous.history) reconcile();
    });
    reconcile();
    return (keepSession = false) => {
      const group = store.getState().history.group;
      if (keepSession && group) store.getState().actions.finishHistoryTransaction(group.key);
      unsubscribe();
      detachPolicy();
      connected = false;
      generation++;
      for (const entry of entries.values()) {
        if (entry.status === "ready") entry.resource.release();
        if (keepSession && entry.status !== "retained") entries.set(entry.id, retainedImage(entry));
      }
      if (!keepSession) {
        entries.clear();
        historyReferences.clear();
      }
      references.clear();
      publishImages();
      publishUpload(initialUpload);
    };
  }

  async function upload(files: readonly File[]) {
    if (!connected || files.length === 0) return;
    if (latestUpload.busy) {
      publishUpload({ ...latestUpload, errors: [uploadBusy] });
      return;
    }
    const started = generation;
    const epoch = store.getProjectEpoch();
    const selection = store.getState().project.selection;
    const group = files.length > 1 ? Symbol() : undefined;
    const current = () => connected && started === generation && epoch === store.getProjectEpoch()
      && store.getState().project.selection === selection && !store.getState().ui.pendingTransition;
    const checkSlot = () => {
      if (!current()) throw new Error(uploadExpired);
      const state = store.getState();
      const limits = store.selectors.imageLimits(state);
      if (!store.selectors.template(state)) throw new Error("Choose a template before adding images.");
      if (limits?.max != null && state.project.images.length >= limits.max) throw new Error(limitReached);
    };

    publishUpload({ busy: true, added: 0, errors: [] });
    const errors: string[] = [];
    let added = 0;
    for (const [index, file] of files.entries()) {
      if (!connected || started !== generation) return;
      try {
        const { dimensions, mimeType, resource } = await runDecode(async () => {
          checkSlot();
          return loaders.preparePlayerImage(file, (size) => {
            checkSlot();
            assertMemory(size, file.size, true);
          });
        });
        let id: string | undefined;
        try {
          checkSlot();
          assertMemory(dimensions, file.size, true);
          const suffix = assetSuffix();
          id = `asset-${suffix}`;
          entries.set(id, { id, name: file.name, blob: file, mimeType, dimensions, status: "ready", resource });
          const result = store.getState().actions.addImageLayer(
            { id: `image-${suffix}`, assetId: id, select: true }, group, group !== undefined && index === files.length - 1,
          );
          if (result.status !== "applied") {
            const message = result.status === "invalid-input" ? result.issues[0]?.message
              : "message" in result ? result.message : "The editor could not add this layer.";
            throw new Error(message);
          }
          added++;
        } catch (error) {
          if (id) entries.delete(id);
          resource.release();
          throw error;
        }
      } catch (error) {
        errors.push(`${file.name} — ${describeError(error)}`);
      }
    }
    if (connected && started === generation) {
      if (group) store.getState().actions.finishHistoryTransaction(group);
      publishUpload({ busy: false, added, errors });
    }
  }

  function applyImageEdits(layer: PlayerImage, epoch: number, { crop, mask, bottomEffects, flip }: {
    crop?: ImageCrop; mask?: { blob?: Blob }; bottomEffects?: BottomEffects;
    flip?: Pick<PlayerImage["transform"], "flipped"> & Partial<Pick<PlayerImage["transform"], "x" | "y">>;
  }) {
    const state = store.getState();
    const source = entries.get(layer.assetId);
    if (!connected || epoch !== store.getProjectEpoch() || state.ui.pendingTransition
      || state.project.images.find(({ id }) => id === layer.id) !== layer || source?.status !== "ready") {
      throw new Error("The image layer changed while editing. Close the editor and reopen the layer.");
    }
    const blob = mask?.blob;
    const id = blob && `mask-${assetSuffix()}`;
    if (id && blob) {
      if (blob.type !== ALPHA_MASK_MIME_TYPE || !blob.size || blob.size > MAX_PLAYER_IMAGE_BYTES) {
        throw new Error("The mask exceeds the image storage limit or could not be encoded.");
      }
      entries.set(id, { id, name: source.name, mimeType: ALPHA_MASK_MIME_TYPE, dimensions: source.dimensions,
        blob, sourceId: source.id, status: "retained" });
    }
    const result = state.actions.setImageEdits(layer.id, { crop, mask: mask ? { id } : undefined, bottomEffects, flip });
    if (result.status !== "applied" && result.status !== "noop") {
      if (id) entries.delete(id);
      throw new Error("message" in result ? result.message : "Could not apply the image edits.");
    }
  }

  function retry(id: string) {
    const entry = entries.get(id);
    if (!connected || !references.has(id) || entry?.status !== "error") return;
    if (entry.mimeType === ALPHA_MASK_MIME_TYPE) retry(entry.sourceId);
    restore(entry);
    publishImages();
  }

  return {
    connect,
    upload,
    acquireOriginals,
    acquireSave: acquireOriginals,
    restoreSavedProject,
    applyImageEdits,
    applyMask: (layer: PlayerImage, epoch: number, blob?: Blob) => applyImageEdits(layer, epoch, { mask: { blob } }),
    retry,
    get: (id: string) => entries.get(id),
    getVersion: () => version,
    subscribe(notify: () => void) {
      listeners.add(notify);
      return () => { listeners.delete(notify); };
    },
    uploadState: () => latestUpload,
    subscribeUpload(notify: () => void) {
      uploadListeners.add(notify);
      return () => { uploadListeners.delete(notify); };
    },
  };
}

export type EditorImageRuntime = ReturnType<typeof createEditorImageRuntime>;
