import assert from "node:assert/strict";
import { test } from "node:test";
import type { ImageResource } from "../src/domain/images/browser-image.mts";
import { createEditorImageRuntime } from "../src/domain/images/editor-image-runtime.mts";
import { templateCatalogSchema } from "../src/domain/cards/catalog.mts";
import { createInitialEditorDraft } from "../src/domain/cards/editor-state.mts";
import { developmentCatalog } from "../src/domain/cards/fixtures/development-catalog.mts";
import { developmentTeams } from "../src/domain/cards/fixtures/development-teams.mts";
import { teamCatalogSchema } from "../src/domain/cards/team-catalog.mts";
import { createEditorStore, createEditorStoreFromProject } from "../src/stores/editor-store.mts";

const catalog = templateCatalogSchema.parse(developmentCatalog);
const teams = teamCatalogSchema.parse(developmentTeams);
const tick = () => new Promise(setImmediate);
const fixture = (name: string, blob = new Blob(["png"])) => new File([blob], name);

function setup(capacity?: number) {
  const store = createEditorStore(catalog, teams, { historyCapacity: capacity });
  const state = store.getState;
  return { store, state, actions: state().actions, project: () => state().project,
    undoCount: () => store.selectors.undoCount(state()), redoCount: () => store.selectors.redoCount(state()) };
}

function setupImages(options: {
  capacity?: number;
  prepare?: (file: File) => Promise<void>;
  restore?: () => Promise<void>;
} = {}) {
  const editor = setup(options.capacity);
  const tracked: { releases: number }[] = [];
  const dimensions = { width: 20, height: 40 };
  function resource(): ImageResource {
    const usage = { releases: 0 };
    tracked.push(usage);
    return {
      image: {} as ImageBitmap, thumbnailUrl: "blob:test", mask: { width: 1, height: 1, runs: [] },
      release: () => { usage.releases++; },
    };
  }
  const runtime = createEditorImageRuntime(editor.store, {
    async preparePlayerImage(file, beforeDecode) {
      if (file.name === "invalid.png") throw new Error("Invalid PNG");
      beforeDecode(dimensions);
      await options.prepare?.(file);
      return { dimensions, mimeType: "image/png", resource: resource() };
    },
    async decodeImageResource() {
      await options.restore?.();
      return resource();
    },
  });
  const dispose = runtime.connect();
  return { ...editor, runtime, tracked, dispose };
}

test("history starts empty, records meaningful projects and restores them atomically", () => {
  const { store, state, actions, project, undoCount, redoCount } = setup();
  assert.deepEqual([undoCount(), redoCount()], [0, 0]);
  assert.equal(actions.undo().status, "noop");
  assert.equal(actions.redo().status, "noop");
  const initial = project();
  actions.setPlayerName("Player");
  actions.setOverallRating(101);
  actions.selectClub("fixture-club");
  actions.setPreviewZoom(1.5);
  actions.setActiveTab("team");
  const final = project();
  assert.deepEqual([undoCount(), redoCount()], [3, 0]);
  let notifications = 0;
  const unsubscribe = store.subscribe((value) => {
    notifications++;
    assert.equal(store.selectors.draftValidation(value).success, true);
  });
  for (let i = 0; i < 3; i++) assert.equal(actions.undo().status, "applied");
  assert.equal(notifications, 3);
  assert.deepEqual(project(), initial);
  assert.deepEqual([undoCount(), redoCount()], [0, 3]);
  assert.equal(state().ui.previewZoom, 1.5);
  assert.equal(state().ui.activeTab, "team");
  for (let i = 0; i < 3; i++) assert.equal(actions.redo().status, "applied");
  assert.deepEqual(project(), final);
  assert.equal(notifications, 6);
  unsubscribe();
});

