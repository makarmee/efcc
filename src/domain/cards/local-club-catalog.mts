import { z } from "zod";
import { idSchema } from "./card-rules.mts";
import type { ClubEntry, TeamCatalog } from "./team-catalog.mts";

const localClubId = /^club-[a-z0-9]+(?:-[a-z0-9]+)*-[a-f0-9]{16}$/;
export const localClubAssetPath = "/assets/clubs/local/";

export const localClubDataSchema = z.strictObject({
  countries: z.record(idSchema, z.string().min(1)),
  clubs: z.array(z.tuple([
    z.string().regex(localClubId), z.string().trim().min(1), idSchema, z.array(z.string().trim().min(1)).optional(),
  ])),
}).superRefine(({ countries, clubs }, context) => {
  const ids = new Set<string>();
  for (const [index, [id, , country]] of clubs.entries()) {
    if (!Object.hasOwn(countries, country) || ids.has(id)) {
      context.addIssue({ code: "custom", path: ["clubs", index], message: "Use a unique club ID and a known country." });
    }
    ids.add(id);
  }
});
export type LocalClubData = z.infer<typeof localClubDataSchema>;

export function getLocalClubFile(value: string) {
  return value.endsWith(".svg") && localClubId.test(value.slice(0, -4)) ? value : undefined;
}

export function withLocalClubs(base: TeamCatalog, data: LocalClubData): TeamCatalog {
  const clubs = data.clubs.map(([id, name, country, aliases]): ClubEntry => ({
    kind: "club", id, name,
    association: { code: country, name: data.countries[country] },
    asset: { kind: "club-logo", path: `${localClubAssetPath}${id}.svg` },
    ...(aliases && { aliases }),
  }));
  return {
    label: "Club crests are available for local evaluation.",
    entries: [...base.entries, ...clubs],
  };
}
