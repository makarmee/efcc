import assert from "node:assert/strict";
import { test } from "node:test";
import { getTeamSelectorName, getTeamSelectorResults } from "../src/components/editor/team-selector-model.mts";
import { withLocalClubs, type LocalClubData } from "../src/domain/cards/local-club-catalog.mts";
import { mainTeamCatalog } from "../src/domain/cards/production-teams.mts";
import { createTeamRegistry } from "../src/domain/cards/team-registry.mts";

const standard = createTeamRegistry(mainTeamCatalog);
const preferredClubs: LocalClubData["clubs"] = [
  ["club-spain-real-madrid-e7c1d729b4466811", "Real Madrid", "spain"],
  ["club-spain-barcelona-05593ee70720e97e", "Barcelona", "spain"],
  ["club-england-manchester-united-005c556f5475c898", "Manchester United", "england"],
  ["club-germany-bayern-munich-c6941a54556c9710", "Bayern Munich", "germany", ["FC Bayern München"]],
  ["club-italy-milan-53146dee61b8e950", "Milan", "italy", ["AC Milan"]],
];
const countries = { spain: "Spain", england: "England", germany: "Germany", italy: "Italy" };
const local = createTeamRegistry(withLocalClubs(mainTeamCatalog, { countries, clubs: [...preferredClubs].reverse() }));

test("empty searches suggest the preferred nations and available clubs in order", () => {
  const nations = getTeamSelectorResults(standard, "nation", "");
  assert.deepEqual(nations.visible.map(({ id }) => id), ["nation-arg", "nation-bra", "nation-fra", "nation-por", "nation-ger"]);
  assert.equal(nations.total, standard.listNationalTeams().length);

  const clubs = getTeamSelectorResults(local, "club", "  ");
  assert.deepEqual(clubs.visible.map(({ id }) => id), preferredClubs.map(([id]) => id));
  assert.deepEqual(clubs.visible.map(getTeamSelectorName), ["Real Madrid", "Barcelona", "Manchester United", "Bayern Munich", "AC Milan"]);
  assert.equal(clubs.visible.at(-1)?.name, "Milan");
  for (const entry of clubs.visible) assert.equal(entry, local.resolveClub(entry.id));
});

test("fallbacks come from the active registry and fill only the remaining suggestions", () => {
  const publicClubs = standard.listClubs().slice(0, 5);
  assert.deepEqual(getTeamSelectorResults(standard, "club", "").visible, publicClubs);
  assert.ok(publicClubs.every(({ asset }) => asset.path.startsWith("/assets/clubs/fixtures/")));

  const club = preferredClubs[1];
  const partial = createTeamRegistry(withLocalClubs(mainTeamCatalog, { countries, clubs: [club] }));
  assert.deepEqual(getTeamSelectorResults(partial, "club", "").visible,
    [partial.resolveClub(club[0]), ...publicClubs.slice(0, 4)]);

  const sparse = createTeamRegistry({ entries: publicClubs.slice(0, 2) });
  assert.deepEqual(getTeamSelectorResults(sparse, "club", ""), { visible: publicClubs.slice(0, 2), total: 2 });
});

test("search caps results without changing rank, aliases, or coverage", () => {
  for (const kind of ["club", "nation"] as const) {
    const matches = kind === "club" ? local.searchClubs("a") : local.searchNationalTeams("a");
    assert.ok(matches.length > 5);
    assert.deepEqual(getTeamSelectorResults(local, kind, "a"), { visible: matches.slice(0, 5), total: matches.length });
  }
  assert.deepEqual(getTeamSelectorResults(local, "club", "FC BAYERN MUNCHEN").visible.map(({ id }) => id), [preferredClubs[3][0]]);
  assert.deepEqual(getTeamSelectorResults(standard, "club", "Quayside Harbor").visible.map(({ id }) => id), ["fixture-harbor-quay"]);
  assert.deepEqual(getTeamSelectorResults(standard, "nation", "QAT").visible.map(({ id }) => id), ["nation-qat"]);
  assert.deepEqual(getTeamSelectorResults(standard, "nation", "zzzzzz"), { visible: [], total: 0 });
});
