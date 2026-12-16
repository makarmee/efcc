import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import type { CardType } from "../src/domain/cards/card-rules.mts";
import { templateCatalogSchema } from "../src/domain/cards/catalog.mts";
import { createInitialEditorDraft } from "../src/domain/cards/editor-state.mts";
import { developmentCatalog } from "../src/domain/cards/fixtures/development-catalog.mts";
import { developmentTeams } from "../src/domain/cards/fixtures/development-teams.mts";
import { teamCatalogSchema } from "../src/domain/cards/team-catalog.mts";
import { createDefaultImageTransform } from "../src/domain/cards/player-image.mts";
import { createEditorStore, createEditorStoreFromProject, type EditorStore } from "../src/stores/editor-store.mts";
import { EditorStoreProvider, useEditorStore } from "../src/stores/editor-store-provider.mts";

const catalog = templateCatalogSchema.parse(developmentCatalog);
const teamCatalog = teamCatalogSchema.parse(developmentTeams);
const emptyCatalog = templateCatalogSchema.parse({ series: [], templates: [], frames: [] });
const dimensions = { width: 480, height: 678 };

function setup(cardType?: CardType) {
  const store = createEditorStore(catalog, teamCatalog);
  const { actions } = store.getState();
  if (cardType) assert.equal(actions.requestSelection({ kind: "card-type", cardType }).status, "applied");
  return { store, actions, state: store.getState, selectors: store.selectors };
}

function addLayers(store: EditorStore, ...ids: string[]) {
  for (const id of ids) {
    assert.equal(store.getState().actions.addImageLayer({ id, assetId: `asset-${id}` }).status, "applied");
  }
}

function requestConflict(store: EditorStore, cardType: CardType = "show-time") {
  const result = store.getState().actions.requestSelection({ kind: "card-type", cardType });
  assert.equal(result.status, "transition-conflict");
  return result;
}

test("store instances isolate projects, UI, actions and selectors", () => {
  const first = setup();
  const second = setup();
  first.actions.setPlayerName("First editor");
  first.actions.setActiveTab("player");
  assert.equal(second.state().project.player.name, "");
  assert.equal(second.state().ui.activeTab, null);
  assert.notEqual(first.actions, second.actions);
  assert.notEqual(first.selectors, second.selectors);
  assert.equal(first.store.getInitialState().project.player.name, "");
});

test("default initialization uses compatible selections and template font sizes", () => {
  const { state, selectors } = setup();
  assert.deepEqual(state().project, createInitialEditorDraft(catalog));
  assert.equal(selectors.template(state())?.id, "fixture-epic");
  assert.equal(selectors.frame(state())?.id, "fixture-frame-plain");
  assert.deepEqual(selectors.typography(state()), { name: 42, rating: 66, position: 28 });
  assert.deepEqual(selectors.imageLimits(state()), { min: 1, max: 3 });
  assert.equal(selectors.draftValidation(state()).success, true);
  assert.equal(selectors.canExport(state()), false);
});

test("an empty catalog produces a valid incomplete draft", () => {
  const store = createEditorStore(emptyCatalog);
  const state = store.getState();
  assert.equal(state.project.selection.cardType, null);
  assert.equal(store.selectors.draftValidation(state).success, true);
  assert.equal(store.selectors.template(state), undefined);
  assert.deepEqual(store.selectors.availableSeries(state), []);
});

test("invalid initial drafts return validation issues without an initialized store", () => {
  const initial = createInitialEditorDraft(catalog);
  const result = createEditorStoreFromProject(catalog, { ...initial, schemaVersion: 2 });
  assert.equal(result.status, "invalid-input");
  assert.deepEqual(result.issues[0].path, ["schemaVersion"]);
});

