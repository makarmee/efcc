import assert from "node:assert/strict";
import { test } from "node:test";
import { createAutoSave, MAX_SAVE_WAIT, SAVE_DELAY } from "../src/domain/persistence/auto-save.mts";
import type { ProjectStorage, ReadProject, WriteProject } from "../src/domain/persistence/database.mts";
import {
  ACTIVE_PROJECT, assetIds, decodeAssetRecord, decodeProjectRecord, PersistenceError, RECORD_VERSION,
  recordRevision, sameRevision, type AssetRecord, type ProjectRecord,
} from "../src/domain/persistence/records.mts";
import { templateCatalogSchema } from "../src/domain/cards/catalog.mts";
import { developmentCatalog } from "../src/domain/cards/fixtures/development-catalog.mts";
import { createEditorStore } from "../src/stores/editor-store.mts";

const catalog = templateCatalogSchema.parse(developmentCatalog);
const tick = () => new Promise(setImmediate);
const makeRecord = (snapshot = createEditorStore(catalog).getState().project, revision = 1): ProjectRecord =>
  ({ id: ACTIVE_PROJECT, version: RECORD_VERSION, revision, commitId: `save-${revision}`, savedAt: 1, snapshot });

function fakeTime() {
  let now = 0;
  let next = 0;
  const tasks = new Map<ReturnType<typeof setTimeout>, { run: () => void; when: number }>();
  return {
    advance(ms: number) {
      now += ms;
      for (const [id, task] of tasks) {
        if (task.when <= now) {
          tasks.delete(id);
          task.run();
        }
      }
    },
    now: () => now,
    later(run: () => void, ms: number) {
      const id = ++next as unknown as ReturnType<typeof setTimeout>;
      tasks.set(id, { run, when: now + ms });
      return id;
    },
    cancel: (id: ReturnType<typeof setTimeout>) => { tasks.delete(id); },
  };
}

function setup(overrides: {
  read?: ProjectStorage["read"];
  write?: ProjectStorage["write"];
  open?: () => Promise<ProjectStorage>;
  onRestoreSnapshot?: (snapshot: unknown) => void;
  prepareProject?: (snapshot: unknown) => Promise<void> | undefined;
} = {}) {
  const store = createEditorStore(catalog);
  const time = fakeTime();
  const writes: WriteProject[] = [];
  const images = new Map<string, AssetRecord>();
  let saved: ProjectRecord | undefined;
  let leases = 0;
  let closed = 0;
  const db: ProjectStorage = {
    read: overrides.read ?? (async () => ({ revision: null, assets: [] })),
    async write(input) {
      writes.push(input);
      if (overrides.write) return overrides.write(input);
      const current = recordRevision(saved);
      if (!sameRevision(input.expected, current)) throw new PersistenceError("conflict", "Revision conflict.", current);
      saved = makeRecord(input.snapshot, (saved?.revision ?? 0) + 1);
      return saved;
    },
    close() { closed++; },
  };
  const save = createAutoSave(store, {
    acquireSave(project) {
      const assets = assetIds(project).map((id) => images.get(id)!);
      leases++;
      return { assets, release: () => { leases--; } };
    },
    async restoreSavedProject(project, originals, current) {
      if (!current()) return false;
      for (const original of originals) images.set(original.id, original);
      store.getState().actions.replaceProject(project);
      return true;
    },
  }, {
    time, open: overrides.open ?? (async () => db),
    onRestoreSnapshot: overrides.onRestoreSnapshot, prepareProject: overrides.prepareProject,
  });
  return { store, save, time, writes, images, actions: store.getState().actions, setupDb: db,
    saved: () => saved, leases: () => leases, closed: () => closed };
}

