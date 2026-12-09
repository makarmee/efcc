import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fitTeamMark, getPreviewLayers } from "../src/components/preview/preview-model.mts";
import { templateCatalogSchema } from "../src/domain/cards/catalog.mts";
import { validateCompletedCard, validateEditorDraft } from "../src/domain/cards/editor-state.mts";
import { developmentCatalog } from "../src/domain/cards/fixtures/development-catalog.mts";
import { developmentTeams } from "../src/domain/cards/fixtures/development-teams.mts";
import { resolveDefaultFrame } from "../src/domain/cards/registry.mts";
import { teamCatalogSchema } from "../src/domain/cards/team-catalog.mts";
import { createTeamRegistry } from "../src/domain/cards/team-registry.mts";
import { createEditorStore, createEditorStoreFromProject } from "../src/stores/editor-store.mts";

const catalog = templateCatalogSchema.parse(developmentCatalog);
const teamCatalog = teamCatalogSchema.parse(developmentTeams);
const teams = createTeamRegistry(teamCatalog);
const club = teams.resolveClub("fixture-club")!;
const nation = teams.resolveNationalTeam("fixture-nation")!;

test("the team catalog round-trips with association codes, aliases, league and provenance", () => {
  assert.deepEqual(teamCatalogSchema.parse(JSON.parse(JSON.stringify(teamCatalog))), teamCatalog);
  assert.equal(club.league, "Coastal League");
  assert.equal(nation.association.code, "costa-bruma");
  const source = { url: "https://example.test/asset", attribution: "Example source", license: "Fixture terms" };
  assert.deepEqual(teamCatalogSchema.parse({ entries: [{ ...club, source }] }).entries[0].source, source);
});

test("team catalog validation rejects invalid fields, unsafe references and duplicate identifiers", () => {
  for (const entry of [
    { ...club, id: "has spaces" },
    { ...club, kind: "legacy" },
    { ...club, name: " " },
    { ...club, association: undefined },
    { ...club, association: { code: "", name: "Association" } },
    { ...club, aliases: ["nórd", "Nord"] },
    { ...club, aliases: [" "] },
    { ...club, asset: nation.asset },
    { ...club, asset: { kind: "club-logo", path: "https://example.test/badge.svg" } },
    { ...club, asset: { kind: "club-logo", path: "/assets/../badge.svg" } },
    { ...club, asset: { kind: "club-logo", path: "/assets/badge.html" } },
    { ...club, source: { url: "file:///tmp/crest.svg" } },
    { ...club, source: { url: "https://example.test", license: " " } },
  ]) {
    assert.equal(teamCatalogSchema.safeParse({ entries: [entry] }).success, false, JSON.stringify(entry));
  }
  for (const duplicate of [club, { ...nation, id: club.id }]) {
    const result = teamCatalogSchema.safeParse({ entries: [club, duplicate] });
    assert.equal(result.success, false);
    assert.deepEqual(result.error.issues[0].path, ["entries", 1, "id"]);
  }
  assert.equal(teams.searchClubs("Harbor United").length, 2);
});

test("team registry resolves separate club and nation IDs and their local artwork", () => {
  assert.equal(teams.listClubs().length, 7);
  assert.equal(teams.listNationalTeams().length, 3);
  assert.equal(teams.resolveClub(nation.id), undefined);
  assert.equal(teams.resolveNationalTeam(club.id), undefined);
  assert.equal(teams.resolveSelection(null), undefined);
  assert.equal(teams.resolveSelection({ kind: "club", clubId: club.id }), club);
  assert.equal(teams.resolveSelection({ kind: "nation", nationId: nation.id }), nation);
  assert.equal(teams.resolveAsset({ kind: "nation", nationId: nation.id }), nation.asset);
  assert.equal(teams.hasSelection({ kind: "club", clubId: "missing" }), false);
});

