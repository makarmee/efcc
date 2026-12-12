import assert from "node:assert/strict";
import { test } from "node:test";
import { templateCatalogSchema } from "../src/domain/cards/catalog.mts";
import { developmentCatalog } from "../src/domain/cards/fixtures/development-catalog.mts";
import { developmentTeams } from "../src/domain/cards/fixtures/development-teams.mts";
import { teamCatalogSchema } from "../src/domain/cards/team-catalog.mts";
import { createExportSession } from "../src/domain/export/export-session.mts";
import { captureExportPlan, completedCardIssues, defaultPngName, getPngOutput, sanitizePngName } from "../src/domain/export/export-model.mts";
import { canSharePng, downloadPng, sharePng, type FileSharing } from "../src/domain/export/file-actions.mts";
import { playerImageIssues } from "../src/components/preview/prepare-card-export.mts";
import { prepareCardFonts } from "../src/components/preview/rendering-assets.mts";
import { getPreviewLayers } from "../src/components/preview/preview-model.mts";
import { createEditorStore } from "../src/stores/editor-store.mts";

const catalog = templateCatalogSchema.parse(developmentCatalog);
const teams = teamCatalogSchema.parse(developmentTeams);
const png = new Blob(["test PNG"], { type: "image/png" });
const tick = () => new Promise(setImmediate);

function editor(complete = true) {
  const store = createEditorStore(catalog, teams);
  const { actions } = store.getState();
  if (complete) {
    actions.setPlayerName("Éva 岡");
    actions.setOverallRating(104);
    actions.setPlayerPosition("CF");
    actions.selectClub("fixture-club");
    actions.addImageLayer({ id: "player-layer", assetId: "player-png", select: true });
  }
  return { store, actions };
}

test("completed validation rejects incomplete cards and checks dates independently of rendering", () => {
  const { store, actions } = editor(false);
  assert.equal(store.selectors.draftValidation(store.getState()).success, true);
  const issues = completedCardIssues(store, store.getState());
  for (const field of [/name/i, /rating/i, /position/i, /club or a national team/i, /image/i]) {
    assert.ok(issues.some((message) => field.test(message)));
  }
  assert.throws(() => captureExportPlan(store, 2), /name/);
  const saved = editor();
  saved.actions.requestSelection({ kind: "card-type", cardType: "big-time" });
  assert.throws(() => captureExportPlan(saved.store, 1), /date/);
  saved.actions.setCardDate("2026-06-25");
  const full = captureExportPlan(saved.store, 1);
  assert.equal(full.project.player.date, "2026-06-25");
  actions.setPlayerName("Still editable");
  assert.equal(store.getState().project.player.name, "Still editable");
});

test("asset availability needs a separate check even for a complete composition", () => {
  const { store } = editor();
  const plan = captureExportPlan(store, 1);
  assert.match(playerImageIssues(plan.project, () => undefined)[0], /image 1 is missing/i);
  const original = { id: "player-png", name: "player.png", blob: png, mimeType: "image/png" as const, dimensions: { width: 1, height: 2 } };
  assert.match(playerImageIssues(plan.project, () => ({ ...original, status: "error", message: "broken" }))[0], /decode "player.png"/);
  assert.deepEqual(playerImageIssues(plan.project, () => ({ ...original, status: "loading" })), []);
});

test("PNG output uses the template dimensions and only accepts 1×, 2×, or 3×", () => {
  const base = { width: 480, height: 678 };
  for (const scale of [1, 2, 3] as const) {
    assert.deepEqual(getPngOutput(base, scale), { width: 480 * scale, height: 678 * scale, pixelRatio: scale });
  }
  assert.deepEqual(getPngOutput({ width: 640, height: 904 }, 3), { width: 1920, height: 2712, pixelRatio: 3 });
  for (const invalid of [0, -1, 1.5, "2", Infinity, null, 4]) assert.throws(() => getPngOutput(base, invalid), /resolution/);
  assert.throws(() => getPngOutput({ width: 3000, height: 3000 }, 1), /limit/);
  assert.throws(() => getPngOutput({ width: 10000, height: 1 }, 1), /limit/);
  assert.throws(() => getPngOutput({ width: 0.5, height: 10 }, 2), /invalid/);
  assert.equal(catalog.templates.find(({ id }) => id === "fixture-study-warm")?.cornerRadius, 16);
  const outOfBounds = { ...developmentCatalog, templates: developmentCatalog.templates.map((template, index) =>
    index === 0 ? { ...template, cornerRadius: 241 } : template) };
  assert.equal(templateCatalogSchema.safeParse(outOfBounds).success, false);
});

