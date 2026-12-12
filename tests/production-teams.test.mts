import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { loadCardArtwork, observeCardArtwork } from "../src/components/preview/rendering-assets.mts";
import { templateCatalogSchema } from "../src/domain/cards/catalog.mts";
import { developmentCatalog } from "../src/domain/cards/fixtures/development-catalog.mts";
import { developmentTeams } from "../src/domain/cards/fixtures/development-teams.mts";
import { mainTeamCatalog, productionTeams } from "../src/domain/cards/production-teams.mts";
import { mainCardCatalog } from "../src/domain/cards/supplied-artwork-catalog.mts";
import { getTeamArtwork, teamCatalogSchema } from "../src/domain/cards/team-catalog.mts";
import { createTeamRegistry } from "../src/domain/cards/team-registry.mts";
import { ACTIVE_PROJECT, decodeProjectRecord, RECORD_VERSION } from "../src/domain/persistence/records.mts";
import { createEditorStore } from "../src/stores/editor-store.mts";
import { captureExportPlan } from "../src/domain/export/export-model.mts";
import { fitTeamMark, getFlagBorderRect, getTeamBorder } from "../src/components/preview/preview-model.mts";

const catalog = teamCatalogSchema.parse(mainTeamCatalog);
const teams = createTeamRegistry(catalog);
const cards = templateCatalogSchema.parse(mainCardCatalog);
const manifest = JSON.parse(readFileSync(new URL("../docs/team-asset-sources.json", import.meta.url), "utf8"));
const sha256 = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

test("published national flags match audited paths and hashes with the upstream notice present", () => {
  assert.equal(productionTeams.entries.length, 34);
  assert.equal(manifest.importedNationalTeams.length, 34);
  const paths = new Set<string>();
  for (const asset of manifest.importedNationalTeams) {
    const entry = teams.resolveNationalTeam(asset.id)!;
    assert.ok(entry, asset.id);
    assert.equal(entry.name, asset.name);
    assert.equal(entry.association.code, asset.associationCode);
    assert.equal(entry.isoAlpha2, asset.isoAlpha2);
    assert.equal(entry.id, `nation-${entry.association.code}`);
    assert.equal(`public${entry.asset.path}`, asset.localPath);
    const bytes = readFileSync(new URL(`../public${entry.asset.path}`, import.meta.url));
    assert.equal(bytes.length, asset.bytes);
    assert.equal(sha256(bytes), asset.sha256);
    assert.deepEqual([asset.format, asset.width, asset.height], ["svg", 640, 480]);
    assert.match(asset.sourceUrl, new RegExp(`/${manifest.flagSource.revision}/flags/4x3/`));
    paths.add(entry.asset.path.split("/").at(-1)!);
  }
  const folder = new URL("../public/assets/flags/production/", import.meta.url);
  const files = readdirSync(folder);
  assert.deepEqual(files.sort(), [...paths, "LICENSE.txt"].sort());
  assert.equal(sha256(readFileSync(new URL("LICENSE.txt", folder))), manifest.flagSource.noticeSha256);
});

test("archived square flags retain the matching legacy IDs, validated local files and paths", () => {
  const square = manifest.importedSquareFlags;
  assert.deepEqual(square.map(({ id }) => id), manifest.importedNationalTeams.map(({ id }) => id));
  for (const variant of square) {
    const resolved = teams.resolveNationalTeam(variant.id)!;
    const selected = resolved.squareAsset!;
    assert.equal(`public${selected.path}`, variant.localPath);
    assert.equal(selected.path.split("/").at(-1), resolved.asset.path.split("/").at(-1));
    const bytes = readFileSync(new URL(`../${variant.localPath}`, import.meta.url));
    assert.equal(sha256(bytes), variant.sha256);
    assert.equal(bytes.length, variant.bytes);
    assert.match(bytes.toString("utf8"), /viewBox="0 0 512 512"/);
    assert.deepEqual([variant.width,variant.height],[512,512]);
    assert.match(variant.sourceUrl, new RegExp(`/${manifest.flagSource.revision}/flags/1x1/`));
  }
  const fixture = teams.resolveNationalTeam("fixture-nation")!;
  assert.equal(getTeamArtwork(fixture), fixture.asset);
  const invalid = { ...teams.resolveNationalTeam("nation-bra")!, squareAsset: { kind: "national-flag", path: "https://example.invalid/br.svg" } };
  assert.equal(teamCatalogSchema.safeParse({ entries: [invalid] }).success, false);
});

