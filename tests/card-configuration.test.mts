import assert from "node:assert/strict";
import { test } from "node:test";
import { getConfirmedResolution, getSelectionTargetName, getThumbnailSources } from "../src/components/editor/card-configuration-model.mts";
import { getPreviewLayers, getPreviewScale } from "../src/components/preview/preview-model.mts";
import { templateCatalogSchema } from "../src/domain/cards/catalog.mts";
import { developmentCatalog } from "../src/domain/cards/fixtures/development-catalog.mts";
import { developmentTeams } from "../src/domain/cards/fixtures/development-teams.mts";
import { teamCatalogSchema } from "../src/domain/cards/team-catalog.mts";
import { createEditorStore, type TransitionResolution } from "../src/stores/editor-store.mts";

const catalog = templateCatalogSchema.parse(developmentCatalog);

test("thumbnail sources prefer the optional reference and fall back to the artwork once", () => {
  assert.deepEqual(getThumbnailSources("/background.svg", "/thumbnail.svg"), ["/thumbnail.svg", "/background.svg"]);
  assert.deepEqual(getThumbnailSources("/frame.svg"), ["/frame.svg"]);
  assert.deepEqual(getThumbnailSources("/frame.svg", "/frame.svg"), ["/frame.svg"]);
});

test("conflict target names follow the catalog hierarchy", () => {
  assert.equal(getSelectionTargetName(catalog, { kind: "card-type", cardType: "big-time" }), "Big Time");
  assert.equal(getSelectionTargetName(catalog, { kind: "series", seriesId: "fixture-epic-studies" }), "Epic frame studies");
  assert.equal(getSelectionTargetName(catalog, { kind: "template", templateId: "fixture-study-warm" }), "Warm canvas study");
  assert.equal(getSelectionTargetName(catalog, { kind: "frame", frameId: "fixture-frame-accent" }), "Accent fixture frame");
  assert.equal(getSelectionTargetName(catalog, { kind: "frame", frameId: "missing" }), undefined);
});

function combinedConflict() {
  const store = createEditorStore(catalog, teamCatalogSchema.parse(developmentTeams));
  const { actions } = store.getState();
  actions.requestSelection({ kind: "card-type", cardType: "big-time" });
  actions.setPlayerName("Fixture player");
  actions.selectClub("fixture-club");
  actions.setCardDate("2026-06-23");
  actions.setFontSize("name", 50);
  actions.setFontSize("date", 26);
  actions.setPreviewZoom(1.25);
  for (const id of ["one", "two", "three"]) {
    assert.equal(actions.addImageLayer({ id, assetId: `asset-${id}` }).status, "applied");
  }
  const before = store.getState().project;
  const request = actions.requestSelection({ kind: "card-type", cardType: "show-time" });
  assert.equal(request.status, "transition-conflict");
  assert.equal(store.getState().project, before);
  return { store, actions, before, request };
}

test("combined conflicts require each explicit option before building a resolution", () => {
  const { before, request } = combinedConflict();
  const ready = {
    removeImageIds: ["three", "one"],
    clearDate: true,
    resetFontSizes: ["name", "date"],
  } satisfies TransitionResolution;
  for (const partial of [
    { removeImageIds: ["one"] },
    { removeImageIds: ["one", "one"] },
    { removeImageIds: ["missing", "one"] },
    { clearDate: undefined },
    { resetFontSizes: ["name"] },
    { resetFontSizes: ["date", "date"] },
    { resetFontSizes: ["name", "date", "position"] },
  ] satisfies Partial<TransitionResolution>[]) {
    assert.equal(getConfirmedResolution(request.conflicts, before.images, { ...ready, ...partial }), null);
  }
  assert.deepEqual(getConfirmedResolution(request.conflicts, before.images, ready), {
    ...ready, removeImageIds: ["one", "three"],
  });
});

test("the gallery resolution preserves unrelated data and applies once", () => {
  const { store, actions, before, request } = combinedConflict();
  const resolution = getConfirmedResolution(request.conflicts, before.images, {
    removeImageIds: ["one", "three"], clearDate: true, resetFontSizes: ["name", "date"],
  });
  assert.ok(resolution);
  let updates = 0;
  const unsubscribe = store.subscribe(() => updates++);
  assert.equal(actions.resolveTransition(request.transitionId, resolution).status, "applied");
  unsubscribe();
  const { project, ui } = store.getState();
  assert.equal(updates, 1);
  assert.equal(project.selection.templateId, "fixture-show-time");
  assert.equal(project.player.name, before.player.name);
  assert.equal(project.player.date, undefined);
  assert.equal(project.team, before.team);
  assert.deepEqual(project.images, [before.images[1]]);
  assert.equal(project.typography.name, 32);
  assert.equal(project.typography.date, undefined);
  assert.equal(ui.previewZoom, 1.25);
});

test("the alternate study updates artwork, scale, text layout and layer order through the registry", () => {
  const store = createEditorStore(catalog);
  const { actions } = store.getState();
  actions.setPlayerName("Fixture player");
  actions.setPreviewZoom(1.25);
  assert.equal(actions.requestSelection({ kind: "series", seriesId: "fixture-epic-studies" }).status, "applied");
  assert.equal(actions.requestSelection({ kind: "template", templateId: "fixture-study-warm" }).status, "applied");
  const state = store.getState();
  const template = store.selectors.template(state);
  const frame = store.selectors.frame(state);
  assert.ok(template && frame);
  const layers = getPreviewLayers(template, frame, state.project.player, state.project.typography);
  assert.deepEqual(template.dimensions, { width: 640, height: 904 });
  assert.equal(getPreviewScale({ width: 360, height: 700 }, template.dimensions, state.ui.previewZoom), 320 / 640 * 1.25);
  assert.deepEqual(layers.slice(0, 4).map(({ id }) => id), ["background", "player-images", "stars", "frame"]);
  const background = layers.find((layer) => layer.id === "background");
  const name = layers.find((layer) => layer.id === "name");
  assert.ok(background?.kind === "asset" && name?.kind === "text");
  assert.match(background.path, /background-warm-study[.]svg$/);
  assert.equal(frame.id, "fixture-frame-accent");
  assert.equal(name.value, "Fixture player");
  assert.equal(name.style.layout.y, 740);
});
