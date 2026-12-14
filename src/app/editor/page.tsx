import { EditorSession } from "../../components/editor/editor-session";
import { templateCatalogSchema } from "../../domain/cards/catalog.mts";
import { mainTeamCatalog } from "../../domain/cards/production-teams.mts";
import { mainCardCatalog } from "../../domain/cards/supplied-artwork-catalog.mts";
import { teamCatalogSchema } from "../../domain/cards/team-catalog.mts";
import { loadLocalClubs } from "../local-club-files.mts";
import { describePage } from "../page-metadata";

const catalog = templateCatalogSchema.parse(mainCardCatalog);
const teams = teamCatalogSchema.parse(mainTeamCatalog);

export const metadata = describePage("/editor", "Card Editor", "Build a player card with custom artwork, an uploaded portrait, a team mark, and high-resolution PNG export.");

export default function EditorPage() {
  return <EditorSession catalog={catalog} teamCatalog={teams} localClubs={loadLocalClubs()} />;
}
