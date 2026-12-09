import assert from "node:assert/strict";
import { test } from "node:test";
import { clampZoom, getPreviewLayers, getPreviewScale } from "../src/components/preview/preview-model.mts";
import { createInitialEditorDraft } from "../src/domain/cards/editor-state.mts";
import { templateCatalogSchema } from "../src/domain/cards/catalog.mts";
import { developmentCatalog } from "../src/domain/cards/fixtures/development-catalog.mts";
import { resolveCompatibleFrame, resolveDefaultFrame, resolveTemplate } from "../src/domain/cards/registry.mts";

const catalog = templateCatalogSchema.parse(developmentCatalog);
const card = { width: 480, height: 678 };
const draftPlayer = createInitialEditorDraft(catalog).player;

test("preview fitting uses the available dimension, preserves aspect ratio, and caps fit at natural size", () => {
  assert.equal(getPreviewScale({ width: 320, height: 600 }, card, 1), 280 / 480);
  assert.equal(getPreviewScale({ width: 700, height: 380 }, card, 1), 340 / 678);
  assert.equal(getPreviewScale({ width: 1200, height: 900 }, card, 1), 1);
  assert.equal(getPreviewScale({ width: 0, height: 0 }, card, 1), 0);
  const scale = getPreviewScale({ width: 320, height: 600 }, card, 1.5);
  assert.equal(scale * card.width, 420);
  assert.equal((scale * card.width) / (scale * card.height), card.width / card.height);
});

test("preview zoom stays between 25 and 200 percent of fit", () => {
  assert.equal(clampZoom(-1), 0.25);
  assert.equal(clampZoom(3), 2);
  assert.equal(clampZoom(1.25), 1.25);
  assert.equal(clampZoom(NaN), 1);
});

test("preview layers preserve fixture order and resolve the selected frame asset", () => {
  const template = resolveTemplate(catalog, "fixture-show-time")!;
  const frame = resolveDefaultFrame(catalog, template.id)!;
  const player = { name: "Example player", rating: 108, position: "CF" as const };
  const layers = getPreviewLayers(template, frame, player, {});
  assert.deepEqual(layers.map(({ id }) => id), [...template.renderOrder]);
  const name = layers.find((layer) => layer.kind === "text" && layer.id === "name");
  assert.ok(name?.kind === "text");
  assert.equal(name.style.layout.rotation, -90);

  const epic = resolveTemplate(catalog, "fixture-epic")!;
  const selectedFrame = resolveCompatibleFrame(catalog, epic.id, "fixture-frame-accent")!;
  const artwork = getPreviewLayers(epic, selectedFrame, draftPlayer, {});
  const accentFrame = artwork.find((layer) => layer.kind === "asset" && layer.id === "frame");
  assert.ok(accentFrame?.kind === "asset");
  assert.equal(accentFrame.path, selectedFrame.asset.path);
  assert.equal(accentFrame.width, 480);
});

test("the separate star layer is used only with fixed-star templates", () => {
  for (const template of catalog.templates) {
    const frame = resolveDefaultFrame(catalog, template.id)!;
    const stars = getPreviewLayers(template, frame, draftPlayer, {}).filter(({ id }) => id === "stars");
    assert.equal(stars.length, template.stars.mode === "fixed" ? 1 : 0);
    assert.equal(frame.embeddedStars, template.stars.mode === "embedded" ? 5 : 0);
  }
});

test("text honors the saved size, formats applicable dates, and omits blank draft values", () => {
  const bigTime = resolveTemplate(catalog, "fixture-big-time")!;
  const frame = resolveDefaultFrame(catalog, bigTime.id)!;
  const blank = getPreviewLayers(bigTime, frame, draftPlayer, {});
  assert.equal(blank.some(({ kind }) => kind === "text"), false);

  const player = { name: "Example player", rating: 108, position: "CF" as const, date: "2026-06-23" };
  const layers = getPreviewLayers(bigTime, frame, player, { name: 50 });
  const name = layers.find((layer) => layer.kind === "text" && layer.id === "name");
  const date = layers.find((layer) => layer.kind === "text" && layer.id === "date");
  assert.ok(name?.kind === "text" && date?.kind === "text");
  assert.equal(name.size, 50);
  assert.equal(name.style.fontWeight, 700);
  assert.equal(date.value, "23 Jun '26");
  assert.equal(date.size, 22);
  const epic = resolveTemplate(catalog, "fixture-epic")!;
  assert.equal(getPreviewLayers(epic, resolveDefaultFrame(catalog, epic.id)!, player, {}).some(({ id }) => id === "date"), false);
});
