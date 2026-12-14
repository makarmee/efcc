import { z } from "zod";
import { idSchema } from "./card-rules.mts";
import { assetReferenceSchema } from "./template.mts";

export function normalizeTeamQuery(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim().replace(/\s+/gu, " ");
}

const displayText = z.string().trim().min(1);
const aliasesSchema = z.array(displayText).readonly().superRefine((aliases, ctx) => {
  const normalized = new Set<string>();
  for (const [index, alias] of aliases.entries()) {
    const key = normalizeTeamQuery(alias);
    if (!key || normalized.has(key)) {
      ctx.addIssue({ code: "custom", path: [index], message: "Use a distinct, non-empty search alias." });
    }
    normalized.add(key);
  }
});
const associationSchema = z.strictObject({ code: idSchema, name: displayText });
const sourceSchema = z.strictObject({
  url: z.url({ protocol: /^https?$/ }),
  attribution: displayText.optional(),
  rightsHolder: displayText.optional(),
  license: displayText.optional(),
});

function teamAsset<Kind extends "club-logo" | "national-flag">(kind: Kind) {
  return assetReferenceSchema.extend({ kind: z.literal(kind) })
    .refine(({ path }) => /\.(svg|png)$/i.test(path), {
      path: ["path"], message: "Use a local SVG or PNG team asset.",
    });
}

const teamEntry = {
  id: idSchema,
  name: displayText,
  association: associationSchema,
  aliases: aliasesSchema.optional(),
  source: sourceSchema.optional(),
};

export const clubEntrySchema = z.strictObject({
  ...teamEntry, kind: z.literal("club"), asset: teamAsset("club-logo"), league: displayText.optional(),
});
const unit = z.number().min(0).max(1);
const nationalFlagGeometrySchema = z.strictObject({
  width: z.number().positive(),
  height: z.number().positive(),
  outline: z.array(z.strictObject({ x: unit, y: unit })).min(3).readonly().optional(),
});
export type NationalFlagGeometry = z.infer<typeof nationalFlagGeometrySchema>;

export const nationalTeamEntrySchema = z.strictObject({
  ...teamEntry, kind: z.literal("nation"), asset: teamAsset("national-flag"),
  squareAsset: teamAsset("national-flag").optional(),
  nativeAsset: teamAsset("national-flag").optional(),
  isoAlpha2: z.string().regex(/^[A-Z]{2}$/).optional(),
  isoAlpha3: z.string().regex(/^[A-Z]{3}$/).optional(),
  flagGeometry: nationalFlagGeometrySchema.optional(),
  flagVariant: displayText.optional(),
});
export const teamEntrySchema = z.discriminatedUnion("kind", [clubEntrySchema, nationalTeamEntrySchema]);
export type ClubEntry = z.infer<typeof clubEntrySchema>;
export type NationalTeamEntry = z.infer<typeof nationalTeamEntrySchema>;
export type TeamEntry = z.infer<typeof teamEntrySchema>;

export function getTeamArtwork(entry: TeamEntry) {
  return entry.kind === "nation" ? entry.nativeAsset ?? entry.asset : entry.asset;
}

export function getTeamFlagGeometry(entry?: TeamEntry) {
  return entry?.kind === "nation" ? entry.flagGeometry : undefined;
}

export const teamCatalogSchema = z.strictObject({
  label: displayText.optional(),
  entries: z.array(teamEntrySchema).readonly(),
}).superRefine(({ entries }, ctx) => {
  const ids = new Set<string>();
  for (const [index, { id }] of entries.entries()) {
    if (ids.has(id)) ctx.addIssue({ code: "custom", path: ["entries", index, "id"], message: `Duplicate team ID "${id}".` });
    ids.add(id);
  }
});
export type TeamCatalog = z.infer<typeof teamCatalogSchema>;
