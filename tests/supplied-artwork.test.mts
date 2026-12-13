import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { getPreviewLayers, fitTeamMark } from "../src/components/preview/preview-model.mts";
import { cardFontFamily, prepareCardFonts, usesCardFontFallback } from "../src/components/preview/rendering-assets.mts";
import { templateCatalogSchema } from "../src/domain/cards/catalog.mts";
import { developmentCatalog } from "../src/domain/cards/fixtures/development-catalog.mts";
import { developmentTeams } from "../src/domain/cards/fixtures/development-teams.mts";
import { listCompatibleFrames, resolveDefaultFrame } from "../src/domain/cards/registry.mts";
import { mainCardCatalog, suppliedArtworkCatalog } from "../src/domain/cards/supplied-artwork-catalog.mts";
import { cardTemplateSchema } from "../src/domain/cards/template.mts";
import { getPngOutput } from "../src/domain/export/export-model.mts";
import { captureExportPlan } from "../src/domain/export/export-model.mts";
import { ACTIVE_PROJECT, decodeProjectRecord, RECORD_VERSION } from "../src/domain/persistence/records.mts";
import { createEditorStore } from "../src/stores/editor-store.mts";

const catalog = templateCatalogSchema.parse(mainCardCatalog);
const { frames, templates } = templateCatalogSchema.parse(suppliedArtworkCatalog);
const epic = templates.find(({ id }) => id === "supplied-epic-27")!;
const bigTime = templates.find(({ id }) => id === "supplied-big-time-24")!;
const teamCatalog = developmentTeams;
const publicFile = (url: string) => new URL(`../public${url}`, import.meta.url);

test("the supplied catalog validates across all four types and preserves independent frame and background identities", () => {
  assert.equal(templates.length, 19);
  assert.deepEqual(suppliedArtworkCatalog.series.map(({ cardType }) => cardType).filter((type, i, types) => types.indexOf(type) === i),
    ["epic", "big-time", "show-time", "highlight"]);
  assert.deepEqual(frames.map(({ id, asset }) => [id, asset.id, asset.path]), [
    ["supplied-frame-blue", "frame-art-blue", "/backgrounds/frameblue.webp"],
    ["supplied-frame-blue-blue", "frame-art-blue-blue", "/backgrounds/frameblueblue.webp"],
    ["supplied-frame-blue-gold", "frame-art-blue-gold", "/backgrounds/framebluegold.webp"],
    ["supplied-frame-blue-orange", "frame-art-blue-orange", "/backgrounds/frameblueorange.webp"],
  ]);
  const backgrounds = templates.map(({ background }) => background);
  assert.equal(new Set(backgrounds.map(({ id }) => id)).size, templates.length);
  assert.equal(new Set(backgrounds.map(({ path }) => path)).size, templates.length);
  const registered = new Set(backgrounds.map(({ path }) => path));
  for (const file of ["epic24", "epic25", "bigtime26", "bigtime27", "bigtimeworldcup26", "showtimeworldcup26"]) {
    assert.ok(registered.has(`/backgrounds/${file}.webp`));
  }
  for (const { path } of [...backgrounds, ...frames.map(({ asset }) => asset)]) {
    assert.ok(existsSync(publicFile(path)), path);
  }
});

test("supplied paths stay local and asset identity can survive a file-reference change", () => {
  assert.equal(epic.background.id, "background-epic-27");
  assert.equal(epic.background.path, "/backgrounds/epic27.webp");
  for (const path of ["https://example.test/epic.webp", "//example.test/epic.webp", "/backgrounds/../epic.webp", "/backgrounds/%2e%2e/epic.webp"]) {
    assert.equal(cardTemplateSchema.safeParse({ ...epic, background: { ...epic.background, path } }).success, false);
  }

  const store = createEditorStore(catalog, teamCatalog);
  const snapshot = store.getState().project;
  const replacement = templateCatalogSchema.parse({
    ...catalog,
    templates: catalog.templates.map((item) => item.id === epic.id
      ? { ...item, background: { ...epic.background, path: "/backgrounds/replacement.webp" } }
      : item),
  });
  const newStore = createEditorStore(replacement, teamCatalog);
  const restored = newStore.parseProject(snapshot);
  assert.deepEqual(restored, snapshot);
  assert.equal(replacement.templates.find(({ id }) => id === restored.selection.templateId)?.background.id, epic.background.id);
});