test("initialization accepts an isolated validated copy of a supplied draft", () => {
  const initial = createInitialEditorDraft(catalog);
  initial.player.name = "Saved name";
  const result = createEditorStoreFromProject(catalog, initial);
  assert.equal(result.status, "created");
  initial.player.name = "Caller edit";
  assert.equal(result.store.getState().project.player.name, "Saved name");
  assert.equal(result.store.getState().ui.previewZoom, 1);
});

test("compatible changes preserve data and choose a valid default if needed", () => {
  const { store, actions, state } = setup();
  actions.setPlayerName("Player Name");
  actions.selectClub("fixture-club");
  addLayers(store, "one");
  const { player, team, images } = state().project;
  assert.equal(actions.requestSelection({ kind: "frame", frameId: "fixture-frame-accent" }).status, "applied");
  assert.equal(actions.requestSelection({ kind: "card-type", cardType: "big-time" }).status, "applied");
  assert.equal(state().project.selection.frameId, "fixture-frame-accent");
  assert.equal(actions.requestSelection({ kind: "card-type", cardType: "highlight" }).status, "applied");
  assert.equal(state().project.selection.frameId, "fixture-frame-stars");
  assert.equal(state().project.player, player);
  assert.equal(state().project.team, team);
  assert.equal(state().project.images, images);
});

test("series and template actions select from within the active hierarchy", () => {
  const epic = developmentCatalog.templates[0];
  const expanded = templateCatalogSchema.parse({
    ...catalog,
    series: [...catalog.series, { id: "another-epic-series", name: "Another series", cardType: "epic" }],
    templates: [
      ...catalog.templates,
      { ...epic, id: "another-epic", seriesId: "another-epic-series" },
      { ...epic, id: "another-epic-alt", seriesId: "another-epic-series", defaultFrameId: "fixture-frame-accent" },
    ],
  });
  const store = createEditorStore(expanded);
  const { actions } = store.getState();
  assert.equal(actions.requestSelection({ kind: "series", seriesId: "another-epic-series" }).status, "applied");
  assert.equal(store.getState().project.selection.templateId, "another-epic");
  assert.equal(actions.requestSelection({ kind: "template", templateId: "another-epic-alt" }).status, "applied");
  assert.equal(store.getState().project.selection.frameId, "fixture-frame-plain");
});

test("selection distinguishes invalid input, missing references and incompatible hierarchy or frames", () => {
  const { actions, state } = setup();
  const before = state();
  assert.equal(actions.requestSelection({ kind: "card-type", cardType: "unrecognized" } as never).status, "invalid-input");
  assert.equal(actions.requestSelection({ kind: "series", seriesId: "missing-series" }).status, "missing-reference");
  assert.equal(actions.requestSelection({ kind: "series", seriesId: "fixture-big-time-series" }).status, "incompatible-selection");
  assert.equal(actions.requestSelection({ kind: "template", templateId: "fixture-highlight" }).status, "incompatible-selection");
  assert.equal(actions.requestSelection({ kind: "frame", frameId: "fixture-frame-stars" }).status, "incompatible-selection");
  assert.equal(actions.requestSelection({ kind: "frame", frameId: "missing-frame" }).status, "missing-reference");
  assert.equal(state(), before);
});

test("conflicting requests publish pending UI state and keep the project intact", () => {
  const { store, state, actions, selectors } = setup("big-time");
  actions.setCardDate("2026-06-23");
  actions.setFontSize("name", 50);
  actions.setFontSize("date", 28);
  addLayers(store, "one", "two");
  const before = state().project;
  const result = requestConflict(store);
  assert.equal(state().project, before);
  assert.equal(state().ui.pendingTransition?.id, result.transitionId);
  assert.deepEqual(selectors.pendingConflicts(state()).map(({ code }) => code), [
    "image-limit", "date-not-applicable", "font-size-out-of-range", "font-size-not-applicable",
  ]);
});

