import assert from "node:assert/strict";
import { test } from "node:test";
import {
  calibrationPlayers, createCalibration, moveCalibrationLayer, serializeCalibration, updateCalibration, validateCalibration,
} from "../src/components/template-lab/calibration-model.mts";
import { getPreviewLayers } from "../src/components/preview/preview-model.mts";
import { mainCardCatalog, suppliedArtworkCatalog } from "../src/domain/cards/supplied-artwork-catalog.mts";
import { cardTemplateSchema } from "../src/domain/cards/template.mts";
import { getPngOutput } from "../src/domain/export/export-model.mts";
import { createEditorStore } from "../src/stores/editor-store.mts";

const catalog = mainCardCatalog;
const epic = suppliedArtworkCatalog.templates[0];

test("every supplied template validates and serializes the actual configuration at all three output scales", () => {
  assert.equal(suppliedArtworkCatalog.templates.length, 19);
  for (const original of suppliedArtworkCatalog.templates) {
    const current = createCalibration(original);
    const { issues, template } = validateCalibration(original, current.draft, catalog);
    assert.deepEqual(issues, [], original.id);
    const json = JSON.parse(serializeCalibration(template));
    assert.deepEqual(cardTemplateSchema.parse(json), original);
    assert.ok([680, 688].includes(json.dimensions.height));
    for (const ratio of [1, 2, 3]) {
      assert.deepEqual(getPngOutput(json.dimensions, ratio), {
        width: 480 * ratio, height: json.dimensions.height * ratio, pixelRatio: ratio,
      });
    }
  }
});

test("invalid calibration values retain the last valid preview and reset restores the catalog configuration", () => {
  const current = createCalibration(epic);
  const draft = { ...current.draft, dimensions: { width: 496, height: 688 } };
  const edited = updateCalibration(current, draft, epic, catalog);
  assert.deepEqual(edited.preview.dimensions, draft.dimensions);
  for (const bad of [
    { ...draft, dimensions: { width: Number.NaN, height: 680 } },
    { ...draft, dimensions: { width: 10_000, height: 680 } },
    { ...draft, layout: { ...draft.layout, frameFit: { x: 0, y: 0, width: 0, height: 680 } } },
    { ...draft, typography: { ...draft.typography, name: { ...draft.typography.name, fontWeight: 0 } } },
    { ...draft, typography: { ...draft.typography, name: { ...draft.typography.name, fontSize: { min: 40, default: 30, max: 50 } } } },
    { ...draft, renderOrder: [...draft.renderOrder, "name"] } as typeof draft,
  ]) {
    const invalid = updateCalibration(edited, bad, epic, catalog);
    assert.ok(invalid.issues.length);
    assert.equal(invalid.preview, edited.preview);
  }
  assert.deepEqual(createCalibration(epic).draft, epic);
  assert.equal(epic.dimensions.width, 480);
});

test("calibration keeps stable asset, template and frame IDs and cannot add incompatible star art", () => {
  for (const invalid of [
    { ...epic, id: "new-id" },
    { ...epic, background: { ...epic.background, id: "wrong-background" } },
    { ...epic, frameIds: ["fixture-frame-plain"] },
    { ...epic, defaultFrameId: epic.frameIds[1] },
  ]) assert.ok(validateCalibration(epic, invalid, catalog).issues.length);

  const fixed = catalog.templates.find(({ stars }) => stars.mode === "fixed")!;
  assert.ok(validateCalibration(epic, { ...epic, stars: fixed.stars }, catalog).issues.length);
  assert.deepEqual(moveCalibrationLayer(epic.renderOrder, "background", 1), epic.renderOrder);
  assert.deepEqual(moveCalibrationLayer(epic.renderOrder, "player-images", -1), epic.renderOrder);
  assert.equal(moveCalibrationLayer(epic.renderOrder, "frame", -1)[1], "frame");
});

test("background placement, rotation, font assets and fixed star bounds reuse the composition layers", () => {
  const fixed = catalog.templates.find(({ stars }) => stars.mode === "fixed")!;
  if (fixed.stars.mode !== "fixed") assert.fail("missing fixed-star fixture");
  const name = { ...epic.typography.name, layout: { ...epic.typography.name.layout, orientation: "rotated" as const, rotation: -90 } };
  const draft = {
    ...fixed,
    layout: { ...fixed.layout, backgroundFit: { x: 10, y: 12, width: 400, height: 630 } },
    typography: { ...fixed.typography, name },
    stars: { ...fixed.stars, layout: { ...fixed.stars.layout, x: 172 } },
  };
  const { template, issues } = validateCalibration(fixed, draft, catalog);
  assert.deepEqual(issues, []);
  const frame = catalog.frames.find(({ id }) => id === template.defaultFrameId)!;
  const layers = getPreviewLayers(template, frame, { name: "João", rating: 108, position: "CF" }, {});
  const background = layers.find(({ id }) => id === "background");
  const stars = layers.find(({ id }) => id === "stars");
  const text = layers.find(({ id }) => id === "name");
  assert.equal(background?.kind === "asset" && background.contain.x, 10);
  assert.equal(stars?.kind === "asset" && stars.x, 172);
  assert.equal(text?.kind === "text" && text.style.layout.rotation, -90);
  assert.equal(text?.kind === "text" && text.style.fontAsset.path, "/eFootballSans-Regular.woff2");
  assert.equal(text?.kind === "text" && text.style.fontWeight, 400);
});

test("calibration state stays separate from the main draft and respects portrait limits", () => {
  const store = createEditorStore(catalog);
  store.getState().actions.setPlayerName("Saved editor draft");
  const snapshot = store.getState();
  const current = createCalibration(epic);
  current.draft.layout.imageAnchor.x = 210;
  const update = updateCalibration(current, current.draft, epic, catalog);
  assert.equal(update.preview.layout.imageAnchor.x, 210);
  assert.equal(store.getState(), snapshot);
  assert.equal(epic.layout.imageAnchor.x, 240);
  const pair = calibrationPlayers(update.preview, catalog, true);
  assert.equal(pair.length, 2);
  assert.equal(pair[0].transform.flipped, true);
  assert.equal(pair[0].transform.crop.width, 0.88);
  const highlight = catalog.templates.find(({ id }) => id === "supplied-highlight-1")!;
  assert.equal(calibrationPlayers(highlight, catalog, true).length, 1);
});