test("both artwork aspect ratios and template export sizes stay exact through all scales", () => {
  const tallFiles = new Set([
    "epic24.webp", "epic25.webp", "epic26.webp",
    "bigtime24.webp", "bigtime25.webp", "bigtime26.webp", "bigtime27.webp",
    "showtime23.webp", "showtime24.webp", "showtime26.webp",
  ]);
  for (const template of templates) {
    const file = template.background.path.split("/").at(-1)!;
    assert.deepEqual(template.dimensions, { width: 480, height: tallFiles.has(file) ? 688 : 680 }, template.id);
  }
  assert.deepEqual([1, 2, 3].map((scale) => getPngOutput(epic.dimensions, scale)), [
    { width: 480, height: 680, pixelRatio: 1 }, { width: 960, height: 1360, pixelRatio: 2 }, { width: 1440, height: 2040, pixelRatio: 3 },
  ]);
  assert.deepEqual([1, 2, 3].map((scale) => getPngOutput(bigTime.dimensions, scale)), [
    { width: 480, height: 688, pixelRatio: 1 }, { width: 960, height: 1376, pixelRatio: 2 }, { width: 1440, height: 2064, pixelRatio: 3 },
  ]);
});

test("provisional combinations use only supplied frames, keep embedded stars, and contain frame artwork", () => {
  const player = createEditorStore(catalog, teamCatalog).getState().project.player;
  for (const template of templates) {
    assert.equal(template.provisional, true);
    assert.deepEqual(listCompatibleFrames(catalog, template.id).map(({ id }) => id), frames.map(({ id }) => id));
    assert.equal(resolveDefaultFrame(catalog, template.id)?.id, "supplied-frame-blue");
    for (const frame of frames) {
      assert.equal(frame.embeddedStars, 5);
      assert.deepEqual(template.stars, { mode: "embedded" });
      const layers = getPreviewLayers(template, frame, player, {});
      assert.equal(layers.some(({ id }) => id === "stars"), false);
      assert.ok(layers.findIndex(({ id }) => id === "frame") > layers.findIndex(({ id }) => id === "player-images"));
      const layer = layers.find(({ id }) => id === "frame");
      assert.equal(layer?.kind, "asset");
      if (layer?.kind !== "asset" || !layer.contain) assert.fail("The supplied frame needs a contain box");
      const box = layer.contain;
      const result = fitTeamMark(box, { width: 1452, height: 2048 });
      assert.equal(result.width / result.height, 1452 / 2048);
      assert.equal(box.y + result.y + result.height, template.dimensions.height);
    }
  }
  const under = getPreviewLayers(epic, { ...frames[0], playerOrder: "below" }, player, {});
  assert.ok(under.findIndex(({ id }) => id === "frame") < under.findIndex(({ id }) => id === "player-images"));
});

