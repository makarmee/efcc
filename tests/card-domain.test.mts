import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import type { CardType } from "../src/domain/cards/card-rules.mts";
import { catalogStructureSchema, templateCatalogSchema } from "../src/domain/cards/catalog.mts";
import {
  createInitialEditorDraft, transitionSelection, validateCompletedCard as validateComplete, validateEditorDraft as validateDraft, type EditorState,
} from "../src/domain/cards/editor-state.mts";
import { developmentCatalog } from "../src/domain/cards/fixtures/development-catalog.mts";
import { developmentTeams } from "../src/domain/cards/fixtures/development-teams.mts";
import { createDefaultImageTransform, imageCropSchema, imageTransformSchema } from "../src/domain/cards/player-image.mts";
import { formatCardDate, playerInfoSchema, teamSelectionSchema } from "../src/domain/cards/player.mts";
import {
  isSelectionCompatible, listCardTypes, listCompatibleFrames, listSeries, listTemplates, resolveCompatibleFrame,
  resolveDefaultFrame, resolveDefaultSelection, resolveDefaultTypography, resolveImageLimits, resolveTemplate, resolveTemplateLayout,
} from "../src/domain/cards/registry.mts";
import { assetReferenceSchema, cardTemplateSchema } from "../src/domain/cards/template.mts";
import { teamCatalogSchema } from "../src/domain/cards/team-catalog.mts";
import { createTeamRegistry } from "../src/domain/cards/team-registry.mts";

const catalog = templateCatalogSchema.parse(developmentCatalog);
const teams = createTeamRegistry(teamCatalogSchema.parse(developmentTeams));
const validateCompletedCard = (input: unknown, catalog: Parameters<typeof validateComplete>[1]) => validateComplete(input, catalog, teams);
const validateEditorDraft = (input: unknown, catalog: Parameters<typeof validateDraft>[1]) => validateDraft(input, catalog, teams);
const epic = developmentCatalog.templates[0];
const dimensions = { width: 480, height: 678 };

function draftFor(cardType: CardType): EditorState {
  const draft = createInitialEditorDraft(catalog);
  const result = transitionSelection(catalog, draft, { kind: "card-type", cardType });
  assert.equal(result.status, "applied");
  return result.draft;
}

function withImages(draft: EditorState, count: number): EditorState {
  return {
    ...draft,
    images: Array.from({ length: count }, (_, index) => ({
      id: `image-${index + 1}`,
      assetId: `asset-${index + 1}`,
      transform: createDefaultImageTransform(dimensions),
    })),
  };
}

function completeFields(draft: EditorState): EditorState {
  return {
    ...draft,
    player: { ...draft.player, name: "Player Name", rating: 108, position: "CF" },
    team: { kind: "club", clubId: "fixture-club" },
  };
}

function hasIssue(result: { success: boolean; error?: { issues: readonly { path: readonly PropertyKey[] }[] } }, path: string) {
  assert.equal(result.success, false, `Expected validation to fail for ${path}.`);
  assert.ok(result.error?.issues.some((issue) => issue.path.join(".") === path), `Expected a validation issue at ${path}.`);
}

test("the fixture catalog covers every card type and round-trips as JSON", () => {
  assert.deepEqual(listCardTypes(), ["epic", "big-time", "show-time", "highlight"]);
  for (const cardType of listCardTypes()) {
    const [series] = listSeries(catalog, cardType);
    assert.equal(listTemplates(catalog, series.id).length, 1);
  }
  assert.deepEqual(templateCatalogSchema.parse(JSON.parse(JSON.stringify(catalog))), catalog);
});

test("fixture asset references point to local files and both star modes use five stars", () => {
  for (const { background } of catalog.templates) {
    assert.ok(existsSync(new URL(`../public${background.path}`, import.meta.url)));
  }
  for (const { asset, embeddedStars } of catalog.frames) {
    const svg = readFileSync(new URL(`../public${asset.path}`, import.meta.url), "utf8");
    assert.equal([...svg.matchAll(/<use href="#star"/g)].length, embeddedStars);
  }
  const fixed = catalog.templates[0].stars;
  assert.equal(fixed.mode, "fixed");
  const svg = readFileSync(new URL(`../public${fixed.asset.path}`, import.meta.url), "utf8");
  assert.equal([...svg.matchAll(/<use href="#star"/g)].length, fixed.count);
});

