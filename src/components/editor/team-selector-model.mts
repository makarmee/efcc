import { normalizeTeamQuery, type TeamEntry } from "../../domain/cards/team-catalog.mts";
import type { TeamRegistry } from "../../domain/cards/team-registry.mts";

const resultLimit = 5;
const milanId = "club-italy-milan-53146dee61b8e950";
const preferredTeamIds = {
  club: [
    "club-spain-real-madrid-e7c1d729b4466811",
    "club-spain-barcelona-05593ee70720e97e",
    "club-england-manchester-united-005c556f5475c898",
    "club-germany-bayern-munich-c6941a54556c9710",
    milanId,
  ],
  nation: ["nation-arg", "nation-bra", "nation-fra", "nation-por", "nation-ger"],
};

export function getTeamSelectorResults(registry: TeamRegistry, kind: TeamEntry["kind"], query: string) {
  const matches = kind === "club" ? registry.searchClubs(query) : registry.searchNationalTeams(query);
  if (normalizeTeamQuery(query)) {
    return { visible: matches.slice(0, resultLimit), total: matches.length };
  }

  const resolve = kind === "club" ? registry.resolveClub : registry.resolveNationalTeam;
  const preferred = preferredTeamIds[kind].map((id) => resolve(id)).filter((entry) => entry !== undefined);
  const preferredIds = new Set(preferred.map(({ id }) => id));
  const fallback = matches.slice(0, resultLimit).filter(({ id }) => !preferredIds.has(id));

  return { visible: [...preferred, ...fallback].slice(0, resultLimit), total: matches.length };
}

export function getTeamSelectorName(entry: TeamEntry) {
  return entry.id === milanId ? "AC Milan" : entry.name;
}