test("search normalizes accents, case and whitespace and matches names, aliases and associations", () => {
  assert.deepEqual(teams.searchClubs("   ATLeTiCO  DE   BRUMA "), [club]);
  assert.deepEqual(teams.searchClubs("Faros"), [club]);
  assert.deepEqual(teams.searchClubs("los faros"), [club]);
  assert.deepEqual(teams.searchClubs("costa-bruma").map(({ id }) => id), [club.id, "fixture-bruma-athletic"]);
  assert.deepEqual(teams.searchNationalTeams("   qUAY FA   ").map(({ id }) => id), ["fixture-north-quay"]);
  assert.deepEqual(teams.searchNationalTeams("bruma"), [nation]);
  assert.deepEqual(teams.searchClubs("an unmatched club"), []);
  assert.equal(teams.searchClubs("  "), teams.listClubs());
});

test("search ranks exact, prefix and partial matches and orders ties deterministically", () => {
  const ids = (entries: ReturnType<typeof teams.searchClubs>) => entries.map(({ id }) => id);
  assert.deepEqual(ids(teams.searchClubs("Bruma")), [club.id, "fixture-bruma-athletic"]);
  assert.deepEqual(ids(teams.searchClubs("Harbor United")), ["fixture-harbor-alder", "fixture-harbor-quay"]);
  const reversed = createTeamRegistry(teamCatalogSchema.parse({ entries: [...teamCatalog.entries].reverse() }));
  assert.deepEqual(ids(reversed.searchClubs("Harbor United")), ids(teams.searchClubs("Harbor United")));
  const custom = createTeamRegistry(teamCatalogSchema.parse({ entries: [
    { ...club, id: "partial", name: "Alder Harbor", aliases: [] },
    { ...club, id: "prefix", name: "Harbor Athletic", aliases: [] },
    { ...club, id: "exact", name: "Zeta Club", aliases: ["Harbor"] },
  ] }));
  assert.deepEqual(ids(custom.searchClubs("harbor")), ["exact", "prefix", "partial"]);
});

test("team actions publish one exclusive selection and preserve the other project fields", () => {
  const store = createEditorStore(catalog, teamCatalog);
  const { actions } = store.getState();
  actions.setPlayerName("Player");
  actions.setFontSize("name", 45);
  const before = store.getState().project;
  let updates = 0;
  const stop = store.subscribe(() => updates++);

  assert.equal(actions.selectClub(club.id).status, "applied");
  assert.equal(actions.selectClub(club.id).status, "noop");
  assert.equal(actions.selectNation(nation.id).status, "applied");
  assert.deepEqual(store.getState().project.team, { kind: "nation", nationId: nation.id });
  assert.equal(store.selectors.teamEntry(store.getState())?.name, nation.name);
  assert.equal(actions.clearTeamSelection().status, "applied");
  stop();

  const { project } = store.getState();
  assert.equal(updates, 3);
  assert.equal(project.team, null);
  assert.equal(project.selection, before.selection);
  assert.equal(project.player, before.player);
  assert.equal(project.typography, before.typography);
  assert.equal(project.images, before.images);
});

test("unknown, malformed and wrong-kind team references fail before changing a project", () => {
  const store = createEditorStore(catalog, teamCatalog);
  const { actions } = store.getState();
  actions.selectClub(club.id);
  const state = store.getState();
  assert.equal(actions.selectClub("unknown").status, "missing-reference");
  assert.equal(actions.selectNation(club.id).status, "missing-reference");
  assert.equal(actions.selectNation("https://example.test").status, "invalid-input");
  assert.equal(store.getState(), state);
  const replacement = { ...state.project, team: { kind: "nation", nationId: "unknown" } };
  assert.equal(actions.replaceProject(replacement).status, "invalid-input");
  assert.equal(createEditorStoreFromProject(catalog, replacement, teamCatalog).status, "invalid-input");
  assert.equal(createEditorStoreFromProject(catalog, state.project, teamCatalog).status, "created");
  assert.equal(createEditorStore(catalog).getState().actions.selectClub(club.id).status, "missing-reference");
});

