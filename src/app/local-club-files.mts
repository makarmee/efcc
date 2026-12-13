import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { getLocalClubFile, localClubDataSchema } from "../domain/cards/local-club-catalog.mts";

// This opt-in is required at build and start for production evaluation.
export const localClubsEnabled = process.env.NODE_ENV === "development" || process.env.EFCC_LOCAL_CLUBS === "1";

function clubDirectory() {
  return resolve("build", "local-clubs");
}

function missing(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}

async function readCatalog() {
  const json = await readFile(resolve(clubDirectory(), "catalog.json"), "utf8").catch((error: unknown) => {
    if (missing(error)) return undefined;
    throw error;
  });
  if (json !== undefined) return localClubDataSchema.parse(JSON.parse(json));
}

let catalog: ReturnType<typeof readCatalog> | undefined;

export async function loadLocalClubs() {
  if (!localClubsEnabled) return undefined;
  const data = await (catalog ??= readCatalog());
  if (!data) catalog = undefined;
  return data;
}

export async function readLocalCrest(requested: string) {
  if (!localClubsEnabled) return undefined;
  const file = getLocalClubFile(requested);
  if (!file) return undefined;
  return readFile(resolve(clubDirectory(), "assets", file)).catch((error: unknown) => {
    if (missing(error)) return undefined;
    throw error;
  });
}
