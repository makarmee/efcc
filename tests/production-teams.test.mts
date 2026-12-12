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
import { teamCatalogSchema } from "../src/domain/cards/team-catalog.mts";
import { createTeamRegistry } from "../src/domain/cards/team-registry.mts";
import { ACTIVE_PROJECT, decodeProjectRecord, RECORD_VERSION } from "../src/domain/persistence/records.mts";
import { createEditorStore } from "../src/stores/editor-store.mts";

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