test("transient, failed, and no-op edits preserve the redo branch", () => {
  const { state, actions, redoCount } = setup();
  actions.setPlayerName("Original");
  actions.undo();
  actions.setActiveTab("images");
  actions.setPreviewZoom(1.5);
  const before = state();
  assert.equal(actions.setPlayerName("").status, "noop");
  assert.equal(actions.setOverallRating(1_000).status, "invalid-input");
  assert.equal(actions.selectNation("missing").status, "missing-reference");
  assert.equal(actions.selectImage("missing").status, "missing-reference");
  assert.equal(state(), before);
  assert.equal(redoCount(), 1);
  actions.setPlayerName("Branch");
  assert.equal(redoCount(), 0);
});

test("capacity is shared by undo and redo, with oldest past entries evicted", () => {
  const { actions, project, undoCount, redoCount } = setup(3);
  for (let i = 1; i <= 6; i++) actions.setPlayerName(`Player ${i}`);
  assert.deepEqual([undoCount(), redoCount()], [3, 0]);
  for (let i = 0; i < 3; i++) actions.undo();
  assert.equal(project().player.name, "Player 3");
  assert.equal(actions.undo().status, "noop");
  assert.deepEqual([undoCount(), redoCount()], [0, 3]);
  actions.redo();
  assert.deepEqual([undoCount(), redoCount()], [1, 2]);
  assert.equal(project().player.name, "Player 4");
});

test("the default history retains exactly 50 valid edits across a rapid 75-edit sequence", () => {
  const { store, state, actions, project, undoCount, redoCount } = setup();
  for (let i = 1; i <= 75; i++) {
    actions.setPlayerName(`Player ${i}`);
    assert.equal(store.selectors.draftValidation(state()).success, true);
  }
  assert.deepEqual([undoCount(), redoCount()], [50, 0]);
  for (let i = 74; i >= 25; i--) {
    assert.equal(actions.undo().status, "applied");
    assert.equal(project().player.name, `Player ${i}`);
    assert.equal(store.selectors.draftValidation(state()).success, true);
  }
  assert.equal(actions.undo().status, "noop");
  for (let i = 26; i <= 75; i++) {
    assert.equal(actions.redo().status, "applied");
    assert.equal(project().player.name, `Player ${i}`);
    assert.equal(store.selectors.draftValidation(state()).success, true);
  }
  assert.equal(actions.redo().status, "noop");
});

test("snapshots are immutable, serializable, and isolated per editor", () => {
  const first = setup();
  const second = setup();
  const baseline = first.project();
  first.actions.setPlayerName("First");
  assert.equal(first.state().history.past[0], baseline);
  assert.throws(() => { baseline.player.name = "Corruption"; }, TypeError);
  assert.throws(() => { baseline.images.push({} as never); }, TypeError);
  assert.equal(Object.isFrozen(first.state().history.past), true);
  assert.equal(second.undoCount(), 0);
  assert.deepEqual(JSON.parse(JSON.stringify(first.project())), first.project());
  assert.equal("history" in first.project(), false);
});

test("focused edit groups coalesce live changes and preserve redo if returned to baseline", () => {
  const { actions, project, undoCount, redoCount } = setup();
  actions.setPlayerName("Before");
  actions.setPlayerName("Redo branch");
  actions.undo();
  const key = Symbol();
  actions.setPlayerName("B", key);
  actions.setPlayerName("Br", key);
  assert.deepEqual([undoCount(), redoCount()], [2, 0]);
  actions.setPlayerName("Before", key);
  assert.equal(actions.finishHistoryTransaction(key).status, "noop");
  assert.deepEqual([undoCount(), redoCount()], [1, 1]);
  actions.setPlayerName("D", key);
  actions.setPlayerName("Done", key);
  actions.undo();
  assert.equal(project().player.name, "Before");
  actions.redo();
  assert.equal(project().player.name, "Done");
});