test("the persistence record retains only the validated composition and rejects incompatible versions", () => {
  const { store, actions } = setup();
  actions.setPlayerName("Local card");
  actions.setPreviewZoom(1.5);
  const state = store.getState();
  const record = makeRecord(state.project);
  assert.deepEqual(decodeProjectRecord(structuredClone(record), store.parseProject), record);
  assert.equal("history" in record.snapshot || "ui" in record.snapshot, false);
  assert.throws(() => decodeProjectRecord({ ...record, version: 2 }, store.parseProject), /unsupported/);
  assert.throws(() => decodeProjectRecord({ ...record, snapshot: { ...state.project, schemaVersion: 42 } }, store.parseProject), /unsupported/);
  assert.throws(() => decodeProjectRecord({ ...record, snapshot: { ...state.project, team: { kind: "club", clubId: "invented" } } }, store.parseProject), /invalid/);
  assert.throws(() => decodeProjectRecord({ ...record, savedAt: 0 }, store.parseProject), /invalid/);
  assert.equal(sameRevision(null, recordRevision(undefined, true)), false);
  assert.equal(sameRevision(recordRevision(record), { revision: record.revision, commitId: "different-commit" }), false);
});

test("original Blob records keep stable shared IDs, bytes and metadata", async () => {
  const { store, actions } = setup();
  actions.addImageLayer({ id: "layer-one", assetId: "source" });
  actions.addImageLayer({ id: "layer-two", assetId: "source" });
  assert.deepEqual(assetIds(store.getState().project), ["source"]);
  const asset = { id: "source", name: "original.png", mimeType: "image/png", blob: new Blob(["original bytes"]),
    dimensions: { width: 256, height: 512 } };
  const parsed = decodeAssetRecord("source", structuredClone(asset));
  assert.equal(await parsed.blob.text(), "original bytes");
  assert.deepEqual(parsed.dimensions, asset.dimensions);
  assert.throws(() => decodeAssetRecord("missing", undefined), /missing/);
  assert.throws(() => decodeAssetRecord("wrong-id", asset), /invalid metadata/);
  assert.throws(() => decodeAssetRecord("source", { ...asset, dimensions: { width: 4096, height: 4096 } }), /invalid metadata/);
});

test("a fresh database stays empty and the editor ignores UI-only changes", async () => {
  const { save, writes, actions, time } = setup();
  assert.equal(save.getStatus().kind, "restoring");
  const disconnect = save.connect();
  await tick();
  assert.equal(save.getStatus().kind, "ready");
  actions.setPreviewZoom(2);
  actions.setActiveTab("images");
  actions.resetProject();
  time.advance(MAX_SAVE_WAIT);
  assert.deepEqual(writes, []);
  disconnect();
});

test("a deferred team catalog can be retried without replacing the saved card", async () => {
  const team = { kind: "club", clubId: "deferred-club" } as const;
  const snapshot = { ...makeRecord().snapshot, team };
  const record = makeRecord(snapshot);
  const revision = recordRevision(record);
  let attempts = 0;
  let artworkSnapshot: unknown;
  const session = setup({
    async read(parse) {
      const project = parse(snapshot);
      return project ? { revision, record, assets: [] } : {
        revision, assets: [], problem: new PersistenceError("invalid", "The saved team is missing."),
      };
    },
    onRestoreSnapshot(snapshot) { artworkSnapshot = snapshot; },
    async prepareProject(unrecognized) {
      assert.equal(unrecognized, snapshot);
      assert.equal(artworkSnapshot, snapshot);
      assert.notEqual(session.store.getState().project, snapshot);
      if (++attempts === 1) throw new Error("The catalog is offline.");
      session.store.teams.setLocalClubs([{
        kind: "club", id: team.clubId, name: "Deferred Club", association: { code: "test", name: "Test" },
        asset: { kind: "club-logo", path: "/deferred.svg" },
      }]);
    },
  });
  const disconnect = session.save.connect();
  await tick();
  assert.equal(session.save.getStatus().kind, "recovery");
  assert.match(session.save.getStatus().message ?? "", /offline/);
  assert.equal(session.writes.length, 0);
  session.save.retry();
  await tick();
  assert.equal(session.save.getStatus().kind, "saved");
  assert.deepEqual(session.store.getState().project.team, team);
  assert.equal(session.writes.length, 0);
  disconnect();
});

