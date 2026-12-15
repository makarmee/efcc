import { z } from "zod";
import { idSchema } from "../cards/card-rules.mts";
import { EDITOR_SCHEMA_VERSION, type EditorState } from "../cards/editor-state.mts";
import { MAX_PLAYER_IMAGE_BYTES, PLAYER_IMAGE_LIMITS, PLAYER_IMAGE_MIME_TYPES } from "../images/player-image-file.mts";

export const DATABASE_NAME = "efcc";
export const DATABASE_VERSION = 1;
export const ACTIVE_PROJECT = "active";
export const RECORD_VERSION = 1;

const positiveInteger = z.number().int().positive();
const projectRecordSchema = z.strictObject({
  id: z.literal(ACTIVE_PROJECT),
  version: z.literal(RECORD_VERSION),
  revision: positiveInteger,
  commitId: z.string().min(1),
  savedAt: positiveInteger,
  snapshot: z.unknown(),
});

export const assetRecordSchema = z.strictObject({
  id: idSchema,
  name: z.string().min(1),
  mimeType: z.enum(PLAYER_IMAGE_MIME_TYPES),
  dimensions: z.strictObject({
    width: positiveInteger.max(PLAYER_IMAGE_LIMITS.maxSide),
    height: positiveInteger.max(PLAYER_IMAGE_LIMITS.maxSide),
  }).refine(({ width, height }) => width * height <= PLAYER_IMAGE_LIMITS.maxPixels),
  blob: z.custom<Blob>((value) => typeof Blob !== "undefined" && value instanceof Blob
    && value.size > 0 && value.size <= MAX_PLAYER_IMAGE_BYTES),
});

export type AssetRecord = z.infer<typeof assetRecordSchema>;
export type ProjectRecord = Omit<z.infer<typeof projectRecordSchema>, "snapshot"> & { snapshot: EditorState };
export type Revision = { revision: number; commitId: string | null } | null;

export class PersistenceError extends Error {
  readonly kind: "unavailable" | "invalid" | "conflict";
  readonly latest?: Revision;

  constructor(kind: PersistenceError["kind"], message: string, latest?: Revision) {
    super(message);
    this.kind = kind;
    this.latest = latest;
  }
}

export function assetIds(project: EditorState) {
  return [...new Set(project.images.map(({ assetId }) => assetId))];
}

export function recordRevision(raw: unknown, exists = raw !== undefined): Revision {
  if (!exists) return null;
  const fields = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  return {
    revision: typeof fields.revision === "number" && Number.isSafeInteger(fields.revision) && fields.revision > 0 ? fields.revision : 0,
    commitId: typeof fields.commitId === "string" ? fields.commitId : null,
  };
}

export function sameRevision(a: Revision, b: Revision) {
  return a?.revision === b?.revision && a?.commitId === b?.commitId;
}

export function decodeProjectRecord(raw: unknown, parseProject: (input: unknown) => EditorState | undefined): ProjectRecord {
  const fields = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const snapshot = fields.snapshot as Record<string, unknown> | undefined;
  if ((typeof fields.version === "number" && fields.version !== RECORD_VERSION)
    || (typeof snapshot?.schemaVersion === "number" && snapshot.schemaVersion !== EDITOR_SCHEMA_VERSION)) {
    throw new PersistenceError("invalid", "The saved card uses an unsupported format. Its local copy is still available.");
  }
  const result = projectRecordSchema.safeParse(raw);
  const project = result.success ? parseProject(result.data.snapshot) : undefined;
  if (!result.success || !project) {
    throw new PersistenceError("invalid", "The saved card is invalid for the current card and team catalogs.");
  }
  return { ...result.data, snapshot: project };
}

export function decodeAssetRecord(id: string, value: unknown): AssetRecord {
  if (value === undefined) throw new PersistenceError("invalid", `A saved player image is missing (${id}).`);
  const result = assetRecordSchema.safeParse(value);
  if (!result.success || result.data.id !== id) {
    throw new PersistenceError("invalid", `A saved player image has invalid metadata (${id}).`);
  }
  return result.data;
}