test("cancelling a group restores its baseline, while an independent edit seals it", () => {
  const { actions, project, undoCount, redoCount } = setup();
  actions.setOverallRating(100);
  actions.undo();
  const key = Symbol();
  actions.setOverallRating(98, key);
  actions.setOverallRating(99, key);
  assert.equal(actions.cancelHistoryTransaction(key).status, "applied");
  assert.equal(project().player.rating, null);
  assert.deepEqual([undoCount(), redoCount()], [0, 1]);
  actions.setOverallRating(98, key);
  actions.setOverallRating(99, key);
  actions.setPlayerName("Unrelated");
  assert.deepEqual([undoCount(), redoCount()], [2, 0]);
  actions.undo();
  assert.equal(project().player.rating, 99);
  actions.undo();
  assert.equal(project().player.rating, null);
});

test("a batch of successful uploads is one edit and redo restores the same IDs and originals", async () => {
  const { actions, project, runtime, tracked, dispose, undoCount } = setupImages();
  const original = fixture("a.png");
  await runtime.upload([original, fixture("invalid.png"), fixture("b.png")]);
  const uploaded = project();
  assert.equal(uploaded.images.length, 2);
  assert.equal(undoCount(), 1);
  assert.match(runtime.uploadState().errors[0], /invalid.png/);
  actions.undo();
  assert.equal(project().images.length, 0);
  assert.deepEqual(tracked.map(({ releases }) => releases), [1, 1]);
  assert.equal(runtime.get(uploaded.images[0].assetId)?.blob, original);
  actions.redo();
  assert.deepEqual(project(), uploaded);
  await tick();
  assert.equal(runtime.get(uploaded.images[0].assetId)?.status, "ready");
  await runtime.upload([fixture("invalid.png")]);
  assert.equal(undoCount(), 1);
  dispose();
});

test("image edits, resets, ordering and removal restore fields and identifiers independently", async () => {
  const { actions, project, runtime, dispose } = setupImages();
  actions.setPlayerName("Unrelated");
  await runtime.upload([fixture("a.png"), fixture("b.png")]);
  const [a, b] = project().images;
  const originals = project();
  const key = Symbol();
  actions.updateImageTransform(a.id, { x: -25, y: 41, scale: 1.4 }, key);
  actions.updateImageTransform(a.id, { rotation: 37, flipped: true }, key);
  actions.finishHistoryTransaction(key);
  actions.setImageCrop(a.id, { x: 0.1, y: 0.2, width: 0.7, height: 0.5 });
  const transformed = project();
  actions.resetImageTransform(a.id);
  const reset = project();
  actions.moveImageForward(a.id);
  const reordered = project();
  actions.removeImageLayer(a.id);
  assert.equal(runtime.get(a.assetId)?.status, "retained");
  actions.undo();
  assert.deepEqual(project(), reordered);
  assert.deepEqual(project().images.map(({ id }) => id), [b.id, a.id]);
  actions.undo();
  assert.deepEqual(project(), reset);
  actions.undo();
  assert.deepEqual(project(), transformed);
  actions.undo();
  assert.deepEqual(project().images[0].transform.crop, a.transform.crop);
  actions.undo();
  assert.deepEqual(project(), originals);
  for (let i = 0; i < 5; i++) actions.redo();
  assert.equal(project().images[0].id, b.id);
  assert.equal(project().player.name, "Unrelated");
  dispose();
});

test("confirmed conflicts and Reset All preserve all restorable data as individual edits", async () => {
  const { actions, project, state, runtime, undoCount, dispose } = setupImages();
  actions.requestSelection({ kind: "card-type", cardType: "big-time" });
  actions.setPlayerName("Player");
  actions.setCardDate("2026-12-09");
  actions.setFontSize("name", 50);
  actions.selectNation("fixture-nation");
  await runtime.upload([fixture("a.png"), fixture("b.png")]);
  const initial = project();
  const count = undoCount();
  let conflict = actions.requestSelection({ kind: "card-type", cardType: "show-time" });
  assert.equal(conflict.status, "transition-conflict");
  actions.cancelTransition(conflict.transitionId);
  assert.equal(undoCount(), count);
  conflict = actions.requestSelection({ kind: "card-type", cardType: "show-time" });
  assert.equal(conflict.status, "transition-conflict");
  const resolution = { removeImageIds: [initial.images[0].id], clearDate: true, resetFontSizes: ["name"] } as const;
  assert.equal(actions.resolveTransition(conflict.transitionId, resolution).status, "applied");
  assert.equal(undoCount(), count + 1);
  const confirmed = project();
  actions.undo();
  assert.deepEqual(project(), initial);
  actions.redo();
  assert.deepEqual(project(), confirmed);
  actions.resetProject();
  assert.deepEqual(project(), createInitialEditorDraft(catalog));
  assert.equal(state().ui.pendingTransition, null);
  assert.equal(runtime.get(confirmed.images[0].assetId)?.status, "retained");
  actions.undo();
  assert.deepEqual(project(), confirmed);
  actions.redo();
  assert.deepEqual(project(), createInitialEditorDraft(catalog));
  dispose();
});

