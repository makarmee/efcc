import { EditorSession } from "../../components/editor/editor-session";
import { templateCatalogSchema } from "../../domain/cards/catalog.mts";
import { mainTeamCatalog } from "../../domain/cards/production-teams.mts";
import { mainCardCatalog } from "../../domain/cards/supplied-artwork-catalog.mts";
import { teamCatalogSchema } from "../../domain/cards/team-catalog.mts";
import { localClubsEnabled } from "../local-club-files.mts";
import { describePage } from "../page-metadata";

const catalog = templateCatalogSchema.parse(mainCardCatalog);
const teams = teamCatalogSchema.parse(localClubsEnabled
  ? { ...mainTeamCatalog, label: "Club crests are available in this build." }
  : mainTeamCatalog);

export const metadata = describePage("/editor", "Card Editor", "Build a football player card. Add a template and team mark, edit your portrait in the browser, and export a PNG at up to 3× resolution.");

export default function EditorPage() {
  return <EditorSession catalog={catalog} teamCatalog={teams} localClubsEnabled={localClubsEnabled} />;
}
