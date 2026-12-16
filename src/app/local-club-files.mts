import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { getLocalClubFile, localClubDataSchema, type LocalClubData } from "../domain/cards/local-club-catalog.mts";

export const localClubsEnabled = process.env.EFCC_LOCAL_CLUBS !== "0";
const clubDirectory = resolve("assets", "club-crests");
let catalog: LocalClubData | undefined;

function missing(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";
}

export function loadLocalClubs() {
  if (!localClubsEnabled) return undefined;
  return catalog ??= localClubDataSchema.parse(JSON.parse(readFileSync(resolve(clubDirectory, "catalog.json"), "utf8")));
}

export async function readLocalCrest(requested: string) {
  if (!localClubsEnabled) return undefined;
  const file = getLocalClubFile(requested);
  if (!file) return undefined;
  return readFile(resolve(clubDirectory, "assets", file)).catch((error: unknown) => {
    if (missing(error)) return undefined;
    throw error;
  });
}