test("750 ms debounce coalesces rapid changes and prevents redundant writes", async () => {
  const { save, actions, time, writes } = setup();
  const disconnect = save.connect();
  await tick();
  actions.setPlayerName("A");
  time.advance(740);
  actions.setPlayerName("AB");
  time.advance(740);
  assert.equal(writes.length, 0);
  time.advance(10);
  await tick();
  assert.equal(writes.length, 1);
  assert.equal(writes[0].snapshot.player.name, "AB");
  actions.setPlayerName("Uncommitted variation");
  actions.undo();
  time.advance(SAVE_DELAY);
  await tick();
  assert.equal(writes.length, 1);
  assert.equal(save.getStatus().kind, "saved");
  disconnect();
});

test("continuous edits save by the maximum wait and again after the next burst", async () => {
  const { save, actions, time, writes, saved } = setup();
  const disconnect = save.connect();
  await tick();
  actions.setPlayerName("Initial");
  for (let i = 1; i <= 5; i++) {
    time.advance(MAX_SAVE_WAIT / 5);
    actions.setPlayerName(`Edit ${i}`);
  }
  await tick();
  assert.equal(writes.length, 1);
  assert.equal(writes[0].snapshot.player.name, "Edit 4");
  time.advance(SAVE_DELAY);
  await tick();
  assert.equal(saved()?.snapshot.player.name, "Edit 5");
  assert.equal(saved()?.revision, 2);
  disconnect();
});

test("a write holds one lease and the next snapshot uses its committed revision", async () => {
  const gate = Promise.withResolvers<ProjectRecord>();
  let attempts = 0;
  const { save, actions, writes, leases } = setup({ write: async (input) =>
    ++attempts === 1 ? gate.promise : makeRecord(input.snapshot, 2) });
  const disconnect = save.connect();
  await tick();
  actions.setPlayerName("First");
  const first = save.flush();
  await tick();
  assert.equal(save.getStatus().kind, "saving");
  assert.equal(leases(), 1);
  actions.setPlayerName("Intermediate");
  actions.setPlayerName("Latest");
  void save.flush();
  assert.equal(writes.length, 1);
  gate.resolve(makeRecord(writes[0].snapshot));
  await first;
  await tick();
  assert.equal(writes.length, 2);
  assert.deepEqual(writes[1].expected, { revision: 1, commitId: "save-1" });
  assert.equal(writes[1].snapshot.player.name, "Latest");
  assert.equal(leases(), 0);
  assert.equal(save.getStatus().kind, "saved");
  disconnect();
});

test("editor navigation waits for an active write and the latest draft", async () => {
  const gate = Promise.withResolvers<ProjectRecord>();
  const { save, actions, writes } = setup({
    write: async (input) => input.expected ? makeRecord(input.snapshot, 2) : gate.promise,
  });
  const disconnect = save.connect();
  await tick();
  actions.setPlayerName("First edit");
  void save.flush();
  await tick();
  const leaving = save.flushBeforeLeaving();
  actions.setPlayerName("Edit during save");
  await tick();
  assert.equal(writes.length, 1);
  gate.resolve(makeRecord(writes[0].snapshot));
  assert.equal(await leaving, true);
  assert.equal(writes.length, 2);
  assert.equal(writes[1].snapshot.player.name, "Edit during save");
  disconnect();
});

test("editor navigation stays blocked with a pending draft after a failed write", async () => {
  const { save, actions, store } = setup({
    async write() { throw new DOMException("quota", "QuotaExceededError"); },
  });
  const disconnect = save.connect();
  await tick();
  actions.setPlayerName("Keep this draft");
  assert.equal(await save.flushBeforeLeaving(), false);
  assert.equal(store.getState().project.player.name, "Keep this draft");
  disconnect();
});