test("cancelling a selection transition clears UI and leaves the project intact", () => {
  const { store, state, actions } = setup();
  addLayers(store, "one", "two");
  const before = state().project;
  const { transitionId } = requestConflict(store);
  assert.equal(actions.cancelTransition(transitionId).status, "applied");
  assert.equal(state().ui.pendingTransition, null);
  assert.equal(state().project, before);
  assert.equal(actions.resolveTransition(transitionId, { removeImageIds: ["one"] }).status, "stale-transition");
});

test("conflict resolution applies explicit removals, date clearing and font resets in one notification", () => {
  const { store, state, actions } = setup("big-time");
  addLayers(store, "one", "two", "three");
  actions.selectImage("two");
  actions.setPlayerName("Keep this player");
  actions.setCardDate("2026-06-23");
  actions.setFontSize("name", 50);
  actions.setFontSize("date", 26);
  const { transitionId } = requestConflict(store);
  const notifications: ReturnType<typeof state>[] = [];
  const unsubscribe = store.subscribe((next) => notifications.push(next));
  const result = actions.resolveTransition(transitionId, {
    removeImageIds: ["one", "two"], clearDate: true, resetFontSizes: ["name", "date"],
  });
  unsubscribe();
  assert.equal(result.status, "applied");
  assert.equal(notifications.length, 1);
  assert.equal(notifications[0], state());
  assert.equal(state().project.selection.cardType, "show-time");
  assert.equal(state().project.player.name, "Keep this player");
  assert.equal(Object.hasOwn(state().project.player, "date"), false);
  assert.equal(state().project.typography.name, 32);
  assert.equal(Object.hasOwn(state().project.typography, "date"), false);
  assert.deepEqual(state().project.images.map(({ id }) => id), ["three"]);
  assert.equal(state().ui.pendingTransition, null);
  assert.equal(state().ui.selectedImageId, "three");
});

test("partial or unrelated conflict resolutions publish no edits", () => {
  const { store, state, actions } = setup();
  addLayers(store, "one", "two", "three");
  const { transitionId } = requestConflict(store);
  const before = state();
  assert.equal(actions.resolveTransition(transitionId, {}).status, "transition-conflict");
  assert.equal(actions.resolveTransition(transitionId, { removeImageIds: ["one"] }).status, "transition-conflict");
  assert.equal(actions.resolveTransition(transitionId, { removeImageIds: ["one", "one"] }).status, "invalid-input");
  assert.equal(actions.resolveTransition(transitionId, { removeImageIds: ["absent"] }).status, "missing-reference");
  assert.equal(actions.resolveTransition(transitionId, { clearDate: true }).status, "invalid-input");
  assert.equal(actions.resolveTransition(transitionId, { resetFontSizes: ["name"] }).status, "invalid-input");
  assert.equal(state(), before);
});

test("an intervening project edit invalidates older tokens while transient edits retain them", () => {
  const { store, state, actions } = setup();
  addLayers(store, "one", "two");
  const first = requestConflict(store).transitionId;
  actions.setPreviewZoom(2);
  actions.selectImage("one");
  assert.equal(state().ui.pendingTransition?.id, first);
  actions.setPlayerName("New edit");
  assert.equal(state().ui.pendingTransition, null);
  const current = state();
  assert.equal(actions.resolveTransition(first, { removeImageIds: ["one"] }).status, "stale-transition");
  assert.equal(state(), current);
  const next = requestConflict(store).transitionId;
  const replacement = requestConflict(store, "highlight").transitionId;
  assert.notEqual(replacement, next);
  assert.equal(actions.cancelTransition(next).status, "stale-transition");
  assert.equal(state().ui.pendingTransition?.id, replacement);
});

test("player name validation accepts incomplete values and rejects overlength names", () => {
  const { actions, state } = setup();
  assert.equal(actions.setPlayerName("A".repeat(30)).status, "applied");
  const before = state();
  const result = actions.setPlayerName("A".repeat(31));
  assert.equal(result.status, "invalid-input");
  assert.deepEqual(result.issues[0].path, ["player", "name"]);
  assert.equal(state(), before);
  assert.equal(actions.setPlayerName("").status, "applied");
});

