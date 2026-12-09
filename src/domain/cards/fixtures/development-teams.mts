import type { TeamCatalog } from "../team-catalog.mts";

const bruma = { code: "costa-bruma", name: "Costa Bruma" };
const alder = { code: "alder-coast", name: "Alder Coast" };
const quay = { code: "north-quay", name: "North Quay" };
const summit = { code: "summit-isles", name: "Summit Isles" };

// Original fictional identities for development and browser tests.
export const developmentTeams = {
  label: "Development teams",
  entries: [
    {
      kind: "club", id: "fixture-club", name: "Atlético de Bruma", association: bruma,
      aliases: ["Los Faros", "Bruma Atlético"], league: "Coastal League",
      asset: { kind: "club-logo", path: "/assets/clubs/fixtures/atletico-bruma.svg" },
    },
    {
      kind: "club", id: "fixture-bruma-athletic", name: "Bruma Athletic", association: bruma, league: "Coastal League",
      asset: { kind: "club-logo", path: "/assets/clubs/fixtures/bruma-athletic.svg" },
    },
    {
      kind: "club", id: "fixture-harbor-alder", name: "Harbor United", association: alder, aliases: ["Alder Harbor"],
      asset: { kind: "club-logo", path: "/assets/clubs/fixtures/harbor-alder.svg" },
    },
    {
      kind: "club", id: "fixture-harbor-quay", name: "Harbor United", association: quay, aliases: ["Quayside Harbor"],
      asset: { kind: "club-logo", path: "/assets/clubs/fixtures/harbor-quay.svg" },
    },
    {
      kind: "club", id: "fixture-alder-rovers", name: "Alder Rovers", association: alder,
      asset: { kind: "club-logo", path: "/assets/clubs/fixtures/alder-rovers.svg" },
    },
    {
      kind: "club", id: "fixture-cedar-vale", name: "Cedar Vale FC", association: alder,
      asset: { kind: "club-logo", path: "/assets/clubs/fixtures/cedar-vale.svg" },
    },
    {
      kind: "club", id: "fixture-summit-sporting", name: "Summit Sporting", association: summit,
      asset: { kind: "club-logo", path: "/assets/clubs/fixtures/summit-sporting.svg" },
    },
    {
      kind: "nation", id: "fixture-nation", name: "Costa Bruma", association: bruma, aliases: ["Bruma"],
      asset: { kind: "national-flag", path: "/assets/flags/fixtures/costa-bruma.svg" },
    },
    {
      kind: "nation", id: "fixture-north-quay", name: "North Quay", association: quay, aliases: ["Quay FA"],
      asset: { kind: "national-flag", path: "/assets/flags/fixtures/north-quay.svg" },
    },
    {
      kind: "nation", id: "fixture-summit-isles", name: "Summit Isles", association: summit, aliases: ["Summit"],
      asset: { kind: "national-flag", path: "/assets/flags/fixtures/summit-isles.svg" },
    },
  ],
} satisfies TeamCatalog;