test("asset references require a recognized kind and a local public path", () => {
  for (const path of ["https://example.test/card.svg", "/assets/../card.svg", "/assets/%2e%2e/card.svg", "/card.svg"]) {
    hasIssue(assetReferenceSchema.safeParse({ kind: "background", path }), "path");
  }
  assert.equal(cardTemplateSchema.safeParse({ ...epic, background: catalog.frames[0].asset }).success, false);
});

test("catalog validation detects duplicate IDs within each collection", () => {
  for (const key of ["series", "templates", "frames"] as const) {
    hasIssue(templateCatalogSchema.safeParse({ ...catalog, [key]: [...catalog[key], catalog[key][0]] }), `${key}.${catalog[key].length}.id`);
  }
});

test("catalog rejects unsupported card types and templates with unknown series", () => {
  const unsupported = { ...catalog.series[0], cardType: "unknown-type" };
  hasIssue(templateCatalogSchema.safeParse({ ...catalog, series: [unsupported] }), "series.0.cardType");
  hasIssue(templateCatalogSchema.safeParse({ ...catalog, templates: [{ ...epic, seriesId: "missing-series" }] }), "templates.0.seriesId");
});

test("catalog distinguishes structural validation from missing frame references", () => {
  const missing = { ...catalog, templates: [{ ...epic, frameIds: ["missing-frame"], defaultFrameId: "missing-frame" }] };
  assert.equal(catalogStructureSchema.safeParse(missing).success, true);
  hasIssue(templateCatalogSchema.safeParse(missing), "templates.0.frameIds.0");
});

test("catalog rejects an existing but incompatible default frame", () => {
  hasIssue(templateCatalogSchema.safeParse({
    ...catalog, templates: [{ ...epic, defaultFrameId: "fixture-frame-stars" }],
  }), "templates.0.defaultFrameId");
});

test("catalog prohibits duplicate star layers and frames inconsistent with the star mode", () => {
  hasIssue(templateCatalogSchema.safeParse({
    ...catalog, templates: [{ ...epic, renderOrder: [...epic.renderOrder, "stars"] }],
  }), "templates.0.renderOrder");
  hasIssue(templateCatalogSchema.safeParse({
    ...catalog,
    templates: [{ ...epic, frameIds: ["fixture-frame-stars"], defaultFrameId: "fixture-frame-stars" }],
  }), "templates.0.frameIds.0");
  hasIssue(templateCatalogSchema.safeParse({
    ...catalog, templates: [{ ...epic, renderOrder: [...epic.renderOrder, "efootball-logo"] }],
  }), "templates.0.renderOrder.8");
});

test("catalog applies date typography and date rendering only to Big Time", () => {
  const date = resolveTemplate(catalog, "fixture-big-time").typography.date;
  const withEpicDate = { ...epic, typography: { ...epic.typography, date }, renderOrder: [...epic.renderOrder, "date"] };
  hasIssue(templateCatalogSchema.safeParse({ ...catalog, templates: [withEpicDate] }), "templates.0.typography.date");
  hasIssue(templateCatalogSchema.safeParse({ ...catalog, templates: [withEpicDate] }), "templates.0.renderOrder");
  hasIssue(templateCatalogSchema.safeParse({
    ...catalog, templates: [{ ...epic, seriesId: "fixture-big-time-series" }],
  }), "templates.0.typography.date");
});

test("default selections infer parents, fill descendants and reject incompatible hints", () => {
  const showTime = resolveDefaultSelection(catalog, { templateId: "fixture-show-time" });
  assert.deepEqual(showTime, {
    cardType: "show-time", seriesId: "fixture-show-time-series", templateId: "fixture-show-time", frameId: "fixture-frame-accent",
  });
  assert.equal(isSelectionCompatible(catalog, showTime), true);
  assert.equal(isSelectionCompatible(catalog, { ...showTime, cardType: "epic" }), false);
  assert.equal(resolveDefaultSelection(catalog, { cardType: "epic", templateId: "fixture-show-time" }), undefined);
  assert.equal(resolveDefaultSelection(catalog, { cardType: "epic", templateId: null }).frameId, null);
  assert.equal(resolveDefaultSelection(catalog, { seriesId: "missing-series" }), undefined);
});