test("typography resets and external replacement establish the intended history boundaries", () => {
  const { actions, project, undoCount, redoCount } = setup();
  actions.setFontSize("name", 45);
  const changed = project();
  actions.resetAllFontSizes();
  actions.undo();
  assert.deepEqual(project(), changed);
  assert.equal(redoCount(), 1);
  const payload = structuredClone(changed);
  actions.replaceProject(payload);
  assert.deepEqual([undoCount(), redoCount()], [0, 0]);
  payload.player.name = "Saved card";
  const restored = createEditorStoreFromProject(catalog, payload, teams);
  assert.equal(restored.status, "created");
  assert.equal(restored.store.selectors.undoCount(restored.store.getState()), 0);
  assert.equal(restored.store.getState().project.player.name, "Saved card");
});

test("original assets are released after capacity eviction and redo branch invalidation", async () => {
  const { actions, project, runtime, dispose } = setupImages({ capacity: 2 });
  await runtime.upload([fixture("capacity.png")]);
  const [first] = project().images;
  actions.removeImageLayer(first.id);
  actions.setPlayerName("One");
  assert.equal(runtime.get(first.assetId)?.status, "retained");
  actions.setPlayerName("Two");
  assert.equal(runtime.get(first.assetId), undefined);
  await runtime.upload([fixture("branch.png")]);
  const [second] = project().images;
  actions.undo();
  assert.equal(runtime.get(second.assetId)?.status, "retained");
  actions.setPlayerName("Branch");
  assert.equal(runtime.get(second.assetId), undefined);
  dispose();
});

test("encoded memory evicts old owners and keeps the current original and newest restorable entry", async () => {
  const { actions, project, runtime, state, dispose } = setupImages();
  const large = new Blob([new Uint8Array(10 * 1024 * 1024)]);
  const ids: string[] = [];
  for (let i = 0; i < 7; i++) {
    await runtime.upload([fixture(`${i}.png`, large)]);
    const [layer] = project().images;
    ids.push(layer.assetId);
    if (i < 6) actions.removeImageLayer(layer.id);
  }
  assert.equal(state().history.memoryReduced, true);
  assert.equal(runtime.get(ids[0]), undefined);
  assert.equal(runtime.get(ids[6])?.status, "ready");
  assert.ok(ids.reduce((bytes, id) => bytes + (runtime.get(id)?.blob.size ?? 0), 0) <= 64 * 1024 * 1024);
  actions.undo();
  assert.equal(project().images.length, 0);
  assert.equal(actions.undo().status, "applied");
  assert.equal(project().images[0].assetId, ids[5]);
  await tick();
  assert.equal(runtime.get(ids[5])?.status, "ready");
  dispose();
});

test("a restoration with a missing original preserves the current state and both pointers", () => {
  const { actions, state, store } = setup();
  actions.addImageLayer({ id: "unavailable", assetId: "missing" });
  actions.removeImageLayer("unavailable");
  const previous = state();
  const epoch = store.getProjectEpoch();
  assert.match(actions.undo().status, /history-error/);
  assert.equal(state(), previous);
  assert.equal(store.getProjectEpoch(), epoch);
});

