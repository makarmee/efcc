import { Suspense } from "react";
import { connection } from "next/server";
import { EditorSession } from "../../components/editor/editor-session";
import { templateCatalogSchema } from "../../domain/cards/catalog.mts";
import { mainTeamCatalog } from "../../domain/cards/production-teams.mts";
import { mainCardCatalog } from "../../domain/cards/supplied-artwork-catalog.mts";
import { teamCatalogSchema } from "../../domain/cards/team-catalog.mts";
import { loadLocalClubs, localClubsEnabled } from "../local-club-files.mts";
import { describePage } from "../page-metadata";

const catalog = templateCatalogSchema.parse(mainCardCatalog);
const teams = teamCatalogSchema.parse(mainTeamCatalog);

export const metadata = describePage("/editor", "Card Editor", "Build a player card with custom artwork, an uploaded portrait, a team mark, and high-resolution PNG export.");

export default function EditorPage() {
  if (localClubsEnabled) {
    return <Suspense fallback={<p role="status" className="p-4">Loading editor…</p>}><LocalEditor /></Suspense>;
  }
  return <EditorSession catalog={catalog} teamCatalog={teams} />;
}

async function LocalEditor() {
  await connection();
  const localClubs = await loadLocalClubs();
  return <EditorSession catalog={catalog} teamCatalog={teams} localClubs={localClubs} />;
}
