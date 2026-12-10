import { EditorSession } from "../components/editor/editor-session";
import { templateCatalogSchema } from "../domain/cards/catalog.mts";
import { developmentCatalog } from "../domain/cards/fixtures/development-catalog.mts";
import { developmentTeams } from "../domain/cards/fixtures/development-teams.mts";
import { teamCatalogSchema } from "../domain/cards/team-catalog.mts";

const catalog = templateCatalogSchema.parse(developmentCatalog);
const teams = teamCatalogSchema.parse(developmentTeams);

export default function Home() {
  return <EditorSession catalog={catalog} teamCatalog={teams} />;
}