test("a completed card needs a catalog reference while file availability is a preview concern", () => {
  const missingFileClub = { ...club, asset: { ...club.asset, path: "/assets/clubs/fixtures/absent.svg" } };
  const catalogWithMissingFile = teamCatalogSchema.parse({ entries: [missingFileClub] });
  const store = createEditorStore(catalog, catalogWithMissingFile);
  const { actions } = store.getState();
  actions.setPlayerName("Player");
  actions.setOverallRating(108);
  actions.setPlayerPosition("CF");
  actions.addImageLayer({ id: "image", assetId: "asset-image" });
  assert.equal(store.selectors.draftValidation(store.getState()).success, true);
  assert.equal(store.selectors.canExport(store.getState()), false);
  assert.equal(actions.selectClub(club.id).status, "applied");
  assert.equal(store.selectors.canExport(store.getState()), true);
  const { project } = store.getState();
  const unknown = { ...project, team: { kind: "club", clubId: "unknown" } };
  assert.equal(validateEditorDraft(unknown, catalog, store.teams).success, false);
  assert.equal(validateCompletedCard(unknown, catalog, store.teams).success, false);
  assert.equal(validateCompletedCard(project, catalog).success, false);
});

test("team selection survives card and frame transitions and Reset All clears it", () => {
  const store = createEditorStore(catalog, teamCatalog);
  const { actions } = store.getState();
  actions.selectNation(nation.id);
  const selection = store.getState().project.team;
  for (const cardType of ["big-time", "show-time", "highlight", "epic"] as const) {
    assert.equal(actions.requestSelection({ kind: "card-type", cardType }).status, "applied");
    assert.equal(store.getState().project.team, selection);
    const template = store.selectors.template(store.getState())!;
    const frame = resolveDefaultFrame(catalog, template.id)!;
    const layers = getPreviewLayers(template, frame, store.getState().project.player, {});
    const layer = layers.find((item) => item.kind === "team");
    assert.equal(layer?.layout, template.layout.teamMark);
    assert.ok(layers.findIndex((item) => item.id === "team") > layers.findIndex((item) => item.id === "frame"));
  }
  assert.equal(actions.requestSelection({ kind: "frame", frameId: "fixture-frame-accent" }).status, "applied");
  assert.equal(store.getState().project.team, selection);
  assert.equal(actions.resetProject().status, "applied");
  assert.equal(store.getState().project.team, null);
});

test("team artwork fits inside the template box with the configured alignment and original proportions", () => {
  const slot = { x: 105, y: 14, width: 60, height: 40 };
  assert.deepEqual(fitTeamMark(slot, { width: 100, height: 50 }), { x: 0, y: 5, width: 60, height: 30 });
  assert.deepEqual(fitTeamMark({ ...slot, align: "right", rotation: 20 }, { width: 25, height: 50 }), { x: 40, y: 0, width: 20, height: 40 });
  assert.deepEqual(fitTeamMark({ ...slot, verticalAlign: "bottom" }, { width: 100, height: 50 }), { x: 0, y: 10, width: 60, height: 30 });
});

test("original team SVG fixtures use only local static geometry", () => {
  for (const { asset } of teamCatalog.entries) {
    const [root, ...body] = readFileSync(new URL(`../public${asset.path}`, import.meta.url), "utf8").trim().split(/\r?\n/);
    assert.match(root, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="[1-9][0-9]*" height="[1-9][0-9]*" viewBox="0 0 [1-9][0-9]* [1-9][0-9]*">$/);
    assert.equal(body.pop(), "</svg>");
    assert.ok(body.length > 0);
    for (const line of body) {
      assert.match(line.trim(), /^<(?:path|rect|circle)(?: (?:d="[MmZzLlHhVvCcSsQqTtAa0-9., +\-]+"|(?:fill|stroke)="#[a-f0-9]{6}"|(?:width|height|cx|cy|r|stroke-width)="[0-9]+(?:\.[0-9]+)?"))+\/>$/i);
    }
  }
});