test("a quota failure retains the local composition and waits for explicit retry", async () => {
  let fail = true;
  const { save, actions, store, writes, leases, time } = setup({
    async write(input) {
      if (fail) throw new DOMException("quota", "QuotaExceededError");
      return makeRecord(input.snapshot);
    },
  });
  const disconnect = save.connect();
  await tick();
  actions.setPlayerName("Unsaved but kept");
  await save.flush();
  assert.equal(save.getStatus().kind, "failed");
  assert.match(save.getStatus().message!, /storage is full/i);
  assert.equal(leases(), 0);
  assert.equal(store.getState().project.player.name, "Unsaved but kept");
  time.advance(MAX_SAVE_WAIT * 2);
  assert.equal(writes.length, 1);
  fail = false;
  save.retry();
  await tick();
  assert.equal(writes.length, 2);
  assert.equal(save.getStatus().kind, "saved");
  disconnect();
});

test("startup hydrates the saved composition and starts with empty history without writing it back", async () => {
  const origin = createEditorStore(catalog);
  origin.getState().actions.setPlayerName("Restore me");
  const record = makeRecord(origin.getState().project);
  const { save, store, writes, time } = setup({ read: async () => ({ revision: recordRevision(record), record, assets: [] }) });
  const disconnect = save.connect();
  await tick();
  assert.equal(store.getState().project.player.name, "Restore me");
  assert.equal(store.selectors.canUndo(store.getState()), false);
  assert.equal(store.selectors.canRedo(store.getState()), false);
  assert.equal(save.getStatus().kind, "saved");
  time.advance(MAX_SAVE_WAIT);
  assert.equal(writes.length, 0);
  disconnect();
});

test("invalid persisted data is preserved until explicit replacement", async () => {
  const bad = { revision: 4, commitId: "corrupted-save" };
  const { actions, save, writes } = setup({ read: async () =>
    ({ revision: bad, problem: new PersistenceError("invalid", "Invalid saved project."), assets: [] }),
    write: async (input) => makeRecord(input.snapshot, 5) });
  const disconnect = save.connect();
  await tick();
  assert.equal(save.getStatus().kind, "recovery");
  actions.setPlayerName("New local card");
  await save.flush();
  assert.equal(writes.length, 0);
  save.replaceSaved();
  await tick();
  assert.deepEqual(writes[0].expected, bad);
  assert.equal(writes[0].replace, true);
  assert.equal(save.getStatus().kind, "saved");
  disconnect();
});

test("missing required sources and stale startup reads leave the current project intact", async () => {
  const origin = createEditorStore(catalog);
  origin.getState().actions.addImageLayer({ id: "layer", assetId: "source" });
  const record = makeRecord(origin.getState().project);
  const read = { revision: recordRevision(record), record, assets: [["source", undefined]] } satisfies ReadProject;
  const missing = setup({ read: async () => read });
  const disposeMissing = missing.save.connect();
  await tick();
  assert.equal(missing.save.getStatus().kind, "recovery");
  assert.match(missing.save.getStatus().message!, /missing/);
  assert.equal(missing.store.getState().project.images.length, 0);
  disposeMissing();

  const gate = Promise.withResolvers<ReadProject>();
  const stale = setup({ read: () => gate.promise });
  const disposeStale = stale.save.connect();
  await tick();
  stale.actions.setPlayerName("A newer card");
  gate.resolve(read);
  await tick();
  assert.equal(stale.store.getState().project.player.name, "A newer card");
  assert.equal(stale.save.getStatus().kind, "conflict");
  assert.equal(stale.writes.length, 0);
  disposeStale();
});