test("overall rating accepts both boundaries and a null draft value", () => {
  const { actions, state } = setup();
  assert.equal(actions.setOverallRating(90).status, "applied");
  assert.equal(actions.setOverallRating(112).status, "applied");
  for (const invalid of [89, 113, 108.5, Infinity]) {
    assert.equal(actions.setOverallRating(invalid).status, "invalid-input");
    assert.equal(state().project.player.rating, 112);
  }
  assert.equal(actions.setOverallRating(null).status, "applied");
});

test("position validation accepts supported positions and draft clearing", () => {
  const { actions, state } = setup();
  assert.equal(actions.setPlayerPosition("CF").status, "applied");
  assert.equal(actions.setPlayerPosition("ST" as never).status, "invalid-input");
  assert.equal(state().project.player.position, "CF");
  assert.equal(actions.setPlayerPosition(null).status, "applied");
});

test("date updates use a valid calendar date for Big Time only", () => {
  const { actions, state } = setup();
  assert.equal(actions.setCardDate("2026-06-23").status, "invalid-input");
  actions.requestSelection({ kind: "card-type", cardType: "big-time" });
  assert.equal(actions.setCardDate("2026-02-29").status, "invalid-input");
  assert.equal(actions.setCardDate("2024-02-29").status, "applied");
  assert.equal(state().project.player.date, "2024-02-29");
  assert.equal(actions.setCardDate(null).status, "applied");
  assert.equal(Object.hasOwn(state().project.player, "date"), false);
});

test("team selection replaces club with nation and can be cleared", () => {
  const { actions, state } = setup();
  assert.equal(actions.selectClub("fixture-club").status, "applied");
  assert.equal(actions.selectNation("fixture-nation").status, "applied");
  assert.deepEqual(state().project.team, { kind: "nation", nationId: "fixture-nation" });
  assert.equal(actions.selectClub("https://example.test/logo").status, "invalid-input");
  assert.equal(actions.clearTeamSelection().status, "applied");
  assert.equal(state().project.team, null);
});

test("image layers append at the front with stable IDs and template-based transforms", () => {
  const { store, state } = setup();
  addLayers(store, "back", "front");
  assert.deepEqual(state().project.images.map(({ id }) => id), ["back", "front"]);
  assert.deepEqual(state().project.images[1], {
    id: "front", assetId: "asset-front", transform: createDefaultImageTransform(dimensions),
  });
  assert.equal(state().ui.selectedImageId, null);
});

test("image actions enforce effective caps, including card-type limits on incomplete selections", () => {
  const { store, actions, state, selectors } = setup();
  addLayers(store, "one", "two", "three");
  const before = state();
  assert.equal(actions.addImageLayer({ id: "four", assetId: "asset-four" }).status, "invalid-input");
  assert.equal(state(), before);
  const partial = createEditorStore(emptyCatalog);
  partial.getState().actions.requestSelection({ kind: "card-type", cardType: "highlight" });
  const partialActions = partial.getState().actions;
  const transform = createDefaultImageTransform(dimensions);
  assert.equal(partialActions.addImageLayer({ id: "one", assetId: "asset-one" }).status, "missing-reference");
  assert.equal(partialActions.addImageLayer({ id: "one", assetId: "asset-one", transform }).status, "applied");
  assert.equal(partialActions.addImageLayer({ id: "two", assetId: "asset-two", transform }).status, "invalid-input");
  assert.deepEqual(partial.selectors.imageLimits(partial.getState()), { min: 1, max: 1 });
  assert.deepEqual(selectors.imageLimits(state()), { min: 1, max: 3 });
});