test("registry lists frames in template order and resolves only compatible frames", () => {
  assert.equal(resolveDefaultFrame(catalog, epic.id).id, "fixture-frame-plain");
  assert.deepEqual(listCompatibleFrames(catalog, epic.id).map(({ id }) => id), ["fixture-frame-plain", "fixture-frame-accent"]);
  assert.equal(resolveCompatibleFrame(catalog, epic.id, "fixture-frame-accent").id, "fixture-frame-accent");
  assert.equal(resolveCompatibleFrame(catalog, epic.id, "fixture-frame-stars"), undefined);
  assert.deepEqual(resolveTemplateLayout(catalog, epic.id).imageFit, { width: 280, height: 380 });
  assert.equal(resolveTemplate(catalog, "fixture-show-time").typography.name.layout.orientation, "rotated");
});

test("player ratings include both boundaries and reject fractions and out-of-range numbers", () => {
  for (const rating of [90, 112]) {
    assert.equal(playerInfoSchema.safeParse({ name: "Name", rating, position: "GK" }).success, true);
  }
  for (const rating of [89, 113, 100.5]) {
    hasIssue(playerInfoSchema.safeParse({ name: "Name", rating, position: "GK" }), "rating");
  }
});

test("player info rejects invalid positions and names over the provisional limit", () => {
  hasIssue(playerInfoSchema.safeParse({ name: "Name", rating: 108, position: "ST" }), "position");
  hasIssue(playerInfoSchema.safeParse({ name: "N".repeat(31), rating: 108, position: "CF" }), "name");
});

test("Big Time drafts can omit the date, and completed cards require a valid date", () => {
  const draft = completeFields(withImages(draftFor("big-time"), 1));
  assert.equal(validateEditorDraft(draft, catalog).success, true);
  hasIssue(validateCompletedCard(draft, catalog), "player.date");
  for (const date of ["2026-02-29", "2024-04-31", "2026-06-23T00:00:00Z", "0000-01-01"]) {
    hasIssue(validateEditorDraft({ ...draft, player: { ...draft.player, date } }, catalog), "player.date");
  }
  assert.equal(validateCompletedCard({ ...draft, player: { ...draft.player, date: "2024-02-29" } }, catalog).success, true);
  const epicDraft = draftFor("epic");
  hasIssue(validateEditorDraft({ ...epicDraft, player: { ...epicDraft.player, date: "2026-06-23" } }, catalog), "player.date");
});

test("card dates format from calendar components without a time zone", () => {
  assert.equal(formatCardDate("2026-06-23"), "23 Jun '26");
  assert.equal(formatCardDate("2018-07-14"), "14 Jul '18");
  assert.equal(formatCardDate("2000-02-01"), "01 Feb '00");
  assert.throws(() => formatCardDate("2023-02-29"));
});

test("Show Time and Highlight require exactly one image in a completed card", () => {
  for (const cardType of ["show-time", "highlight"] as const) {
    const draft = completeFields(draftFor(cardType));
    assert.equal(validateEditorDraft(draft, catalog).success, true);
    hasIssue(validateCompletedCard(draft, catalog), "images");
    hasIssue(validateEditorDraft(withImages(draft, 2), catalog), "images");
    assert.equal(validateCompletedCard(withImages(draft, 1), catalog).success, true);
  }
});

test("multi-image limits inherit card rules and apply each template cap", () => {
  assert.deepEqual(resolveImageLimits(catalog, "fixture-epic"), { min: 1, max: 3 });
  assert.deepEqual(resolveImageLimits(catalog, "fixture-big-time"), { min: 1, max: 4 });
  assert.deepEqual(resolveImageLimits(catalog, "fixture-highlight"), { min: 1, max: 1 });
  const draft = completeFields(draftFor("epic"));
  assert.equal(validateCompletedCard(withImages(draft, 3), catalog).success, true);
  hasIssue(validateEditorDraft(withImages(draft, 4), catalog), "images");
  const tightened = templateCatalogSchema.parse({
    ...catalog, templates: [{ ...epic, imageConstraints: { min: 2 } }],
  });
  assert.deepEqual(resolveImageLimits(tightened, epic.id), { min: 2, max: null });
  const oneImage = withImages(draft, 1);
  assert.equal(validateEditorDraft(oneImage, tightened).success, true);
  hasIssue(validateCompletedCard(oneImage, tightened), "images");
  const widenedSingle = { ...resolveTemplate(catalog, "fixture-show-time"), imageConstraints: { max: 2 } };
  hasIssue(templateCatalogSchema.safeParse({ ...catalog, templates: [widenedSingle] }), "templates.0.imageConstraints.max");
});

