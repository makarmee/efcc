import assert from "node:assert/strict";
import { test } from "node:test";
import { getContentClip, getPreviewLayers, getTeamBorder } from "../src/components/preview/preview-model.mts";
import { templateCatalogSchema, type TemplateCatalog } from "../src/domain/cards/catalog.mts";
import { mainCardCatalog, suppliedArtworkCatalog } from "../src/domain/cards/supplied-artwork-catalog.mts";
import { cardTemplateSchema } from "../src/domain/cards/template.mts";
import { getPngOutput } from "../src/domain/export/export-model.mts";

const catalog: TemplateCatalog = mainCardCatalog;
const epic = suppliedArtworkCatalog.templates[0];

test("every supplied template validates and serializes the actual configuration at all three output scales", () => {
  assert.equal(suppliedArtworkCatalog.templates.length, 39);
  for (const original of suppliedArtworkCatalog.templates) {
    const json = JSON.parse(JSON.stringify(original));
    assert.deepEqual(cardTemplateSchema.parse(json), original);
    assert.ok([680, 688].includes(json.dimensions.height));
    for (const ratio of [1, 2, 3]) {
      assert.deepEqual(getPngOutput(json.dimensions, ratio), {
        width: 480 * ratio, height: json.dimensions.height * ratio, pixelRatio: ratio,
      });
    }
  }
});

test("the source schema rejects invalid dimensions, typography and layer order", () => {
  const draft = { ...epic, dimensions: { width: 496, height: 688 } };
  assert.deepEqual(cardTemplateSchema.parse(draft).dimensions, draft.dimensions);
  for (const bad of [
    { ...draft, dimensions: { width: Number.NaN, height: 680 } },
    { ...draft, layout: { ...draft.layout, frameFit: { x: 0, y: 0, width: 0, height: 680 } } },
    { ...draft, typography: { ...draft.typography, name: { ...draft.typography.name, fontWeight: 0 } } },
    { ...draft, typography: { ...draft.typography, name: { ...draft.typography.name, fontSize: { min: 40, default: 30, max: 50 } } } },
    { ...draft, renderOrder: [...draft.renderOrder, "name"] } as typeof draft,
  ]) assert.equal(templateCatalogSchema.safeParse({
    ...catalog, templates: catalog.templates.map(template => template.id === epic.id ? bad : template),
  }).success, false);
  assert.equal(epic.dimensions.width, 480);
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
  const template = cardTemplateSchema.parse(draft);
  const frame = catalog.frames.find(({ id }) => id === template.defaultFrameId)!;
  const layers = getPreviewLayers(template, frame, { name: "João", rating: 108, position: "CF" }, {});
  const background = layers.find(({ id }) => id === "background");
  const stars = layers.find(({ id }) => id === "stars");
  const text = layers.find(({ id }) => id === "name");
  assert.equal(background?.kind === "asset" && background.contain.x, 10);
  assert.equal(stars?.kind === "asset" && stars.x, 172);
  assert.equal(text?.kind === "text" && text.style.layout.rotation, -90);
  assert.equal(text?.kind === "text" && text.style.fontAsset.path, "/fonts/eFootballSans-Bold.woff2");
  assert.equal(text?.kind === "text" && text.style.fontWeight, 700);
});

test("supplied card art clips to the displayed frame at both ratios while legacy fixtures retain their defaults", () => {
  const nativeFrame = { width: 1452, height: 2048 };
  for (const template of suppliedArtworkCatalog.templates) {
    const clip = getContentClip(template, nativeFrame)!;
    assert.equal(clip.x, 0);
    assert.equal(clip.width, 480);
    const frameHeight = 480 * nativeFrame.height / nativeFrame.width;
    assert.equal(clip.height, frameHeight);
    assert.equal(clip.y, template.dimensions.height - frameHeight);
  }
  const legacy = catalog.templates.find(({ provisional }) => !provisional)!;
  assert.equal(getContentClip(legacy, nativeFrame), undefined);
  assert.equal(getTeamBorder(legacy.layout.teamMark, "nation"), undefined);
  assert.equal(legacy.typography.name.stroke, undefined);
  assert.equal(legacy.typography.name.shadow, undefined);
});

test("the source schema serializes optional effects and rejects invalid styling and rounded masks", () => {
  const draft = structuredClone(epic);
  const name = draft.typography.name;
  name.stroke = { color: "#222222", width: 1.5 };
  name.shadow = { color: "#080808", opacity: 0.6, blur: 2.5, offsetX: -1, offsetY: 2 };
  draft.layout.contentClip = { mode: "bounds", x: 3.5, y: 5, width: 470, height: 668, radius: 13 };
  draft.layout.teamMark.flagBorder = { color: "#ffffff", width: 2.5 };
  const template = cardTemplateSchema.parse(draft);
  assert.deepEqual(JSON.parse(JSON.stringify(template)).typography.name.stroke, name.stroke);
  assert.deepEqual(template.typography.name.shadow, name.shadow);
  assert.deepEqual(getContentClip(template), draft.layout.contentClip);
  assert.deepEqual(getTeamBorder(template.layout.teamMark, "nation"), draft.layout.teamMark.flagBorder);
  assert.equal(getTeamBorder(template.layout.teamMark, "club"), undefined);
  assert.equal(getTeamBorder({ ...template.layout.teamMark, flagBorder: { color: "#ffffff", width: 0 } }, "nation"), undefined);
  assert.deepEqual(getTeamBorder({ ...template.layout.teamMark, crestBorder: { color: "#112233", width: 1 } }, "club"),
    { color: "#112233", width: 1 });
  for (const edit of [
    { ...draft, layout: { ...draft.layout, contentClip: { ...draft.layout.contentClip, radius: 400 } } },
    { ...draft, typography: { ...draft.typography, name: { ...name, stroke: { color: "white", width: 1 } } } },
    { ...draft, typography: { ...draft.typography, name: { ...name, shadow: { ...name.shadow, opacity: 2 } } } },
  ]) assert.equal(cardTemplateSchema.safeParse(edit).success, false);
});