test("duplicate and runtime image data are rejected without changing the project", () => {
  const { store, actions, state } = setup();
  addLayers(store, "one");
  const before = state();
  const duplicate = actions.addImageLayer({ id: "one", assetId: "other-asset" });
  assert.equal(duplicate.status, "invalid-input");
  assert.deepEqual(duplicate.issues[0].path, ["images", 1, "id"]);
  assert.equal(actions.addImageLayer({ id: "two", assetId: "blob:upload" }).status, "invalid-input");
  assert.equal(actions.addImageLayer({ id: "two", assetId: "asset-two", file: new Blob() } as never).status, "invalid-input");
  assert.equal(state(), before);
});

test("reset transformation restores positioning, scale and rotation while preserving image edits", () => {
  const { store, actions, state } = setup();
  addLayers(store, "one", "two");
  const untouched = state().project.images[1];
  const crop = { x: 0.2, y: 0.1, width: 0.7, height: 0.8 };
  assert.equal(actions.updateImageTransform("one", { x: 12, y: 25, scale: 1.2, rotation: 45 }).status, "applied");
  const bottomEffects = { cut: { enabled: true, position: 0.7 }, fade: { enabled: true, start: 0.6, end: 0.9 } };
  assert.equal(actions.setImageEdits("one", { crop, bottomEffects, flip: { flipped: true } }).status, "applied");
  crop.x = 0;
  assert.equal(state().project.images[0].transform.crop.x, 0.2);
  assert.equal(state().project.images[0].transform.rotation, 45);
  assert.equal(state().project.images[1], untouched);
  assert.equal(actions.resetImageTransform("one").status, "applied");
  assert.deepEqual(state().project.images[0].transform, {
    ...createDefaultImageTransform(dimensions), crop: { ...crop, x: 0.2 }, flipped: true,
  });
  assert.deepEqual(state().project.images[0].bottomEffects, bottomEffects);
  assert.equal(state().project.images[1], untouched);
});

test("invalid transforms and crops fail without changing state", () => {
  const { store, actions, state } = setup();
  addLayers(store, "one");
  const before = state();
  assert.equal(actions.updateImageTransform("one", { x: NaN }).status, "invalid-input");
  assert.equal(actions.updateImageTransform("one", { scale: 0 }).status, "invalid-input");
  assert.equal(actions.updateImageTransform("one", { crop: {} } as never).status, "invalid-input");
  assert.equal(actions.setImageCrop("one", { x: 0.5, y: 0, width: 0.6, height: 1 }).status, "invalid-input");
  assert.equal(actions.updateImageTransform("missing", { rotation: 10 }).status, "missing-reference");
  assert.equal(state(), before);
});

test("reordering accepts a complete back-to-front sequence and preserves layer identity", () => {
  const { store, actions, state } = setup();
  addLayers(store, "one", "two", "three");
  const [one, two, three] = state().project.images;
  assert.equal(actions.reorderImageLayers(["three", "one", "two"]).status, "applied");
  assert.equal(state().project.images[0], three);
  assert.equal(actions.moveImageForward("three").status, "applied");
  assert.equal(actions.moveImageBackward("two").status, "applied");
  assert.deepEqual(state().project.images, [one, two, three]);
  assert.equal(actions.moveImageForward("three").status, "noop");
  assert.equal(actions.moveImageBackward("one").status, "noop");
  const before = state();
  assert.equal(actions.reorderImageLayers(["one", "one", "two"]).status, "invalid-input");
  assert.equal(actions.reorderImageLayers(["one", "two"]).status, "invalid-input");
  assert.equal(actions.reorderImageLayers(["one", "two", "absent"]).status, "missing-reference");
  assert.equal(state(), before);
});