test("a required asset over budget rejects the edit without discarding redo", () => {
  const { actions, state, store, redoCount } = setup();
  const detach = store.attachHistoryAssets({ maxEncodedBytes: 1, sizeOf: () => 2, checkRestore: () => undefined });
  actions.setPlayerName("Redo");
  actions.undo();
  const before = state();
  assert.equal(actions.addImageLayer({ id: "too-big", assetId: "original" }).status, "history-error");
  assert.equal(state(), before);
  assert.equal(redoCount(), 1);
  detach();
});

test("decode failure keeps the restored composition and can be retried", async () => {
  let canDecode = false;
  const { actions, project, runtime, dispose } = setupImages({
    restore: async () => { if (!canDecode) throw new Error("Preview decode failed."); },
  });
  await runtime.upload([fixture("retry.png")]);
  const [layer] = project().images;
  actions.removeImageLayer(layer.id);
  assert.equal(actions.undo().status, "applied");
  await tick();
  assert.deepEqual(project().images, [layer]);
  assert.equal(runtime.get(layer.assetId)?.status, "error");
  canDecode = true;
  runtime.retry(layer.assetId);
  await tick();
  assert.equal(runtime.get(layer.assetId)?.status, "ready");
  dispose();
});

test("undo and redo invalidate late uploads and obsolete selection conflicts", async () => {
  for (const direction of ["undo", "redo"] as const) {
    const gate = Promise.withResolvers<void>();
    const { actions, project, runtime, tracked, dispose } = setupImages({ prepare: (file) =>
      file.name === "late.png" ? gate.promise : Promise.resolve() });
    actions.requestSelection({ kind: "card-type", cardType: "big-time" });
    await runtime.upload([fixture("a.png"), fixture("b.png")]);
    actions.setCardDate("2026-12-09");
    if (direction === "redo") actions.undo();
    const pending = runtime.upload([fixture("late.png")]);
    await tick();
    const conflict = actions.requestSelection({ kind: "card-type", cardType: "highlight" });
    assert.equal(conflict.status, "transition-conflict");
    assert.equal(actions[direction]().status, "applied");
    const restored = project();
    gate.resolve();
    await pending;
    assert.equal(project(), restored);
    assert.equal(actions.resolveTransition(conflict.transitionId, {}).status, "stale-transition");
    assert.equal(tracked.at(-1)?.releases, 1);
    assert.match(runtime.uploadState().errors[0], /Choose the files again/);
    dispose();
  }
});

test("a late restoration cannot publish a decoded image for an obsolete project", async () => {
  const gate = Promise.withResolvers<void>();
  const { actions, project, runtime, tracked, dispose } = setupImages({ restore: () => gate.promise });
  await runtime.upload([fixture("slow.png")]);
  const [layer] = project().images;
  actions.removeImageLayer(layer.id);
  actions.undo();
  await tick();
  assert.equal(runtime.get(layer.assetId)?.status, "loading");
  actions.redo();
  gate.resolve();
  await tick();
  assert.equal(runtime.get(layer.assetId)?.status, "retained");
  assert.equal(tracked.at(-1)?.releases, 1);
  assert.equal(project().images.length, 0);
  dispose();
});

test("a cached editor resumes with its composition and history while releasing inactive bitmaps", async () => {
  const { actions, project, runtime, tracked, dispose, undoCount } = setupImages();
  await runtime.upload([fixture("active.png"), fixture("historical.png")]);
  const [current, removed] = project().images;
  actions.removeImageLayer(removed.id);
  const count = undoCount();
  dispose(true);
  assert.deepEqual(tracked.map(({ releases }) => releases), [1, 1]);
  assert.equal(runtime.get(current.assetId)?.status, "retained");
  assert.equal(runtime.get(removed.assetId)?.status, "retained");
  const unmount = runtime.connect();
  await tick();
  assert.equal(runtime.get(current.assetId)?.status, "ready");
  assert.equal(undoCount(), count);
  assert.equal(actions.undo().status, "applied");
  await tick();
  assert.equal(runtime.get(removed.assetId)?.status, "ready");
  unmount();
  assert.equal(runtime.get(removed.assetId), undefined);
});
