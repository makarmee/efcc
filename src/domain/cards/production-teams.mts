import { developmentTeams } from "./fixtures/development-teams.mts";
import type { NationalFlagGeometry, NationalTeamEntry, TeamCatalog } from "./team-catalog.mts";
import { worldNationalFlags } from "./world-national-flags.mts";

// Exterior vertices of the two pennants in the sourced Nepal SVG, normalized to its viewBox.
const nepalOutline: NationalFlagGeometry["outline"] = [
  { x: 0, y: 0 }, { x: 1, y: 0.5132 }, { x: 0.368, y: 0.5132 }, { x: 0.961, y: 1 }, { x: 0, y: 1 },
];

export const productionTeams = {
  entries: worldNationalFlags.map((entry): NationalTeamEntry => {
    const { code, flag, name, aliases, flagVariant, isoAlpha2, isoAlpha3 } = entry;
    return {
      id: `nation-${code}`,
      kind: "nation",
      name,
      association: { code, name },
      ...(isoAlpha2 && { isoAlpha2, isoAlpha3 }),
      ...(aliases && { aliases }),
      ...(flagVariant && { flagVariant }),
      ...(entry.legacy ? {
        asset: { kind: "national-flag", path: `/assets/flags/production/${flag}.svg` },
        squareAsset: { kind: "national-flag", path: `/assets/flags/production-square/${flag}.svg` },
        nativeAsset: { kind: "national-flag", path: `/assets/flags/production-native/${flag}.svg` },
      } : {
        asset: { kind: "national-flag", path: `/assets/flags/production-world/${flag}.svg` },
        flagGeometry: { width: entry.width, height: entry.height, ...(flag === "np" && { outline: nepalOutline }) },
      }),
    };
  }),
} satisfies TeamCatalog;

export const mainTeamCatalog = {
  label: "Club choices use development fixtures.",
  entries: [...productionTeams.entries, ...developmentTeams.entries],
} satisfies TeamCatalog;