test("removing the active image selects a surviving neighbor, then clears the selection", () => {
  const { store, actions, state, selectors } = setup();
  addLayers(store, "back", "middle", "front");
  actions.selectImage("middle");
  assert.equal(selectors.activeImage(state())?.id, "middle");
  actions.removeImageLayer("middle");
  assert.equal(state().ui.selectedImageId, "front");
  actions.removeImageLayer("front");
  assert.equal(state().ui.selectedImageId, "back");
  actions.removeImageLayer("back");
  assert.equal(state().ui.selectedImageId, null);
  assert.equal(actions.removeImageLayer("missing").status, "missing-reference");
  assert.equal(actions.selectImage("missing").status, "missing-reference");
});

test("typography uses applicable template size ranges and rejects controlled fields", () => {
  const { actions, state } = setup();
  for (const value of [16, 52]) assert.equal(actions.setFontSize("name", value).status, "applied");
  const before = state();
  assert.equal(actions.setFontSize("name", 53).status, "invalid-input");
  assert.equal(actions.setFontSize("date", 22).status, "invalid-input");
  assert.equal(actions.setFontSize("fontFamily" as never, 12).status, "invalid-input");
  assert.equal(state(), before);
});

test("typography resets individual or all sizes to their template defaults", () => {
  const { actions, state } = setup("big-time");
  actions.setFontSize("name", 50);
  actions.setFontSize("date", 24);
  assert.equal(actions.resetFontSize("name").status, "applied");
  assert.equal(state().project.typography.name, 42);
  assert.equal(state().project.typography.date, 24);
  assert.equal(actions.resetAllFontSizes().status, "applied");
  assert.deepEqual(state().project.typography, { name: 42, rating: 66, position: 28, date: 22 });
  assert.equal(actions.resetAllFontSizes().status, "noop");
});

test("transient actions keep the serializable project reference and reject invalid zoom", () => {
  const { store, actions, state } = setup();
  addLayers(store, "one", "two");
  const before = state().project;
  actions.setActiveTab("images");
  actions.setPreviewZoom(1.5);
  actions.selectImage("one");
  actions.selectImage(null);
  requestConflict(store);
  assert.equal(actions.setPreviewZoom(Infinity).status, "invalid-input");
  assert.equal(actions.setPreviewZoom(0).status, "invalid-input");
  assert.equal(actions.clearInteraction().status, "applied");
  assert.equal(state().project, before);
  assert.deepEqual(state().ui, { activeTab: "images", previewZoom: 1.5, selectedImageId: null, pendingTransition: null });
});

test("the project snapshot round-trips through JSON without UI or runtime values", () => {
  const { store, actions, state } = setup("big-time");
  addLayers(store, "one");
  actions.setCardDate("2026-06-23");
  actions.selectImage("one");
  actions.setActiveTab("images");
  const serialized = JSON.parse(JSON.stringify(state().project));
  assert.deepEqual(serialized, state().project);
  assert.equal(serialized.schemaVersion, 1);
  assert.equal(Object.hasOwn(serialized, "ui"), false);
  assert.equal(Object.hasOwn(serialized, "actions"), false);
  assert.equal(store.selectors.draftValidation(state()).success, true);
});

test("replacement validates input, clones it, clears transient state and invalidates pending tokens", () => {
  const { store, actions, state } = setup();
  addLayers(store, "one", "two");
  const { transitionId } = requestConflict(store);
  actions.selectImage("one");
  actions.setActiveTab("images");
  actions.setPreviewZoom(2);
  const before = state();
  assert.equal(actions.replaceProject({ ...before.project, images: [before.project.images[0], before.project.images[0]] }).status, "invalid-input");
  assert.equal(state(), before);
  const replacement = createInitialEditorDraft(catalog);
  replacement.player.name = "Restored player";
  assert.equal(actions.replaceProject(replacement).status, "applied");
  replacement.player.name = "Caller edit";
  assert.equal(state().project.player.name, "Restored player");
  assert.deepEqual(state().ui, { selectedImageId: null, activeTab: null, previewZoom: 1, pendingTransition: null });
  assert.equal(actions.resolveTransition(transitionId, { removeImageIds: ["one"] }).status, "stale-transition");
});