test("filenames preserve Unicode and use one PNG suffix with portable bounds", () => {
  assert.equal(defaultPngName(" E\u0301va   岡 ", "big-time"), "efcc-Éva-岡-big-time.png");
  assert.equal(defaultPngName("", null), "efcc-card.png");
  assert.equal(sanitizePngName("   .PNG   ", "fallback.png"), "fallback.png");
  assert.equal(sanitizePngName(" C:o<n>.pNg .PNG. "), "C-o-n-.png");
  assert.equal(sanitizePngName("....", "...."), "efcc-card.png");
  assert.equal(sanitizePngName("CoN .txt.PNG"), "_CoN .txt.png");
  assert.equal(sanitizePngName("LPT².png"), "_LPT².png");
  const long = sanitizePngName("⚽😀".repeat(90));
  assert.ok(new TextEncoder().encode(long).length <= 200);
  assert.ok(!long.includes("\ufffd"));
  assert.match(long, /\.png$/);
});

test("one generation leases one snapshot and preserves project, selection, history, and save observers", async () => {
  const { store, actions } = editor();
  const detach = store.attachHistoryAssets({ maxEncodedBytes: 1024, sizeOf: () => png.size, checkRestore: () => undefined });
  actions.setPreviewZoom(1.75);
  actions.setPlayerName("Undo me");
  actions.undo();
  const state = store.getState();
  const waiting = Promise.withResolvers<string>();
  let acquired = 0;
  let released = 0;
  let projectNotifications = 0;
  const stopStore = store.subscribe((now, before) => { if (now.project !== before.project) projectNotifications++; });
  const session = createExportSession(store, {
    acquire: ({ project }) => {
      assert.equal(project, state.project);
      acquired++;
      return { release() { released++; } };
    },
    prepare: () => waiting.promise,
    async render(plan, input) {
      assert.equal(plan.project, state.project);
      assert.equal(input, "ready artwork");
      assert.equal(session.get().kind, "generating");
      return png;
    },
  });
  const close = session.connect();
  const first = session.generate(2);
  assert.equal(session.get().kind, "preparing");
  assert.equal(await session.generate(2), undefined);
  waiting.resolve("ready artwork");
  const result = await first;
  assert.equal(result?.blob, png);
  assert.equal(session.get().busy, false);
  assert.equal(session.get().kind, "prepared");
  assert.equal(await session.generate(2), result);
  assert.equal(acquired, 1);
  assert.equal(released, 1);
  assert.equal(projectNotifications, 0);
  assert.equal(store.getState(), state);
  assert.equal(store.selectors.canRedo(store.getState()), true);
  close();
  stopStore();
  detach();
});

test("changes during preparation or encoding cancel the old PNG and release its original lease", async () => {
  for (const phase of ["preparing", "generating"] as const) {
    const { store, actions } = editor();
    const waiting = Promise.withResolvers<void>();
    let released = 0;
    let renders = 0;
    const session = createExportSession(store, {
      acquire: () => ({ release() { released++; } }),
      async prepare() { if (phase === "preparing") await waiting.promise; },
      async render() { renders++; await waiting.promise; return png; },
    });
    const disconnect = session.connect();
    const stale = session.generate(3);
    await tick();
    assert.equal(session.get().kind, phase);
    actions.setPlayerName("New revision");
    assert.equal(session.get().kind, "error");
    assert.match(session.get().message!, /changed/);
    assert.equal(await session.generate(1), undefined);
    waiting.resolve();
    assert.equal(await stale, undefined);
    assert.equal(renders, phase === "preparing" ? 0 : 1);
    assert.equal(released, 1);
    assert.equal(session.get().busy, false);
    disconnect();
  }
});

test("failed and disposed export requests release resources without leaving a stale file", async () => {
  const { store } = editor();
  let released = 0;
  let fail = true;
  const delayed = Promise.withResolvers<void>();
  const session = createExportSession(store, {
    acquire: () => ({ release() { released++; } }),
    async prepare(_plan, signal) {
      if (fail) throw new Error("Configured font failed");
      await delayed.promise;
      signal.throwIfAborted();
    },
    async render() { return png; },
  });
  const disconnect = session.connect();
  assert.equal(await session.generate(1), undefined);
  assert.match(session.get().message!, /font failed/);
  assert.equal(released, 1);
  fail = false;
  const pending = session.generate(2);
  disconnect();
  delayed.resolve();
  assert.equal(await pending, undefined);
  assert.equal(session.get().result, undefined);
  assert.equal(released, 2);
});