test("template typography validates finite layout values and coherent font ranges", () => {
  const style = epic.typography.name;
  for (const fontSize of [
    { min: 0, default: 42, max: 52 },
    { min: 42, default: 42, max: 40 },
    { min: 16, default: 54, max: 52 },
  ]) {
    assert.equal(cardTemplateSchema.safeParse({ ...epic, typography: { ...epic.typography, name: { ...style, fontSize } } }).success, false);
  }
  const invalidLayout = { ...style, layout: { ...style.layout, x: Infinity } };
  hasIssue(cardTemplateSchema.safeParse({
    ...epic, typography: { ...epic.typography, name: invalidLayout },
  }), "typography.name.layout.x");
  hasIssue(cardTemplateSchema.safeParse({ ...epic, dimensions: { width: 0, height: 678 } }), "dimensions.width");
  const draft = draftFor("epic");
  hasIssue(validateEditorDraft({ ...draft, typography: { name: 53 } }, catalog), "typography.name");
  hasIssue(validateEditorDraft({ ...draft, typography: { date: 22 } }, catalog), "typography.date");
});

test("image defaults center the original image and crop must stay inside it", () => {
  const transform = createDefaultImageTransform(dimensions);
  assert.deepEqual(transform, {
    x: 240, y: 339, scale: 1, rotation: 0, flipped: false, crop: { x: 0, y: 0, width: 1, height: 1 },
  });
  assert.equal(imageTransformSchema.safeParse({ ...transform, x: -10, rotation: -45 }).success, true);
  for (const invalid of [{ scale: 0 }, { scale: Infinity }, { x: NaN }, { y: Infinity }, { rotation: -Infinity }]) {
    assert.equal(imageTransformSchema.safeParse({ ...transform, ...invalid }).success, false);
  }
  hasIssue(imageCropSchema.safeParse({ x: 0.6, y: 0, width: 0.5, height: 1 }), "width");
  hasIssue(imageCropSchema.safeParse({ x: 0, y: 0.8, width: 1, height: 0.5 }), "height");
  hasIssue(imageCropSchema.safeParse({ x: 0, y: 0, width: 0, height: 1 }), "width");
});

test("team selections are exclusive and drafts can leave them empty", () => {
  assert.equal(teamSelectionSchema.safeParse({ kind: "nation", nationId: "test-nation" }).success, true);
  assert.equal(teamSelectionSchema.safeParse({ kind: "club", clubId: "test-club", nationId: "test-nation" }).success, false);
  const draft = { ...completeFields(withImages(draftFor("epic"), 1)), team: null };
  assert.equal(validateEditorDraft(draft, catalog).success, true);
  hasIssue(validateCompletedCard(draft, catalog), "team");
});

test("initial draft uses template defaults and an empty catalog permits an unselected draft", () => {
  const draft = createInitialEditorDraft(catalog);
  assert.equal(draft.schemaVersion, 1);
  assert.equal(draft.selection.templateId, epic.id);
  assert.deepEqual(draft.typography, resolveDefaultTypography(epic));
  assert.equal(validateEditorDraft(draft, catalog).success, true);
  hasIssue(validateCompletedCard(draft, catalog), "player.name");
  hasIssue(validateCompletedCard(draft, catalog), "player.rating");
  hasIssue(validateCompletedCard(draft, catalog), "player.position");
  const empty = { templates: [], series: [], frames: [] };
  const unselected = createInitialEditorDraft(empty);
  assert.deepEqual(unselected.selection, { cardType: null, seriesId: null, templateId: null, frameId: null });
  assert.equal(validateEditorDraft(unselected, empty).success, true);
  hasIssue(validateCompletedCard(unselected, empty), "selection.frameId");
});