test("active natural-proportion flags use verified viewBoxes and exact intrinsic dimensions", () => {
  const native = manifest.importedNativeFlags;
  assert.deepEqual(native.map(({ id }) => id), manifest.importedNationalTeams.map(({ id }) => id));
  const ratios = new Map(native.map((asset) => [asset.id, asset.ratio]));
  for (const [code, ratio] of [["bra","10:7"],["por","3:2"],["esp","3:2"],["bel","15:13"],["arg","8:5"],["eng","5:3"],["sui","1:1"]]) {
    assert.equal(ratios.get(`nation-${code}`), ratio);
  }
  for (const variant of native) {
    const entry = teams.resolveNationalTeam(variant.id)!;
    assert.equal(getTeamArtwork(entry), entry.nativeAsset);
    assert.equal(`public${entry.nativeAsset!.path}`, variant.localPath);
    const bytes = readFileSync(new URL(`../${variant.localPath}`, import.meta.url));
    assert.equal(sha256(bytes),variant.sha256);
    assert.ok(bytes.toString("utf8").includes(`width="${variant.width}" height="${variant.height}"`));
    assert.ok(bytes.toString("utf8").includes(`viewBox="${variant.sourceViewBox}"`));
    const [, , w, h] = variant.sourceViewBox.split(" ").map(Number);
    assert.equal(variant.width * h, variant.height * w);
    assert.deepEqual(variant.artworkBounds,[0,0,variant.width,variant.height]);
    assert.equal(variant.alphaZero,0);
  }
});

test("exports use the same native ratio and team slot after restoring a stable saved team ID", () => {
  const store = createEditorStore(cards,catalog);
  const { actions } = store.getState();
  actions.setPlayerName("Team slot");
  actions.setOverallRating(108);
  actions.setPlayerPosition("CF");
  actions.addImageLayer({ id: "image", assetId: "original" });
  for (const id of ["nation-bra","nation-por","nation-esp","nation-bel"]) {
    actions.selectNation(id);
    const snapshot = store.getState().project;
    const record = { id: ACTIVE_PROJECT, version: RECORD_VERSION, revision: 3, commitId: "before-square", savedAt: 1, snapshot };
    assert.deepEqual(decodeProjectRecord(record, store.parseProject), record);
    const entry = teams.resolveNationalTeam(id)!;
    for (const scale of [1,2,3]) {
      const plan = captureExportPlan(store,scale);
      assert.equal(plan.teamArtwork,getTeamArtwork(entry).path);
      const { width, height } = manifest.importedNativeFlags.find((variant) => variant.id === id)!;
      const fitted = fitTeamMark(plan.template.layout.teamMark, {width,height}, "nation");
      assert.ok(Math.abs(fitted.width / fitted.height - width / height) < 1e-9);
      assert.ok(Math.abs(fitted.width - 88) < 1e-9);
      assert.ok(Math.abs(fitted.y * 2 + fitted.height - 88) < 1e-9);
    }
  }
  actions.selectClub("fixture-club");
  const crest = captureExportPlan(store,2);
  const mark = crest.template.layout.teamMark;
  assert.equal(crest.teamArtwork,teams.resolveClub("fixture-club")?.asset.path);
  assert.equal(getTeamBorder(mark,"club"),undefined);
  assert.deepEqual(fitTeamMark(mark,{width:40,height:80},"club"),{x:22,y:0,width:44,height:88});
  assert.deepEqual(fitTeamMark({...mark,crestAlignment:{align:"right"}},{width:40,height:80},"club"),
    {x:44,y:0,width:44,height:88});
});

test("the inset flag stroke meets the image on all four edges at fractional coordinates", () => {
  for (const bounds of [
    { x: 0, y: 13.2, width: 88, height: 61.6 },
    { x: 0, y: 5.866666666666666, width: 88, height: 76.26666666666667 },
    { x: 8.75, y: 0, width: 72.5, height: 72.5 },
  ]) {
    const {x,y,width,height,strokeWidth} = getFlagBorderRect(bounds,1.5);
    assert.equal(strokeWidth,1.5);
    const inset=strokeWidth/2;
    assert.ok(Math.abs(x-inset-bounds.x)<1e-10);
    assert.ok(Math.abs(y-inset-bounds.y)<1e-10);
    assert.ok(Math.abs(x+width+inset-bounds.x-bounds.width)<1e-10);
    assert.ok(Math.abs(y+height+inset-bounds.y-bounds.height)<1e-10);
    assert.ok(x+inset>bounds.x&&y+inset>bounds.y);
  }
});

test("unverified crests stay outside the catalog and all fixture IDs remain available", () => {
  assert.equal(manifest.importedClubs.length, 0);
  assert.ok(manifest.clubSourcesReviewed.every(({ redistributionStatus }) => redistributionStatus === "unverified"));
  assert.deepEqual(teams.listClubs().map(({ id }) => id).sort(),
    developmentTeams.entries.filter(({ kind }) => kind === "club").map(({ id }) => id).sort());
  for (const entry of teamCatalogSchema.parse(developmentTeams).entries) {
    assert.deepEqual(catalog.entries.find(({ id }) => id === entry.id), entry);
  }
  for (const query of ["Real Madrid", "Barcelona", "Bayern", "Manchester United", "Man United", "PSG"]) {
    assert.deepEqual(teams.searchClubs(query), []);
  }
});

