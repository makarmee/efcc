import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { fitTeamMark, getTeamBorder } from "../src/components/preview/preview-model.mts";
import { getLocalClubFile, localClubDataSchema, withLocalClubs } from "../src/domain/cards/local-club-catalog.mts";
import { mainTeamCatalog } from "../src/domain/cards/production-teams.mts";
import { mainCardCatalog, suppliedArtworkCatalog } from "../src/domain/cards/supplied-artwork-catalog.mts";
import { teamCatalogSchema } from "../src/domain/cards/team-catalog.mts";
import { createTeamRegistry } from "../src/domain/cards/team-registry.mts";
import { captureExportPlan } from "../src/domain/export/export-model.mts";
import { createEditorStore } from "../src/stores/editor-store.mts";

const saoPaulo = "club-brazil-sao-paulo-0123456789abcdef";
const other = "club-portugal-sao-paulo-0123456789abcdef";
const local = localClubDataSchema.parse({
  countries: { brazil: "Brazil", portugal: "Portugal", italy: "Italy" },
  clubs: [
    [saoPaulo, "São Paulo", "brazil"],
    [other, "São Paulo", "portugal"],
    ["club-italy-milan-0123456789abcdef", "Milan", "italy", ["AC Milan"]],
  ],
});
const catalog = withLocalClubs(mainTeamCatalog, local);

test("the bundled catalog preserves all 4,245 club IDs and crests from the pinned import", () => {
  const pack = new URL("../assets/club-crests/", import.meta.url);
  const catalog = localClubDataSchema.parse(JSON.parse(readFileSync(new URL("catalog.json", pack), "utf8")));
  const report = JSON.parse(readFileSync(new URL("import-report.json", pack), "utf8")) as {
    commit: string;
    imported: { id: string; file: string; bytes: number; sha256: string }[];
  };
  assert.equal(report.commit, "5ab11fed47427b3003f4b276554491fe683387b1");
  assert.equal(catalog.clubs.length, 4245);
  assert.deepEqual(catalog.clubs.map(([id]) => id).sort(), report.imported.map(({ id }) => id).sort());
  assert.deepEqual(readdirSync(new URL("assets/", pack)).sort(), catalog.clubs.map(([id]) => `${id}.svg`).sort());
  for (const { id, file, bytes, sha256 } of report.imported) {
    assert.equal(file, `assets/${id}.svg`);
    const crest = readFileSync(new URL(file, pack));
    assert.equal(crest.length, bytes, file);
    assert.equal(createHash("sha256").update(crest).digest("hex"), sha256, file);
  }
});

test("the compact import extends the existing catalog with local URLs, stable IDs and verified aliases", () => {
  assert.deepEqual(teamCatalogSchema.parse(catalog), catalog);
  const registry = createTeamRegistry(catalog);
  assert.ok(registry.resolveNationalTeam("nation-bra"));
  assert.ok(registry.resolveClub("fixture-club"));
  assert.deepEqual(registry.searchClubs(" SÃO pAuLo ").map(({ id }) => id), [saoPaulo, other]);
  assert.equal(registry.searchClubs("brazil")[0]?.id, saoPaulo);
  assert.equal(registry.searchClubs("AC MILAN")[0]?.name, "Milan");
  assert.equal(registry.resolveClub(saoPaulo)?.asset.path, `/assets/clubs/local/${saoPaulo}.svg`);
  assert.equal(getLocalClubFile(`${saoPaulo}.svg`), `${saoPaulo}.svg`);
  for (const unsafe of ["../crest.svg", "a/b.svg", "club-fixture.svg", `${saoPaulo}.svg.html`]) {
    assert.equal(getLocalClubFile(unsafe), undefined);
  }
  assert.equal(localClubDataSchema.safeParse({ ...local, clubs: [...local.clubs, local.clubs[0]] }).success, false);
  assert.equal(localClubDataSchema.safeParse({ ...local, clubs: [[saoPaulo, "São Paulo", "missing"]] }).success, false);
});

test("saved local clubs keep exclusive selection, history and the existing crest fit and export plan", () => {
  const store = createEditorStore(mainCardCatalog, catalog);
  const disconnect = store.attachHistoryAssets({
    maxEncodedBytes: 1024,
    sizeOf: () => 10,
    checkRestore: () => undefined,
  });
  const { actions } = store.getState();
  actions.setPlayerName("Crest sample");
  actions.setOverallRating(106);
  actions.setPlayerPosition("CF");
  actions.addImageLayer({ id: "image", assetId: "original" });
  assert.equal(actions.selectClub(saoPaulo).status, "applied");
  const snapshot = store.getState().project;
  assert.deepEqual(store.parseProject(snapshot), snapshot);
  for (const scale of [1, 2, 3]) {
    assert.equal(captureExportPlan(store, scale).teamArtwork, `/assets/clubs/local/${saoPaulo}.svg`);
  }
  assert.equal(actions.selectNation("nation-por").status, "applied");
  assert.deepEqual(store.getState().project.team, { kind: "nation", nationId: "nation-por" });
  actions.undo();
  assert.deepEqual(store.getState().project, snapshot);
  actions.redo();
  assert.deepEqual(store.getState().project.team, { kind: "nation", nationId: "nation-por" });
  disconnect();
  for (const { layout } of suppliedArtworkCatalog.templates) {
    const slot = layout.teamMark.crestSlot!;
    const dimensions = { width: 45, height: 90 };
    const fit = fitTeamMark({ ...layout.teamMark, ...slot }, dimensions, "club");
    assert.equal(fit.width, fit.height / 2);
    assert.equal(fit.x + fit.width / 2, slot.width / 2);
    assert.equal(fit.y + fit.height / 2, slot.height / 2);
    assert.equal(getTeamBorder(layout.teamMark, "club"), undefined);
  }
});