test("export accepts fixture system fonts and rejects an unverified named fallback", async (context) => {
  const { store } = editor();
  const plan = captureExportPlan(store, 1);
  const layers = getPreviewLayers(plan.template, plan.frame, plan.project.player, plan.project.typography);
  const original = Object.getOwnPropertyDescriptor(globalThis, "document");
  let calls = 0;
  Object.defineProperty(globalThis, "document", { configurable: true, value: {
    fonts: { async load() { calls++; return []; } },
  } });
  context.after(() => {
    if (original) Object.defineProperty(globalThis, "document", original);
    else Reflect.deleteProperty(globalThis, "document");
  });
  await prepareCardFonts(layers);
  assert.equal(calls, 0);
  const configured = layers.map((layer) => layer.kind === "text" && layer.id === "name"
    ? { ...layer, style: { ...layer.style, fontFamily: '"Pending Production Font", system-ui' } } : layer);
  await assert.rejects(prepareCardFonts(configured), /configured font/i);
  assert.equal(calls, 1);
});

test("a retained export independently becomes obsolete when the project changes", async () => {
  const { store, actions } = editor();
  const session = createExportSession(store, {
    acquire: () => ({ release() {} }),
    async prepare() {},
    async render() { return png; },
  });
  const disconnect = session.connect();
  const result = await session.generate(2);
  assert.ok(result && session.hasCurrent(result));
  actions.setPreviewZoom(1.5);
  assert.ok(session.hasCurrent(result));
  actions.resetProject();
  assert.equal(session.hasCurrent(result), false);
  assert.equal(session.get().result, undefined);
  disconnect();
});

test("sharing uses the real file payload, requires a secure context, and separates cancellation", async () => {
  const file = new File([png], "Éva.png", { type: "image/png" });
  const input = { files: [file] };
  let called = false;
  const api: FileSharing = {
    canShare: (data) => { assert.deepEqual(data, input); return true; },
    share: async (data) => { assert.deepEqual(data, input); called = true; },
  };
  assert.equal(canSharePng(api, false, file), false);
  assert.equal(await sharePng(api, false, file), "unsupported");
  assert.equal(called, false);
  const outgoing = sharePng(api, true, file);
  assert.equal(called, true);
  assert.equal(await outgoing, "shared");
  assert.equal(await sharePng({ ...api, canShare: () => false }, true, file), "unsupported");
  assert.equal(await sharePng({ share: async () => { throw new DOMException("User dismissed", "AbortError"); } }, true, file), "cancelled");
  assert.equal(await sharePng({ share: async () => { throw new DOMException("Denied", "NotAllowedError"); } }, true, file), "failed");
});

test("native download uses a Blob URL and releases it on completion or link failure", (context) => {
  const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  let appended = false;
  let removed = false;
  const revoked: string[] = [];
  const pending: (() => void)[] = [];
  const link = { download: "", href: "", click() { assert.ok(appended); }, remove() { removed = true; } };
  Object.defineProperty(globalThis, "document", { configurable: true, value: { createElement: () => link,
    body: { append() { appended = true; } } } });
  Object.defineProperty(globalThis, "window", { configurable: true, value: { setTimeout(callback: () => void) { pending.push(callback); } } });
  context.after(() => {
    if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument);
    else Reflect.deleteProperty(globalThis, "document");
    if (originalWindow) Object.defineProperty(globalThis, "window", originalWindow);
    else Reflect.deleteProperty(globalThis, "window");
  });
  context.mock.method(URL, "createObjectURL", () => "blob:png");
  context.mock.method(URL, "revokeObjectURL", (url: string) => { revoked.push(url); });
  downloadPng(png, "player.png");
  assert.equal(link.download, "player.png");
  assert.equal(link.href, "blob:png");
  assert.equal(removed, true);
  assert.deepEqual(revoked, []);
  pending[0]();
  assert.deepEqual(revoked, ["blob:png"]);
  link.click = () => { throw new Error("Download not accepted"); };
  assert.throws(() => downloadPng(png, "player.png"), /not accepted/);
  assert.deepEqual(revoked, ["blob:png", "blob:png"]);
});