test("national search supports normalized names, aliases, football codes, and separate UK associations", () => {
  for (const [query, id] of [
    [" ARGeNTinA ", "arg"], ["portugal", "por"], ["AFG", "afg"], ["Brasil", "bra"],
    ["COTE D'IVOIRE", "civ"], ["Ivory Coast", "civ"], ["Espana", "esp"], ["South Korea", "kor"],
    ["Cymru", "wal"], ["Republic of Ireland", "irl"],
  ]) assert.equal(teams.searchNationalTeams(query)[0].id, `nation-${id}`);
  for (const [code, file] of [["eng", "gb-eng"], ["nir", "gb-nir"], ["sco", "gb-sct"], ["wal", "gb-wls"]]) {
    const entry = teams.resolveNationalTeam(`nation-${code}`)!;
    assert.equal(entry.isoAlpha2, undefined);
    assert.equal(entry.asset.path, `/assets/flags/production/${file}.svg`);
    assert.equal(teams.searchNationalTeams(code)[0], entry);
  }
  assert.equal(teams.resolveNationalTeam("nation-gbr"), undefined);
  assert.equal(teams.listNationalTeams().length, 37);
});

test("local national asset schema rejects remote or malformed paths and collisions", () => {
  const reference = teams.resolveNationalTeam("nation-bra")!;
  for (const path of ["https://example.invalid/br.svg", "/assets/../br.svg", "/assets/%2e%2e/br.svg", "/assets/br.html"]) {
    assert.equal(teamCatalogSchema.safeParse({ entries: [{ ...reference, asset: { ...reference.asset, path } }] }).success, false);
  }
  const collision = { ...teams.resolveClub("fixture-club"), id: reference.id };
  assert.equal(teamCatalogSchema.safeParse({ entries: [reference, collision] }).success, false);
  assert.equal(teamCatalogSchema.safeParse({ entries: [{ ...reference, isoAlpha2: "BRA" }] }).success, false);
});

test("a real flag replaces a crest exclusively, participates in history, and restores by stable ID", () => {
  const store = createEditorStore(cards, catalog);
  const { actions } = store.getState();
  actions.selectClub("fixture-club");
  assert.equal(actions.selectNation("nation-arg").status, "applied");
  const selected = store.getState();
  assert.deepEqual(selected.project.team, { kind: "nation", nationId: "nation-arg" });
  assert.equal(actions.selectNation("nation-arg").status, "noop");
  assert.equal(actions.selectNation("nation-missing").status, "missing-reference");
  teams.searchNationalTeams("Portugal");
  assert.equal(store.getState(), selected);

  actions.undo();
  assert.deepEqual(store.getState().project.team, { kind: "club", clubId: "fixture-club" });
  actions.redo();
  assert.deepEqual(store.getState().project.team, selected.project.team);
  actions.clearTeamSelection();
  assert.equal(store.getState().project.team, null);
  actions.undo();
  assert.deepEqual(store.getState().project.team, selected.project.team);

  const record = { id: ACTIVE_PROJECT, version: RECORD_VERSION, revision: 3, commitId: "persisted", savedAt: 1, snapshot: selected.project };
  const replacement = teamCatalogSchema.parse({
    entries: catalog.entries.map((entry) => entry.id === "nation-arg"
      ? { ...entry, name: "Argentina replacement", asset: { ...entry.asset, path: "/assets/flags/production/replacement.svg" } }
      : entry),
  });
  assert.deepEqual(decodeProjectRecord(record, createEditorStore(cards, replacement).parseProject), record);

  const old = createEditorStore(templateCatalogSchema.parse(developmentCatalog), developmentTeams);
  old.getState().actions.selectNation("fixture-nation");
  const original = { ...record, snapshot: old.getState().project };
  assert.deepEqual(decodeProjectRecord(original, store.parseProject), original);
});

test("team asset loading shares active work, releases inactive artwork and retries failed decodes", async (context) => {
  const created: MockImage[] = [];
  class MockImage {
    src = "";
    naturalWidth = 0;
    naturalHeight = 0;
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;

    constructor() { created.push(this); }
    removeAttribute() { this.src = ""; }
    finish() {
      this.naturalWidth = 640;
      this.naturalHeight = 480;
      this.onload?.();
    }
  }
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "Image");
  Object.defineProperty(globalThis, "Image", { configurable: true, value: MockImage });
  context.after(() => {
    if (descriptor) Object.defineProperty(globalThis, "Image", descriptor);
    else Reflect.deleteProperty(globalThis, "Image");
  });

  const path = "/assets/flags/test/retry.svg";
  const seen: unknown[] = [];
  const detach = observeCardArtwork(path, (image) => seen.push(image), "observed");
  const first = loadCardArtwork(path, "observed");
  assert.equal(loadCardArtwork(path, "observed"), first);
  created[0].onerror?.();
  await assert.rejects(first, /Could not load artwork/);

  const retry = loadCardArtwork(path, "observed");
  created[1].finish();
  assert.equal(await retry, created[1]);
  assert.deepEqual(seen, [created[1]]);
  detach();

  const afterRelease = loadCardArtwork(path, "observed");
  assert.notEqual(afterRelease, retry);
  created[2].finish();
  await afterRelease;
  assert.deepEqual(seen, [created[1]]);
  const exportOnly = loadCardArtwork(path, "observed");
  assert.notEqual(exportOnly, afterRelease);
  created[3].finish();
  await exportOnly;
});