test("local font faces are configured per field and warn when code points need fallback", async (context) => {
  for (const template of templates) {
    for (const style of Object.values(template.typography)) {
      assert.ok(style?.fontAsset);
      const { path, fallbackPaths, unicodeRange } = style.fontAsset;
      assert.deepEqual([path, ...fallbackPaths].map((source) => source.split(".").at(-1)), ["woff2", "woff", "ttf"]);
      assert.ok(unicodeRange);
      for (const source of [path, ...fallbackPaths]) assert.ok(existsSync(publicFile(source)), source);
    }
  }
  assert.deepEqual(Object.values(bigTime.typography).map(({ fontFamily, fontWeight }) => [fontFamily, fontWeight]), [
    ["eFootball Sans", 700], ["eFootball Stencil", 400], ["eFootball Sans", 700], ["eFootball Sans", 700],
  ]);

  const player = createEditorStore(catalog).getState().project.player;
  const sample = getPreviewLayers(epic, frames[0], { ...player, name: "João Félix" }, {});
  const unsupported = getPreviewLayers(epic, frames[0], { ...player, name: "山田" }, {});
  assert.equal(usesCardFontFallback(sample), false);
  assert.equal(usesCardFontFallback(unsupported), true);
  const node = sample.find((layer) => layer.kind === "text" && layer.id === "name");
  if (node?.kind !== "text") assert.fail("A name layer is required");
  assert.match(cardFontFamily(node), /, system-ui, sans-serif$/);

  const sourceFiles: string[] = [];
  let fail = true;
  const oldDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  const oldFontFace = Object.getOwnPropertyDescriptor(globalThis, "FontFace");
  context.after(() => {
    if (oldDocument) Object.defineProperty(globalThis, "document", oldDocument);
    else Reflect.deleteProperty(globalThis, "document");
    if (oldFontFace) Object.defineProperty(globalThis, "FontFace", oldFontFace);
    else Reflect.deleteProperty(globalThis, "FontFace");
  });
  Object.defineProperty(globalThis, "document", { configurable: true, value: { fonts: { add() {} } } });
  Object.defineProperty(globalThis, "FontFace", { configurable: true, value: class {
    constructor(_family: string, sources: string, descriptors: FontFaceDescriptors) {
      sourceFiles.push(sources);
      assert.equal(descriptors.weight, "700");
      assert.match(descriptors.unicodeRange, /^U\+/);
    }
    async load() {
      if (fail) throw new Error("mock font failed");
      return this;
    }
  } });
  await assert.rejects(prepareCardFonts(sample), /eFootball Sans.*could not be loaded/);
  fail = false;
  await prepareCardFonts(sample);
  await prepareCardFonts(unsupported);
  assert.equal(sourceFiles.length, 2);
  assert.match(sourceFiles[0], /Bold\.woff2.*Bold\.woff".*Bold\.ttf/);
});

test("template transitions keep compatible frame IDs and legacy persisted projects restore without conversion", () => {
  const store = createEditorStore(catalog, teamCatalog);
  const actions = store.getState().actions;
  assert.equal(store.getState().project.selection.templateId, epic.id);
  assert.equal(actions.requestSelection({ kind: "frame", frameId: frames[3].id }).status, "applied");
  assert.equal(actions.requestSelection({ kind: "template", templateId: "supplied-epic-24" }).status, "applied");
  assert.equal(store.getState().project.selection.frameId, frames[3].id);
  assert.equal(actions.addImageLayer({ id: "image-1", assetId: "source-1" }).status, "applied");
  assert.deepEqual(store.getState().project.images[0].transform, {
    x: 240, y: 338, scale: 1, rotation: 0, flipped: false, crop: { x: 0, y: 0, width: 1, height: 1 },
  });
  assert.equal(actions.requestSelection({ kind: "series", seriesId: "fixture-epic-series" }).status, "applied");
  assert.equal(store.getState().project.selection.frameId, "fixture-frame-plain");

  const fixtures = templateCatalogSchema.parse(developmentCatalog);
  for (const template of fixtures.templates) {
    assert.deepEqual(catalog.templates.find(({ id }) => id === template.id), template);
    const legacy = createEditorStore(fixtures, teamCatalog);
    const series = fixtures.series.find(({ id }) => id === template.seriesId)!;
    legacy.getState().actions.requestSelection({ kind: "card-type", cardType: series.cardType });
    legacy.getState().actions.requestSelection({ kind: "series", seriesId: template.seriesId });
    legacy.getState().actions.requestSelection({ kind: "template", templateId: template.id });
    const existing = legacy.getState().project;
    assert.equal(existing.selection.templateId, template.id);
    const saved = { id: ACTIVE_PROJECT, version: RECORD_VERSION, revision: 7, commitId: "legacy", savedAt: 1, snapshot: existing };
    assert.deepEqual(decodeProjectRecord(saved, store.parseProject), saved);
  }
  for (const frame of fixtures.frames) assert.deepEqual(catalog.frames.find(({ id }) => id === frame.id), frame);
});

test("the shared styles preserve stored portrait transforms and the distinct horizontal and vertical names", () => {
  const showcase = createEditorStore(catalog, teamCatalog);
  const actions = showcase.getState().actions;
  assert.equal(actions.requestSelection({ kind: "card-type", cardType: "big-time" }).status, "applied");
  const transform = { x: 213, y: 355, scale: 0.8, rotation: -12, flipped: true,
    crop: { x: 0.1, y: 0.2, width: 0.85, height: 0.72 } };
  assert.equal(actions.addImageLayer({ id: "existing", assetId: "existing-image", transform }).status, "applied");
  const record = { id: ACTIVE_PROJECT, version: RECORD_VERSION, revision: 14, commitId: "previous",
    savedAt: 1, snapshot: showcase.getState().project };
  assert.deepEqual(decodeProjectRecord(record, showcase.parseProject), record);
  assert.deepEqual(record.snapshot.images[0].transform, transform);

  const showTime = templates.find(({ id }) => id === "supplied-show-time-22")!;
  const highlight = templates.find(({ id }) => id === "supplied-highlight-1")!;
  assert.equal(showTime.typography.name.layout.rotation, 90);
  assert.equal(showTime.typography.name.layout.align, "left");
  assert.equal(epic.typography.name.layout.orientation, "horizontal");
  assert.deepEqual(highlight.typography.name.layout, showTime.typography.name.layout);
  for (const template of [epic, showTime, highlight]) assert.equal(template.typography.date, undefined);
  assert.equal(bigTime.typography.name.layout.orientation, "horizontal");
  assert.equal(bigTime.typography.date?.layout.orientation, "horizontal");
  assert.ok(bigTime.typography.date!.layout.y < bigTime.typography.name.layout.y);
  assert.ok(bigTime.typography.date!.fontSize.default < bigTime.typography.name.fontSize.default);
  for (const template of [showTime, bigTime]) {
    assert.equal(template.typography.rating.fontAsset?.path, "/eFootballStencil-Regular.woff2");
    assert.equal(template.typography.position.stroke?.width, 2);
    assert.equal(template.typography.name.shadow?.opacity, 0.55);
    assert.deepEqual(template.layout.teamMark.flagBorder, { color: "#ffffff", width: 1.5 });
    assert.equal(template.layout.teamMark.crestBorder, undefined);
    assert.ok(template.layout.imageFit.height > epic.layout.imageFit.height);
  }
  assert.deepEqual(highlight.typography.name.stroke, bigTime.typography.name.stroke);
  assert.deepEqual(highlight.layout.imageFit, epic.layout.imageFit);
});

test("all supplied team slots use the Big Time positions and clear the vertical name run", () => {
  for (const template of templates) {
    const { teamMark } = template.layout;
    assert.deepEqual([teamMark.x + teamMark.width / 2, teamMark.width, teamMark.height], [87,88,88]);
    const short = template.dimensions.height === 680;
    assert.equal(teamMark.y, short ? 170 : 178);
    assert.deepEqual(teamMark.crestSlot, { x:36, y:short ? 165 : 173, width:100, height:100 });
    const { position,name } = template.typography;
    assert.ok(teamMark.y - 1.5 > position.layout.y + position.fontSize.max);
    assert.deepEqual(teamMark.flagBorder,{color:"#ffffff",width:1.5});
    if (name.layout.rotation === 90) {
      assert.ok(name.layout.y > teamMark.y + teamMark.height + 1.5);
    }
  }
});

test("all supplied templates share Big Time text styles, centered positions and one-pixel edit ranges", () => {
  for (const template of templates) {
    const big = template.seriesId.startsWith("supplied-big-time");
    const vertical = template.seriesId.startsWith("supplied-show-time") || template.seriesId.startsWith("supplied-highlight");
    const short = template.dimensions.height === 680;
    const baseline = templates.find(({ id }) => id === (short ? "supplied-big-time-world-cup-26" : "supplied-big-time-24"))!;
    for (const [field,size] of [["rating",95],["position",51],["name",54],["date",35]] as const) {
      const actual = template.typography[field];
      if (field === "date" && !big) {
        assert.equal(actual,undefined);
        continue;
      }
      const {layout,fontSize,...style} = actual!;
      const {layout:baselineLayout,fontSize:baselineSize,...baselineStyle} = baseline.typography[field]!;
      assert.deepEqual(style,baselineStyle);
      assert.deepEqual([fontSize.default,fontSize.min,fontSize.max,fontSize.step],
        [size,Math.round(size*0.9),Math.round(size*1.1),1]);
      assert.equal(fontSize.default,baselineSize.default);
      if (field !== "name" || !vertical) assert.deepEqual(layout,baselineLayout);
    }
    const { rating,position,name } = template.typography;
    assert.deepEqual(rating.layout, { x:0,y:short?7:15,width:174,align:"center",orientation:"horizontal",rotation:0 });
    assert.deepEqual(position.layout, { x:19,y:short?100:108,width:136,align:"center",orientation:"horizontal",rotation:0 });
    if (vertical) {
      assert.deepEqual(name.layout, { x:117,y:short?281:289,width:336,align:"left",orientation:"rotated",rotation:90 });
    }
    assert.deepEqual(template.layout.teamMark,baseline.layout.teamMark);
  }
});

test("saved Show Time edit values reopen without widening the active sliders or the old accepted increments", () => {
  const store = createEditorStore(catalog, teamCatalog);
  const { actions } = store.getState();
  assert.equal(actions.requestSelection({kind:"card-type",cardType:"show-time"}).status,"applied");
  const project = { ...store.getState().project, typography:{ rating:83, position:45, name:43 } };
  const record = {id:ACTIVE_PROJECT,version:RECORD_VERSION,revision:7,commitId:"prior-show-time",savedAt:1,snapshot:project};
  assert.deepEqual(decodeProjectRecord(record,store.parseProject),record);
  assert.equal(actions.replaceProject(project).status,"applied");
  assert.equal(actions.setFontSize("rating",83).status,"invalid-input");
  assert.equal(store.parseProject({...project,typography:{rating:81}}),undefined);
  assert.equal(store.parseProject({...project,typography:{rating:83.5}}),undefined);
  assert.equal(actions.resetAllFontSizes().status,"applied");
  assert.deepEqual(store.getState().project.typography,{rating:95,position:51,name:54});
  assert.equal(actions.undo().status,"applied");
  assert.deepEqual(store.getState().project.typography,project.typography);
});

test("old font values remain restorable and exportable while edits, resets and transitions enforce current ranges", () => {
  const store = createEditorStore(catalog,teamCatalog);
  const detach = store.attachHistoryAssets({
    maxEncodedBytes: 1024,
    sizeOf: (id) => id === "original" ? 10 : undefined,
    checkRestore: (project) => project.images.some(({ assetId }) => assetId !== "original") ? "Missing original" : undefined,
  });
  const actions = store.getState().actions;
  assert.equal(actions.requestSelection({kind:"card-type",cardType:"big-time"}).status,"applied");
  actions.setPlayerName("Saved sample");
  actions.setOverallRating(108);
  actions.setPlayerPosition("CF");
  actions.setCardDate("2026-06-23");
  actions.selectClub("fixture-club");
  actions.addImageLayer({id:"image-1",assetId:"original"});
  const old = { ...store.getState().project, typography:{rating:64,position:31.5,name:36,date:22} };
  const persisted = {id:ACTIVE_PROJECT,version:RECORD_VERSION,revision:7,commitId:"before-calibration",savedAt:1,snapshot:old};
  assert.deepEqual(decodeProjectRecord(persisted,store.parseProject),persisted);
  assert.equal(actions.replaceProject(old).status,"applied");
  assert.deepEqual(captureExportPlan(store,1).project,old);
  assert.equal(actions.setFontSize("rating",64).status,"invalid-input");
  assert.equal(actions.setFontSize("rating",95.5).status,"invalid-input");
  assert.equal(actions.setFontSize("rating",85).status,"invalid-input");
  assert.equal(actions.setFontSize("rating",106).status,"invalid-input");
  assert.equal(actions.requestSelection({kind:"template",templateId:"supplied-big-time-25"}).status,"transition-conflict");
  assert.equal(actions.setFontSize("rating",86).status,"applied");
  assert.equal(actions.setFontSize("rating",105).status,"applied");
  assert.equal(actions.resetFontSize("rating").status,"applied");
  assert.equal(store.getState().project.typography.rating,95);
  assert.equal(actions.resetAllFontSizes().status,"applied");
  assert.deepEqual(store.getState().project.typography,{rating:95,position:51,name:54,date:35});
  assert.equal(actions.undo().status,"applied");
  assert.equal(store.getState().project.typography.position,31.5);
  assert.equal(actions.redo().status,"applied");
  assert.equal(store.getState().project.typography.position,51);
  assert.deepEqual(store.getState().project.images,old.images);
  detach();
});
