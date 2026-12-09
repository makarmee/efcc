import { z } from "zod";
import { idSchema } from "./card-rules.mts";

export const playerPositionSchema = z.enum([
  "GK", "CB", "LB", "RB", "DMF", "CMF", "AMF", "LMF", "RMF", "CF", "SS", "LWF", "RWF",
]);
export type PlayerPosition = z.infer<typeof playerPositionSchema>;

export const cardDateSchema = z.iso.date().refine(
  (date) => !date.startsWith("0000"),
  "Enter a valid calendar year from 0001 to 9999.",
);

export const PLAYER_NAME_LIMIT = 30;
export const PLAYER_RATING_LIMITS = { min: 90, max: 112 } as const;

export function countPlayerNameCharacters(name: string): number {
  return [...name].length;
}

export const playerInfoSchema = z.strictObject({
  name: z.string().refine((name) => countPlayerNameCharacters(name) <= PLAYER_NAME_LIMIT, `Use ${PLAYER_NAME_LIMIT} characters or fewer.`),
  rating: z.number().int().min(PLAYER_RATING_LIMITS.min).max(PLAYER_RATING_LIMITS.max).nullable(),
  position: playerPositionSchema.nullable(),
  date: cardDateSchema.optional(),
});
export type PlayerInfo = z.infer<typeof playerInfoSchema>;

export const teamSelectionSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("club"), clubId: idSchema }),
  z.strictObject({ kind: z.literal("nation"), nationId: idSchema }),
]);
export type TeamSelection = z.infer<typeof teamSelectionSchema>;

const ENGLISH_MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export function formatCardDate(date: string): string {
  const [year, month, day] = cardDateSchema.parse(date).split("-");
  return `${day} ${ENGLISH_MONTHS[Number(month) - 1]} '${year.slice(-2)}`;
}