test("a revision conflict keeps unsaved edits and forces an authoritative check even after confirmation", async () => {
  const commits = [{ revision: 1, commitId: "another-tab" }, { revision: 2, commitId: "changed-again" }];
  let index = 0;
  const { actions, save, store, writes } = setup({ write: async (input) => {
    const latest = commits[index++];
    if (latest) throw new PersistenceError("conflict", "Newer revision.", latest);
    return makeRecord(input.snapshot, 3);
  } });
  const disconnect = save.connect();
  await tick();
  actions.setPlayerName("My edit");
  await save.flush();
  assert.equal(save.getStatus().kind, "conflict");
  assert.equal(store.getState().project.player.name, "My edit");
  save.replaceSaved();
  await tick();
  assert.equal(save.getStatus().kind, "conflict");
  assert.deepEqual(writes[1].expected, commits[0]);
  save.replaceSaved();
  await tick();
  assert.deepEqual(writes[2].expected, commits[1]);
  assert.equal(save.getStatus().kind, "saved");
  disconnect();
});

test("undo, redo and Reset All save existing project snapshots without persisting session state", async () => {
  const { actions, save, writes } = setup();
  const disconnect = save.connect();
  await tick();
  actions.setPlayerName("Card");
  actions.setOverallRating(110);
  await save.flush();
  actions.resetProject();
  await save.flush();
  actions.undo();
  await save.flush();
  actions.redo();
  await save.flush();
  assert.deepEqual(writes.map(({ snapshot }) => [snapshot.player.name, snapshot.player.rating]),
    [["Card", 110], ["", null], ["Card", 110], ["", null]]);
  assert.ok(writes.every(({ snapshot }) => !("history" in snapshot)));
  disconnect();
});

test("open failure keeps session edits and Retry saves them when the database is empty", async () => {
  let delayedOpen: ProjectStorage | undefined;
  const editor = setup({ open: async () => {
    if (!delayedOpen) throw new PersistenceError("unavailable", "Access blocked.");
    return delayedOpen;
  } });
  const disconnect = editor.save.connect();
  await tick();
  assert.equal(editor.save.getStatus().kind, "unavailable");
  editor.actions.setPlayerName("Session edit");
  delayedOpen = editor.setupDb;
  editor.save.retry();
  await tick();
  assert.equal(editor.save.getStatus().kind, "dirty");
  await editor.save.flush();
  assert.equal(editor.saved()?.snapshot.player.name, "Session edit");
  disconnect();
});

test("cached navigation flushes pending writes and resumes the same history baseline", async () => {
  const { store, save, actions, saved, closed } = setup();
  const detach = save.connect();
  await tick();
  actions.setPlayerName("Retained");
  detach(true);
  await tick();
  assert.equal(saved()?.snapshot.player.name, "Retained");
  assert.equal(closed(), 0);
  const dispose = save.connect();
  assert.equal(store.selectors.canUndo(store.getState()), true);
  dispose();
  assert.equal(closed(), 1);
});

test("database closure invalidates an unfinished startup read", async () => {
  const source = createEditorStore(catalog);
  source.getState().actions.setPlayerName("Earlier saved card");
  const record = makeRecord(source.getState().project);
  const gate = Promise.withResolvers<ReadProject>();
  const store = createEditorStore(catalog);
  let disconnectDb: (message: string) => void = () => {};
  const save = createAutoSave(store, {
    acquireSave() { throw new Error("Unexpected write."); },
    async restoreSavedProject() { throw new Error("Obsolete startup must never adopt."); },
  }, {
    async open(disconnected) {
      disconnectDb = disconnected;
      return { read: () => gate.promise, async write() { throw new Error("Unexpected write."); }, close() {} };
    },
  });
  const dispose = save.connect();
  await tick();
  disconnectDb("The local database was closed.");
  gate.resolve({ revision: recordRevision(record), record, assets: [] });
  await tick();
  assert.equal(save.getStatus().kind, "unavailable");
  assert.equal(store.getState().project.player.name, "");
  dispose();
});