test("replacement of an equivalent snapshot keeps project identity", () => {
  const { store, actions, state } = setup();
  addLayers(store, "one");
  const project = state().project;
  const saved = JSON.parse(JSON.stringify(project));
  assert.equal(actions.replaceProject(saved).status, "noop");
  actions.setPreviewZoom(2);
  assert.equal(actions.replaceProject(saved).status, "applied");
  assert.equal(state().project, project);
  assert.equal(state().ui.previewZoom, 1);
});

test("reset restores the blank catalog draft and resets UI", () => {
  const { store, actions, state } = setup("big-time");
  addLayers(store, "one", "two");
  actions.setPlayerName("Changed");
  actions.selectImage("one");
  actions.setActiveTab("player");
  actions.setPreviewZoom(2);
  requestConflict(store);
  assert.equal(actions.resetProject().status, "applied");
  assert.deepEqual(state().project, createInitialEditorDraft(catalog));
  assert.deepEqual(state().ui, { selectedImageId: null, activeTab: null, previewZoom: 1, pendingTransition: null });
  assert.equal(actions.resetProject().status, "noop");
});

test("rejected actions and no-ops do not notify subscribers", () => {
  const { store, actions, state } = setup();
  addLayers(store, "one");
  const before = state();
  const changes: ReturnType<typeof state>[] = [];
  const unsubscribe = store.subscribe((next) => changes.push(next));
  assert.equal(actions.setPlayerName("").status, "noop");
  assert.equal(actions.requestSelection({ kind: "frame", frameId: before.project.selection.frameId }).status, "noop");
  assert.equal(actions.resetImageTransform("one").status, "noop");
  assert.equal(actions.setFontSize("name", 150).status, "invalid-input");
  assert.equal(state(), before);
  assert.equal(changes.length, 0);
  actions.updateImageTransform("one", { x: 10, y: 20, scale: 2 });
  assert.equal(changes.length, 1);
  assert.equal(changes[0].project.images[0].transform.scale, 2);
  unsubscribe();
});

test("selectors keep stable references and export eligibility follows completed validation", () => {
  const { store, actions, state, selectors } = setup("big-time");
  const first = state();
  assert.equal(selectors.canExport(first), false);
  assert.equal(selectors.draftValidation(first).success, true);
  actions.setPreviewZoom(1.3);
  assert.equal(selectors.draftValidation(state()), selectors.draftValidation(first));
  for (const select of [selectors.availableSeries, selectors.availableTemplates, selectors.compatibleFrames, selectors.imageLimits]) {
    assert.equal(select(state()), select(first));
  }
  actions.setPlayerName("Player Name");
  actions.setPlayerPosition("CF");
  actions.setOverallRating(108);
  actions.selectNation("fixture-nation");
  addLayers(store, "one");
  assert.equal(selectors.canExport(state()), false);
  actions.setCardDate("2026-06-23");
  assert.equal(selectors.completedValidation(state()).success, true);
  assert.equal(selectors.canExport(state()), true);
  actions.removeImageLayer("one");
  assert.equal(selectors.canExport(state()), false);
});

test("React provider uses the per-instance initial snapshot for server rendering", () => {
  function PlayerName() {
    const name = useEditorStore((state, selectors) => selectors.player(state).name);
    return createElement("span", null, name);
  }
  const initial = createInitialEditorDraft(catalog);
  initial.player.name = "Initial player";
  const seeded = createEditorStoreFromProject(catalog, initial);
  assert.equal(seeded.status, "created");
  seeded.store.getState().actions.setPlayerName("Live editor");
  const other = createEditorStore(catalog);
  assert.equal(
    renderToString(createElement(EditorStoreProvider, { store: seeded.store }, createElement(PlayerName))),
    "<span>Initial player</span>",
  );
  assert.equal(
    renderToString(createElement(EditorStoreProvider, { store: other }, createElement(PlayerName))),
    "<span></span>",
  );
});
