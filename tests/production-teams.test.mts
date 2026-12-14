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
import { getTeamArtwork, getTeamFlagGeometry, teamCatalogSchema } from "../src/domain/cards/team-catalog.mts";
import { createTeamRegistry } from "../src/domain/cards/team-registry.mts";
import { ACTIVE_PROJECT, decodeProjectRecord, RECORD_VERSION } from "../src/domain/persistence/records.mts";
import { createEditorStore } from "../src/stores/editor-store.mts";
import { captureExportPlan } from "../src/domain/export/export-model.mts";
import { fitTeamMark, getFlagBorderRect, getFlagOutlinePoints, getTeamBorder } from "../src/components/preview/preview-model.mts";

const catalog = teamCatalogSchema.parse(mainTeamCatalog);
const teams = createTeamRegistry(catalog);
const cards = templateCatalogSchema.parse(mainCardCatalog);
const manifest = JSON.parse(readFileSync(new URL("../docs/team-asset-sources.json", import.meta.url), "utf8"));
const sha256 = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

test("published national flags match audited paths and hashes with the upstream notice present", () => {
  assert.equal(productionTeams.entries.length, 220);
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
  assert.equal(teams.listNationalTeams().length, 223);
});

test("the world catalog covers the 193 UN members, both observer states, and all 211 FIFA associations", () => {
  const expectedStates = `
    AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ
    CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET
    FI FJ FM FR GA GB GD GE GH GM GN GQ GR GT GW GY HN HR HT HU ID IE IL IN IQ IR IS IT
    JM JO JP KE KG KH KI KM KN KP KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME
    MG MH MK ML MM MN MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE PG PH
    PK PL PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY
    SZ TD TG TH TJ TL TM TN TO TR TT TV TZ UA UG US UY UZ VA VC VE VN VU WS YE ZA ZM ZW
  `.trim().split(/\s+/);
  const { entries, coverageCounts } = manifest.globalFlagCoverage;
  const stateCodes = entries.filter(({ coverage }) => coverage === "un-member" || coverage === "un-observer")
    .map(({ isoAlpha2 }) => isoAlpha2).sort();
  assert.deepEqual(stateCodes, expectedStates);
  assert.deepEqual(coverageCounts, {
    "un-member": 193, "un-observer": 2, "uk-football-association": 4, "territory-football-association": 18, "separate-football-association": 3,
  });
  assert.equal(new Set(entries.map(({ id }) => id)).size, 220);
  assert.equal(new Set(entries.filter(({ footballCode }) => footballCode).map(({ footballCode }) => footballCode)).size, 211);
  for (const entry of entries) {
    const resolved = teams.resolveNationalTeam(entry.id);
    assert.ok(resolved, entry.id);
    assert.equal(resolved.name, entry.name);
    assert.equal(resolved.isoAlpha2, entry.isoAlpha2);
    assert.equal(resolved.isoAlpha3, entry.isoAlpha3);
    assert.equal(`public${getTeamArtwork(resolved).path}`, entry.activePath);
  }
  for (const [query, id] of [
    [" uk ", "gbr"], ["GB", "gbr"], ["DÉU", "ger"], ["DE", "ger"], ["CHE", "sui"], ["IR", "irn"], ["NÉPÁL", "npl"],
    ["State of Palestine", "pse"], ["Holy See", "vat"], ["Curaçao", "cuw"], ["Chinese Taipei", "twn"], ["French Polynesia", "pyf"],
    ["ARU", "abw"], ["XK", "kos"], ["Czech Republic", "cze"], ["Turkey", "tur"],
  ]) assert.equal(teams.searchNationalTeams(query)[0]?.id, `nation-${id}`);
});

test("the 186 additional SVGs match the audited assets and keep representative native ratios", () => {
  const added = manifest.globalFlagCoverage.addedAssets;
  assert.equal(added.length, 186);
  assert.deepEqual(readdirSync(new URL("../public/assets/flags/production-world/", import.meta.url)).filter(file => file.endsWith(".svg")).sort(),
    added.map(({ localPath }) => localPath.split("/").at(-1)).sort());
  for (const variant of added) {
    const team = teams.resolveNationalTeam(variant.id)!;
    const file = readFileSync(new URL(`../${variant.localPath}`, import.meta.url));
    assert.equal(file.length, variant.bytes, variant.id);
    assert.equal(sha256(file), variant.sha256, variant.id);
    assert.match(variant.sourceSha256, /^[a-f0-9]{64}$/);
    assert.equal(`public${getTeamArtwork(team).path}`, variant.localPath);
    assert.ok(file.toString("utf8").includes(`viewBox="${variant.viewBox}"`));
    const [, , width, height] = variant.viewBox.split(" ").map(Number);
    assert.equal(team.flagGeometry?.width, width);
    assert.equal(team.flagGeometry?.height, height);
  }
  const ratios = new Map([...manifest.importedNativeFlags, ...added].map(({ id, ratio }) => [id, ratio]));
  for (const [code, ratio] of [
    ["afg","3:2"], ["irn","7:4"], ["bra","10:7"], ["arg","8:5"], ["jpn","3:2"], ["sui","1:1"],
    ["npl","23857:29082"], ["qat","28:11"], ["usa","19:10"], ["gbr","2:1"], ["eng","5:3"], ["sco","5:3"],
    ["wal","5:3"], ["nir","2:1"], ["pse","2:1"], ["vat","1:1"],
  ]) assert.equal(ratios.get(`nation-${code}`), ratio, code);
});

test("Nepal's fitted pennants keep their concave outline after project restoration and at every export scale", () => {
  const store = createEditorStore(cards, catalog);
  const { actions } = store.getState();
  actions.setPlayerName("Nepal");
  actions.setOverallRating(108);
  actions.setPlayerPosition("CF");
  actions.addImageLayer({ id: "portrait", assetId: "original", transform: {
    x: 225, y: 305, scale: 0.85, rotation: 7, flipped: false, crop: { x: 0, y: 0, width: 1, height: 1 },
  } });
  actions.selectNation("nation-npl");
  const snapshot = store.getState().project;
  const record = { id: ACTIVE_PROJECT, version: RECORD_VERSION, revision: 1, commitId: "nepal", savedAt: 1, snapshot };
  assert.deepEqual(decodeProjectRecord(record, store.parseProject), record);
  const geometry = getTeamFlagGeometry(teams.resolveNationalTeam("nation-npl"));
  assert.ok(geometry?.outline);
  for (const scale of [1, 2, 3]) {
    const plan = captureExportPlan(store, scale);
    assert.deepEqual(plan.flagGeometry, geometry);
    assert.deepEqual(plan.project.images, snapshot.images);
    const mark = plan.template.layout.teamMark;
    assert.equal(getTeamBorder(mark, "nation")?.width, 1.5);
    const fit = fitTeamMark(mark, geometry, "nation");
    assert.equal(fit.height, 88);
    assert.ok(fit.width < fit.height);
    assert.equal(fit.x + fit.width / 2, 44);
    const points = getFlagOutlinePoints(fit, geometry.outline);
    assert.deepEqual(points.slice(0, 2), [fit.x, fit.y]);
    assert.equal(points[3], points[5]);
    assert.ok(points[4] < points[2], "The white inset stroke must follow the notch between pennants.");
  }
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
