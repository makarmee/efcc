import { localClubDataSchema, localClubEntries } from "../../domain/cards/local-club-catalog.mts";

export async function loadClubCatalog() {
  const response = await fetch("/assets/clubs/catalog");
  if (!response.ok) throw new Error("Could not load the club catalog. Check your connection and retry.");
  return localClubEntries(localClubDataSchema.parse(await response.json()));
}
