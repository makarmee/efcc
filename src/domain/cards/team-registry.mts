import type { TeamSelection } from "./player.mts";
import { normalizeTeamQuery, type ClubEntry, type TeamCatalog, type TeamEntry } from "./team-catalog.mts";

function compare(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

function indexEntries<Entry extends TeamEntry>(entries: Entry[]) {
  const indexed = entries.map((entry) => ({
    entry,
    name: normalizeTeamQuery(entry.name),
    association: normalizeTeamQuery(entry.association.name),
    fields: [
      entry.name, entry.association.name, entry.association.code, ...(entry.aliases ?? []),
      ...(entry.kind === "nation" ? [entry.isoAlpha2, entry.isoAlpha3] : []),
    ].filter((field): field is string => Boolean(field)).map(normalizeTeamQuery),
  })).sort((left, right) => compare(left.name, right.name)
    || compare(left.association, right.association) || compare(left.entry.id, right.entry.id));
  const list = indexed.map(({ entry }) => entry);
  const byId = new Map(list.map((entry) => [entry.id, entry]));

  return {
    list: () => list as readonly Entry[],
    resolve: (id: string) => byId.get(id),
    search(query: string): readonly Entry[] {
      const key = normalizeTeamQuery(query);
      if (!key) return list;

      const exact: Entry[] = [];
      const prefixes: Entry[] = [];
      const partial: Entry[] = [];
      for (const { entry, fields } of indexed) {
        if (fields.includes(key)) exact.push(entry);
        else if (fields.some((field) => field.startsWith(key))) prefixes.push(entry);
        else if (fields.some((field) => field.includes(key))) partial.push(entry);
      }
      return [...exact, ...prefixes, ...partial];
    },
  };
}

export function createTeamRegistry(catalog: TeamCatalog) {
  const baseClubs = catalog.entries.filter((entry) => entry.kind === "club");
  let clubs = indexEntries(baseClubs);
  const nations = indexEntries(catalog.entries.filter((entry) => entry.kind === "nation"));

  function resolveSelection(selection: TeamSelection | null) {
    if (!selection) return undefined;
    return selection.kind === "club" ? clubs.resolve(selection.clubId) : nations.resolve(selection.nationId);
  }

  return {
    label: catalog.label,
    setLocalClubs(entries: readonly ClubEntry[]) {
      clubs = indexEntries([...baseClubs, ...entries]);
    },
    listClubs: () => clubs.list(),
    listNationalTeams: nations.list,
    resolveClub: (id: string) => clubs.resolve(id),
    resolveNationalTeam: nations.resolve,
    resolveSelection,
    hasSelection: (selection: TeamSelection) => resolveSelection(selection) !== undefined,
    resolveAsset: (selection: TeamSelection | null) => resolveSelection(selection)?.asset,
    searchClubs: (query: string) => clubs.search(query),
    searchNationalTeams: nations.search,
  };
}

export type TeamRegistry = ReturnType<typeof createTeamRegistry>;
export const emptyTeamRegistry = createTeamRegistry({ entries: [] });
