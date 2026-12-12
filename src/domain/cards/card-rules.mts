import { z } from "zod";

type CardTypeRule = {
  readonly name: string;
  readonly date: "required" | "none";
  readonly minImages: number;
  readonly maxImages: number | null;
};

export const CARD_TYPE_RULES = {
  epic: { name: "Epic", date: "none", minImages: 1, maxImages: null },
  "big-time": { name: "Big Time", date: "required", minImages: 1, maxImages: null },
  "show-time": { name: "Show Time", date: "none", minImages: 1, maxImages: 1 },
  highlight: { name: "Highlight", date: "none", minImages: 1, maxImages: 1 },
} as const satisfies Record<string, CardTypeRule>;

export type CardType = keyof typeof CARD_TYPE_RULES;
export const cardTypeSchema = z.enum(Object.keys(CARD_TYPE_RULES) as CardType[]);

export function getEffectiveImageLimits(cardType: CardType, constraints?: { min?: number; max?: number }) {
  const { minImages, maxImages } = CARD_TYPE_RULES[cardType];
  return {
    min: Math.max(minImages, constraints?.min ?? minImages),
    max: maxImages === null ? constraints?.max ?? null : Math.min(maxImages, constraints?.max ?? maxImages),
  };
}

export const idSchema = z.string().regex(/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/, "Use a stable lowercase identifier.");

export const cardDimensionsSchema = z.strictObject({
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});
export type CardDimensions = z.infer<typeof cardDimensionsSchema>;

export const EXPORT_SCALES = [1, 2, 3] as const;
export const exportScaleSchema = z.literal(EXPORT_SCALES);
export type ExportScale = z.infer<typeof exportScaleSchema>;