test("completed composition round-trips with ordered image IDs and no transient or runtime data", () => {
  const draft = completeFields(withImages(draftFor("epic"), 2));
  draft.images.reverse();
  const roundTrip = validateCompletedCard(JSON.parse(JSON.stringify(draft)), catalog);
  assert.equal(roundTrip.success, true);
  assert.deepEqual(roundTrip.data, draft);
  assert.equal(validateEditorDraft({ ...draft, previewZoom: 2 }, catalog).success, false);
  hasIssue(validateEditorDraft({ ...draft, images: [draft.images[0], draft.images[0]] }, catalog), "images.1.id");
  hasIssue(validateEditorDraft({ ...draft, images: [{ ...draft.images[0], assetId: "blob:temporary" }] }, catalog), "images.0.assetId");
});

test("transitions preserve compatible frames and carry player, team and image data", () => {
  const draft = completeFields(withImages(draftFor("epic"), 1));
  draft.typography.name = 38;
  const frame = transitionSelection(catalog, draft, { kind: "frame", frameId: "fixture-frame-accent" });
  assert.equal(frame.status, "applied");
  const bigTime = transitionSelection(catalog, frame.draft, { kind: "card-type", cardType: "big-time" });
  assert.equal(bigTime.status, "applied");
  assert.equal(bigTime.draft.selection.frameId, "fixture-frame-accent");
  assert.equal(bigTime.draft.typography.name, 38);
  assert.equal(bigTime.draft.typography.date, 22);
  assert.deepEqual(bigTime.draft.player, draft.player);
  assert.deepEqual(bigTime.draft.team, draft.team);
  assert.deepEqual(bigTime.draft.images, draft.images);
  assert.equal(validateEditorDraft(bigTime.draft, catalog).success, true);
  hasIssue(validateCompletedCard(bigTime.draft, catalog), "player.date");
});

test("series and template transitions choose compatible defaults and reject cross-hierarchy selections", () => {
  const alternate = { ...epic, id: "alternate-epic", seriesId: "alternate-series", frameIds: ["fixture-frame-accent"], defaultFrameId: "fixture-frame-accent" };
  const otherTemplate = { ...epic, id: "other-epic", frameIds: ["fixture-frame-accent"], defaultFrameId: "fixture-frame-accent" };
  const expanded = templateCatalogSchema.parse({
    ...catalog,
    series: [...catalog.series, { id: "alternate-series", name: "Alternate series", cardType: "epic" }],
    templates: [...catalog.templates, alternate, otherTemplate],
  });
  const draft = draftFor("epic");
  const template = transitionSelection(expanded, draft, { kind: "template", templateId: otherTemplate.id });
  assert.equal(template.status, "applied");
  assert.equal(template.draft.selection.frameId, "fixture-frame-accent");
  const series = transitionSelection(expanded, draft, { kind: "series", seriesId: alternate.seriesId });
  assert.equal(series.status, "applied");
  assert.equal(series.draft.selection.templateId, alternate.id);
  const acrossSeries = transitionSelection(expanded, draft, { kind: "template", templateId: alternate.id });
  assert.equal(acrossSeries.status, "applied");
  assert.deepEqual(acrossSeries.draft.selection, series.draft.selection);
  assert.equal(transitionSelection(expanded, draft, { kind: "template", templateId: "fixture-show-time" }).status, "conflict");
  assert.equal(transitionSelection(expanded, draft, { kind: "frame", frameId: "fixture-frame-stars" }).status, "conflict");
});

test("transitions report simultaneous conflicts without changing existing data", () => {
  const draft = withImages(draftFor("big-time"), 2);
  draft.player.date = "2026-06-23";
  draft.typography.name = 50;
  draft.typography.date = 24;
  const before = structuredClone(draft);
  const change = transitionSelection(catalog, draft, { kind: "card-type", cardType: "show-time" });
  assert.equal(change.status, "conflict");
  assert.deepEqual(change.conflicts.map(({ code }) => code), [
    "image-limit", "date-not-applicable", "font-size-out-of-range", "font-size-not-applicable",
  ]);
  assert.deepEqual(draft, before);
});
