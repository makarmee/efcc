import { developmentTeams } from "./fixtures/development-teams.mts";
import type { NationalTeamEntry, TeamCatalog } from "./team-catalog.mts";

// Association codes are independent of flag-icons filenames and ISO country codes.
const nationalFlags = [
  { code: "afg", flag: "af", name: "Afghanistan", flagVariant: "Afghan tricolour" },
  { code: "arg", flag: "ar", name: "Argentina" },
  { code: "aus", flag: "au", name: "Australia" },
  { code: "bel", flag: "be", name: "Belgium", aliases: ["Belgique", "België"] },
  { code: "bra", flag: "br", name: "Brazil", aliases: ["Brasil"] },
  { code: "can", flag: "ca", name: "Canada" },
  { code: "sui", flag: "ch", name: "Switzerland", aliases: ["Schweiz", "Suisse", "Svizzera"] },
  { code: "civ", flag: "ci", name: "Côte d'Ivoire", aliases: ["Ivory Coast", "Côte d’Ivoire"] },
  { code: "chn", flag: "cn", name: "China PR", aliases: ["China", "People's Republic of China"] },
  { code: "col", flag: "co", name: "Colombia" },
  { code: "ger", flag: "de", name: "Germany", aliases: ["Deutschland"] },
  { code: "den", flag: "dk", name: "Denmark", aliases: ["Danmark"] },
  { code: "egy", flag: "eg", name: "Egypt" },
  { code: "esp", flag: "es", name: "Spain", aliases: ["España"] },
  { code: "fra", flag: "fr", name: "France" },
  { code: "eng", flag: "gb-eng", name: "England" },
  { code: "nir", flag: "gb-nir", name: "Northern Ireland", flagVariant: "Ulster Banner sporting variant" },
  { code: "sco", flag: "gb-sct", name: "Scotland" },
  { code: "wal", flag: "gb-wls", name: "Wales", aliases: ["Cymru"] },
  { code: "cro", flag: "hr", name: "Croatia", aliases: ["Hrvatska"] },
  { code: "irl", flag: "ie", name: "Republic of Ireland", aliases: ["Ireland", "Éire"] },
  { code: "ita", flag: "it", name: "Italy", aliases: ["Italia"] },
  { code: "jpn", flag: "jp", name: "Japan" },
  { code: "kor", flag: "kr", name: "Korea Republic", aliases: ["South Korea", "Republic of Korea"] },
  { code: "mar", flag: "ma", name: "Morocco", aliases: ["Maroc"] },
  { code: "mex", flag: "mx", name: "Mexico" },
  { code: "ned", flag: "nl", name: "Netherlands", aliases: ["Nederland", "Holland"] },
  { code: "nor", flag: "no", name: "Norway", aliases: ["Norge", "Noreg"] },
  { code: "nzl", flag: "nz", name: "New Zealand", aliases: ["Aotearoa"] },
  { code: "por", flag: "pt", name: "Portugal" },
  { code: "swe", flag: "se", name: "Sweden", aliases: ["Sverige"] },
  { code: "sen", flag: "sn", name: "Senegal" },
  { code: "usa", flag: "us", name: "United States", aliases: ["United States of America", "US"] },
  { code: "uru", flag: "uy", name: "Uruguay" },
] satisfies readonly { code: string; flag: string; name: string; aliases?: string[]; flagVariant?: string }[];

export const productionTeams = {
  entries: nationalFlags.map(({ code, flag, name, aliases, flagVariant }): NationalTeamEntry => ({
    id: `nation-${code}`,
    kind: "nation",
    name,
    association: { code, name },
    ...(flag.length === 2 && { isoAlpha2: flag.toUpperCase() }),
    ...(aliases && { aliases }),
    ...(flagVariant && { flagVariant }),
    asset: { kind: "national-flag", path: `/assets/flags/production/${flag}.svg` },
    squareAsset: { kind: "national-flag", path: `/assets/flags/production-square/${flag}.svg` },
    nativeAsset: { kind: "national-flag", path: `/assets/flags/production-native/${flag}.svg` },
  })),
} satisfies TeamCatalog;

export const mainTeamCatalog = {
  label: "Club choices use development fixtures.",
  entries: [...productionTeams.entries, ...developmentTeams.entries],
} satisfies TeamCatalog;
