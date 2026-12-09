import type { EditorStore } from "../../stores/editor-store.mts";
import type { CardDimensions } from "../cards/card-rules.mts";
import { decodeImageResource, preparePlayerPng, type ImageResource } from "./browser-png.mts";

const MAX_LIVE_PIXELS = 32_000_000;
const MAX_SESSION_BYTES = 64 * 1024 * 1024;
const MAX_RETAINED_BYTES = 32 * 1024 * 1024;
const MAX_RETAINED_ASSETS = 32;

type OriginalImage = {
  readonly id: string;
  readonly name: string;
  readonly blob: Blob;
  readonly mimeType: "image/png";
  readonly dimensions: CardDimensions;
};
type RuntimeState =
  | { status: "ready"; resource: ImageResource }
  | { status: "retained" }
  | { status: "loading" }
  | { status: "error"; message: string };
export type RuntimeImage = OriginalImage & RuntimeState;

type UploadState = { busy: boolean; added: number; errors: readonly string[] };
const initialUpload: UploadState = { busy: false, added: 0, errors: [] };
const uploadBusy = "Wait for the current upload to finish.";
const uploadExpired = "The card selection changed or the project was reset. Choose the files again.";
const limitReached = "This template has reached its image limit.";
const describeError = (error: unknown) => error instanceof Error ? error.message : "The image could not be loaded.";

export function createEditorImageRuntime(store: EditorStore, loaders = { preparePlayerPng, decodeImageResource }) {
  const entries = new Map<string, RuntimeImage>();
  const listeners = new Set<() => void>();
  const uploadListeners = new Set<() => void>();
  let references = new Set<string>();
  let latestUpload = initialUpload;
  let version = 0;
  let connected = false;
  let generation = 0;
  let decoder: Promise<unknown> = Promise.resolve();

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

  function assertMemory(dimensions: CardDimensions, bytes = 0) {
    let pixels = dimensions.width * dimensions.height;
    for (const entry of entries.values()) {
      if (entry.status === "ready") pixels += entry.dimensions.width * entry.dimensions.height;
      if (references.has(entry.id)) bytes += entry.blob.size;
    }
    if (pixels > MAX_LIVE_PIXELS || bytes > MAX_SESSION_BYTES) {
      throw new Error("This session has reached its image memory limit. Remove a layer or use a smaller PNG.");
    }
  }

  function prune() {
    const retained = [...entries.values()].filter((entry) => !references.has(entry.id));
    let bytes = retained.reduce((sum, entry) => sum + entry.blob.size, 0);
    let total = bytes + [...entries.values()].filter((entry) => references.has(entry.id)).reduce((sum, entry) => sum + entry.blob.size, 0);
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

  function restore(entry: OriginalImage) {
    const pending = { ...entry, status: "loading" } as const;
    entries.set(entry.id, pending);
    void runDecode(async () => {
      const isCurrent = () => connected && references.has(entry.id) && entries.get(entry.id) === pending;
      if (!isCurrent()) return;
      try {
        assertMemory(entry.dimensions);
        const resource = await loaders.decodeImageResource(entry.blob, entry.dimensions);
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
    const next = new Set(store.getState().project.images.map(({ assetId }) => assetId));
    if (next.size === references.size && [...next].every((id) => references.has(id))) return;
    references = next;
    for (const entry of entries.values()) {
      if (references.has(entry.id)) {
        if (entry.status === "retained") restore(entry);
      } else if (entry.status !== "retained") {
        const { id, name, blob, mimeType, dimensions } = entry;
        if (entry.status === "ready") entry.resource.release();
        entries.set(id, { id, name, blob, mimeType, dimensions, status: "retained" });
      }
    }
    prune();
    publishImages();
  }

  function connect() {
    connected = true;
    const unsubscribe = store.subscribe((state, previous) => {
      if (state.project.images !== previous.project.images) reconcile();
    });
    reconcile();
    return () => {
      unsubscribe();
      connected = false;
      generation++;
      for (const entry of entries.values()) if (entry.status === "ready") entry.resource.release();
      entries.clear();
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
    for (const file of files) {
      if (!connected || started !== generation) return;
      try {
        const { dimensions, resource } = await runDecode(async () => {
          checkSlot();
          return loaders.preparePlayerPng(file, (size) => {
            checkSlot();
            assertMemory(size, file.size);
          });
        });
        let id: string | undefined;
        try {
          checkSlot();
          const words = crypto.getRandomValues(new Uint32Array(4));
          const suffix = Array.from(words, (word) => word.toString(16).padStart(8, "0")).join("");
          id = `asset-${suffix}`;
          entries.set(id, { id, name: file.name, blob: file, mimeType: "image/png", dimensions, status: "ready", resource });
          const result = store.getState().actions.addImageLayer({ id: `image-${suffix}`, assetId: id, select: true });
          if (result.status !== "applied") {
            throw new Error(result.status === "invalid-input" ? result.issues[0]?.message : "The editor could not add this layer.");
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
    if (connected && started === generation) publishUpload({ busy: false, added, errors });
  }

  return {
    connect,
    upload,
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
