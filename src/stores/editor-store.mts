import { createStore, type StoreApi } from "zustand/vanilla";
import { shallow } from "zustand/vanilla/shallow";
import { z } from "zod";
import { cardTypeSchema, idSchema } from "../domain/cards/card-rules.mts";
import type { TemplateCatalog } from "../domain/cards/catalog.mts";
import {
  createInitialEditorDraft, transitionSelection, validateEditorDraft,
  type EditorState, type EditorUiState, type SelectionChange, type TransitionConflict,
} from "../domain/cards/editor-state.mts";
import {
  createDefaultImageTransform, imageCropSchema, imageTransformSchema, playerImageSchema,
  type ImageCrop, type ImageTransform, type PlayerImage,
} from "../domain/cards/player-image.mts";
import type { PlayerInfo, PlayerPosition, TeamSelection } from "../domain/cards/player.mts";
import { resolveDefaultTypography, resolveTemplate } from "../domain/cards/registry.mts";
import type { TeamCatalog } from "../domain/cards/team-catalog.mts";
import { createTeamRegistry, emptyTeamRegistry, type TeamRegistry } from "../domain/cards/team-registry.mts";
import { TEXT_FIELDS, type TypographySettings } from "../domain/cards/template.mts";
import { createEditorSelectors, type EditorSelectors } from "./editor-selectors.mts";

type TextField = keyof TypographySettings;
type TransformPatch = Partial<Omit<ImageTransform, "crop">>;
type PendingTransition = {
  readonly id: number;
  readonly change: Readonly<SelectionChange>;
  readonly conflicts: readonly Readonly<TransitionConflict>[];
};

export type TransitionResolution = {
  removeImageIds?: readonly string[];
  clearDate?: true;
  resetFontSizes?: readonly TextField[];
};

type InvalidInput = { status: "invalid-input"; issues: readonly { path: readonly PropertyKey[]; message: string }[] };
export type EditorActionResult =
  | { status: "applied" }
  | { status: "noop" }
  | InvalidInput
  | { status: "missing-reference"; path: readonly string[]; message: string }
  | { status: "incompatible-selection"; message: string }
  | { status: "transition-conflict"; transitionId: number; conflicts: PendingTransition["conflicts"] }
  | { status: "stale-transition"; message: string };

type NewImageLayer = Pick<PlayerImage, "id" | "assetId"> & { transform?: ImageTransform; select?: true };
type EditorAction<Args extends unknown[] = []> = (...args: Args) => EditorActionResult;

type EditorActions = {
  requestSelection: EditorAction<[change: SelectionChange]>;
  cancelTransition: EditorAction<[transitionId: number]>;
  resolveTransition: EditorAction<[transitionId: number, resolution: TransitionResolution]>;
  setPlayerName: EditorAction<[name: string]>;
  setOverallRating: EditorAction<[rating: number | null]>;
  setPlayerPosition: EditorAction<[position: PlayerPosition | null]>;
  setCardDate: EditorAction<[date: string | null]>;
  selectClub: EditorAction<[clubId: string]>;
  selectNation: EditorAction<[nationId: string]>;
  clearTeamSelection: EditorAction;
  addImageLayer: EditorAction<[image: NewImageLayer]>;
  removeImageLayer: EditorAction<[id: string]>;
  selectImage: EditorAction<[id: string | null]>;
  reorderImageLayers: EditorAction<[ids: readonly string[]]>;
  moveImageForward: EditorAction<[id: string]>;
  moveImageBackward: EditorAction<[id: string]>;
  updateImageTransform: EditorAction<[id: string, patch: TransformPatch]>;
  setImageCrop: EditorAction<[id: string, crop: ImageCrop]>;
  resetImageTransform: EditorAction<[id: string]>;
  setFontSize: EditorAction<[field: TextField, size: number]>;
  resetFontSize: EditorAction<[field: TextField]>;
  resetAllFontSizes: EditorAction;
  setActiveTab: EditorAction<[tab: string | null]>;
  setPreviewZoom: EditorAction<[zoom: number]>;
  clearInteraction: EditorAction;
  replaceProject: EditorAction<[input: unknown]>;
  resetProject: EditorAction;
};

type InteractionState = Pick<EditorUiState, "selectedImageId" | "activeTab" | "previewZoom"> & {
  pendingTransition: PendingTransition | null;
};

export type EditorStoreState = Readonly<{
  project: EditorState;
  ui: Readonly<InteractionState>;
  actions: Readonly<EditorActions>;
}>;

export type EditorStore = Pick<StoreApi<EditorStoreState>, "getState" | "getInitialState" | "subscribe"> & {
  selectors: EditorSelectors;
  teams: TeamRegistry;
  getProjectEpoch(): number;
};

const APPLIED = { status: "applied" } as const;
const NOOP = { status: "noop" } as const;
const STALE_TRANSITION = { status: "stale-transition", message: "This request is no longer pending. Start the selection change again." } as const;
const initialUi = (): InteractionState => ({ selectedImageId: null, activeTab: null, previewZoom: 1, pendingTransition: null });

const selectionChangeSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("card-type"), cardType: cardTypeSchema }),
  z.strictObject({ kind: z.literal("series"), seriesId: idSchema }),
  z.strictObject({ kind: z.literal("template"), templateId: idSchema }),
  z.strictObject({ kind: z.literal("frame"), frameId: idSchema }),
]);
const textFieldSchema = z.enum(TEXT_FIELDS);
const resolutionSchema = z.strictObject({
  removeImageIds: z.array(idSchema).optional(),
  clearDate: z.literal(true).optional(),
  resetFontSizes: z.array(textFieldSchema).optional(),
});
const newImageSchema = playerImageSchema.partial({ transform: true }).extend({ select: z.literal(true).optional() });
const transformPatchSchema = imageTransformSchema.omit({ crop: true }).partial();
const imageOrderSchema = z.array(idSchema);

function invalid(error: { issues: InvalidInput["issues"] }): InvalidInput {
  return { status: "invalid-input", issues: error.issues.map(({ path, message }) => ({ path, message })) };
}

function invalidField(field: string, message: string): InvalidInput {
  return { status: "invalid-input", issues: [{ path: [field], message }] };
}

function missing(field: string, message: string): EditorActionResult {
  return { status: "missing-reference", path: [field], message };
}

function missingSelection(catalog: TemplateCatalog, change: SelectionChange): EditorActionResult | undefined {
  switch (change.kind) {
    case "series":
      if (!catalog.series.some(({ id }) => id === change.seriesId)) return missing("seriesId", "The requested series does not exist.");
      break;
    case "template":
      if (!resolveTemplate(catalog, change.templateId)) return missing("templateId", "The requested template does not exist.");
      break;
    case "frame":
      if (!catalog.frames.some(({ id }) => id === change.frameId)) return missing("frameId", "The requested frame does not exist.");
      break;
  }
}

function selectedImageAfterEdit(previous: EditorState["images"], next: EditorState["images"], selected: string | null) {
  if (selected === null || next.some(({ id }) => id === selected)) return selected;
  const oldIndex = previous.findIndex(({ id }) => id === selected);
  if (oldIndex < 0) return null;
  const remainingIds = new Set(next.map(({ id }) => id));
  const neighbor = previous.slice(oldIndex + 1).find(({ id }) => remainingIds.has(id))
    ?? previous.slice(0, oldIndex).reverse().find(({ id }) => remainingIds.has(id));
  return neighbor?.id ?? null;
}

function sameImageLayers(previous: PlayerImage[], next: PlayerImage[]) {
  return previous.length === next.length && previous.every((image, index) => {
    const other = next[index];
    if (image === other) return true;
    const { crop, ...transform } = other.transform;
    return image.id === other.id && image.assetId === other.assetId
      && shallow(image.transform.crop, crop)
      && shallow(image.transform, { ...transform, crop: image.transform.crop });
  });
}

function incompatibleSelection(conflicts: PendingTransition["conflicts"]): EditorActionResult | undefined {
  const incompatibility = conflicts.find(({ code }) => code === "invalid-selection");
  return incompatibility
    ? { status: "incompatible-selection", message: incompatibility.message }
    : undefined;
}

export function createEditorStore(catalog: TemplateCatalog, teamCatalog?: TeamCatalog): EditorStore {
  const teams = teamCatalog ? createTeamRegistry(teamCatalog) : emptyTeamRegistry;
  return initializeEditorStore(catalog, teams, createInitialEditorDraft(catalog));
}

export function createEditorStoreFromProject(
  catalog: TemplateCatalog,
  input: unknown,
  teamCatalog?: TeamCatalog,
): { status: "created"; store: EditorStore } | InvalidInput {
  const teams = teamCatalog ? createTeamRegistry(teamCatalog) : emptyTeamRegistry;
  const parsed = validateEditorDraft(input, catalog, teams);
  return parsed.success
    ? { status: "created", store: initializeEditorStore(catalog, teams, parsed.data) }
    : invalid(parsed.error);
}

function initializeEditorStore(catalog: TemplateCatalog, teams: TeamRegistry, initialProject: EditorState): EditorStore {
  let nextTransitionId = 1;
  let projectEpoch = 0;
  const api = createStore<EditorStoreState>()((set, get) => {
    const currentTemplate = () => {
      const id = get().project.selection.templateId;
      return id === null ? undefined : resolveTemplate(catalog, id);
    };

    function updateUi(changes: Partial<InteractionState>): EditorActionResult {
      const { ui } = get();
      const next = { ...ui, ...changes };
      if (shallow(ui, next)) return NOOP;
      set({ ui: next });
      return APPLIED;
    }

    function publishProject(candidate: EditorState, resetUi = false, selectedImageId?: string): EditorActionResult {
      const { project, ui } = get();
      const sameImages = shallow(project.images, candidate.images)
        || (resetUi && sameImageLayers(project.images, candidate.images));
      // Keep unchanged slices referentially stable for subscriptions.
      const next = {
        ...candidate,
        selection: shallow(project.selection, candidate.selection) ? project.selection : candidate.selection,
        player: shallow(project.player, candidate.player) ? project.player : candidate.player,
        team: shallow(project.team, candidate.team) ? project.team : candidate.team,
        images: sameImages ? project.images : candidate.images,
        typography: shallow(project.typography, candidate.typography) ? project.typography : candidate.typography,
      };
      const unchanged = shallow(project, next);
      if (unchanged && !resetUi) return NOOP;

      const nextUi = resetUi ? initialUi() : {
        ...ui,
        selectedImageId: selectedImageId ?? selectedImageAfterEdit(project.images, next.images, ui.selectedImageId),
        pendingTransition: null,
      };
      if (unchanged && shallow(ui, nextUi)) return NOOP;
      set({ project: unchanged ? project : next, ui: shallow(ui, nextUi) ? ui : nextUi });
      return APPLIED;
    }

    function commitProject(candidate: EditorState, selectedImageId?: string): EditorActionResult {
      const parsed = validateEditorDraft(candidate, catalog, teams);
      return parsed.success ? publishProject(candidate, false, selectedImageId) : invalid(parsed.error);
    }

    function updatePlayer<Key extends keyof PlayerInfo>(field: Key, value: PlayerInfo[Key]): EditorActionResult {
      const { project } = get();
      return commitProject({ ...project, player: { ...project.player, [field]: value } });
    }

    function updateTeam(team: TeamSelection | null): EditorActionResult {
      if (team) {
        const field = team.kind === "club" ? "clubId" : "nationId";
        const id = team.kind === "club" ? team.clubId : team.nationId;
        if (idSchema.safeParse(id).success && !teams.hasSelection(team)) {
          return missing(field, "This team does not exist in the active catalog.");
        }
      }
      return commitProject({ ...get().project, team });
    }

    function changeTransform(id: string, update: (transform: ImageTransform) => ImageTransform): EditorActionResult {
      const { project } = get();
      const image = project.images.find((layer) => layer.id === id);
      if (!image) return missing("imageId", "The image layer does not exist.");
      const candidate = update(image.transform);
      const transform = shallow(image.transform.crop, candidate.crop)
        ? { ...candidate, crop: image.transform.crop } : candidate;
      if (shallow(image.transform, transform)) return NOOP;
      const images = project.images.map((layer) => layer === image ? { ...image, transform } : layer);
      return commitProject({ ...project, images });
    }

    function moveImage(id: string, step: -1 | 1): EditorActionResult {
      const { project } = get();
      const from = project.images.findIndex((image) => image.id === id);
      if (from === -1) return missing("imageId", "The image layer does not exist.");
      const to = from + step;
      if (to < 0 || to >= project.images.length) return NOOP;
      const images = [...project.images];
      [images[from], images[to]] = [images[to], images[from]];
      return commitProject({ ...project, images });
    }

    const actions: EditorActions = {
      requestSelection(change) {
        const parsed = selectionChangeSchema.safeParse(change);
        if (!parsed.success) return invalid(parsed.error);
        const notFound = missingSelection(catalog, parsed.data);
        if (notFound) return notFound;
        const { project } = get();
        const result = transitionSelection(catalog, project, parsed.data);
        if (result.status === "applied") return commitProject(result.draft);
        const incompatible = incompatibleSelection(result.conflicts);
        if (incompatible) return incompatible;
        const pending = { id: nextTransitionId++, change: parsed.data, conflicts: result.conflicts };
        updateUi({ pendingTransition: pending });
        return { status: "transition-conflict", transitionId: pending.id, conflicts: pending.conflicts };
      },
      cancelTransition(id) {
        const pending = get().ui.pendingTransition;
        return pending && pending.id === id ? updateUi({ pendingTransition: null }) : STALE_TRANSITION;
      },
      resolveTransition(id, resolution) {
        const { project, ui: { pendingTransition } } = get();
        if (!pendingTransition || pendingTransition.id !== id) return STALE_TRANSITION;
        const parsed = resolutionSchema.safeParse(resolution);
        if (!parsed.success) return invalid(parsed.error);
        const { removeImageIds = [], clearDate, resetFontSizes = [] } = parsed.data;
        const { conflicts, change } = pendingTransition;
        const removeIds = new Set(removeImageIds);
        if (removeIds.size !== removeImageIds.length) return invalidField("removeImageIds", "Name each image layer only once.");
        if (removeImageIds.length && !conflicts.some(({ code }) => code === "image-limit")) {
          return invalidField("removeImageIds", "This transition has no image limit conflict.");
        }
        for (const imageId of removeImageIds) {
          if (!project.images.some(({ id }) => id === imageId)) return missing("removeImageIds", `Image layer "${imageId}" does not exist.`);
        }
        if (clearDate && !conflicts.some(({ code }) => code === "date-not-applicable")) {
          return invalidField("clearDate", "This transition has no date conflict.");
        }
        for (const field of resetFontSizes) {
          if (!conflicts.some((conflict) => "field" in conflict && conflict.field === field)) {
            return invalidField("resetFontSizes", `This transition has no "${field}" font size conflict.`);
          }
        }

        const player = { ...project.player };
        if (clearDate) delete player.date;
        const typography = { ...project.typography };
        for (const field of resetFontSizes) delete typography[field];
        const images = project.images.filter(({ id }) => !removeIds.has(id));
        const resolved = transitionSelection(catalog, { ...project, player, typography, images }, change);
        if (resolved.status === "applied") return commitProject(resolved.draft);
        return incompatibleSelection(resolved.conflicts)
          ?? { status: "transition-conflict", transitionId: id, conflicts: resolved.conflicts };
      },
      setPlayerName: (name) => updatePlayer("name", name),
      setOverallRating: (rating) => updatePlayer("rating", rating),
      setPlayerPosition: (position) => updatePlayer("position", position),
      setCardDate(date) {
        const { project } = get();
        if (typeof date === "string") return updatePlayer("date", date);
        if (date !== null) return invalidField("date", "Enter a calendar date or clear it.");
        const player = { ...project.player };
        delete player.date;
        return commitProject({ ...project, player });
      },
      selectClub: (clubId) => updateTeam({ kind: "club", clubId }),
      selectNation: (nationId) => updateTeam({ kind: "nation", nationId }),
      clearTeamSelection: () => updateTeam(null),
      addImageLayer(input) {
        const parsed = newImageSchema.safeParse(input);
        if (!parsed.success) return invalid(parsed.error);
        const { id, assetId, transform, select } = parsed.data;
        const template = currentTemplate();
        const initialTransform = transform ?? (template && createDefaultImageTransform(template.dimensions));
        if (!initialTransform) return missing("templateId", "Choose a template to use the default image transform.");
        const { project } = get();
        const image = { id, assetId, transform: initialTransform };
        return commitProject({ ...project, images: [...project.images, image] }, select ? id : undefined);
      },
      removeImageLayer(id) {
        const { project } = get();
        const images = project.images.filter((image) => image.id !== id);
        return images.length === project.images.length
          ? missing("imageId", "The image layer does not exist.") : commitProject({ ...project, images });
      },
      selectImage(id) {
        if (id !== null && !get().project.images.some((image) => image.id === id)) {
          return missing("imageId", "The image layer does not exist.");
        }
        return updateUi({ selectedImageId: id });
      },
      reorderImageLayers(ids) {
        const parsed = imageOrderSchema.safeParse(ids);
        if (!parsed.success) return invalid(parsed.error);
        const { project } = get();
        const byId = new Map(project.images.map((image) => [image.id, image]));
        const images: PlayerImage[] = [];
        for (const id of parsed.data) {
          const layer = byId.get(id);
          if (!layer) return missing("imageIds", `Image layer "${id}" does not exist.`);
          images.push(layer);
        }
        if (images.length !== project.images.length || new Set(parsed.data).size !== images.length) {
          return invalidField("imageIds", "Include every current image layer exactly once.");
        }
        return commitProject({ ...project, images });
      },
      moveImageForward: (id) => moveImage(id, 1),
      moveImageBackward: (id) => moveImage(id, -1),
      updateImageTransform(id, patch) {
        const parsed = transformPatchSchema.safeParse(patch);
        return parsed.success ? changeTransform(id, (transform) => ({ ...transform, ...parsed.data })) : invalid(parsed.error);
      },
      setImageCrop(id, crop) {
        const parsed = imageCropSchema.safeParse(crop);
        return parsed.success ? changeTransform(id, (transform) => ({ ...transform, crop: parsed.data })) : invalid(parsed.error);
      },
      resetImageTransform(id) {
        const template = currentTemplate();
        return template
          ? changeTransform(id, () => createDefaultImageTransform(template.dimensions))
          : missing("templateId", "Choose a template to reset the image transform.");
      },
      setFontSize(field, size) {
        const { project } = get();
        if (!textFieldSchema.safeParse(field).success) return invalidField("field", "Choose a supported text field.");
        if (typeof size !== "number") return invalidField("size", "Enter a number for the font size.");
        return commitProject({ ...project, typography: { ...project.typography, [field]: size } });
      },
      resetFontSize(field) {
        const template = currentTemplate();
        if (!template) return missing("templateId", "Choose a template to reset font sizes.");
        if (!textFieldSchema.safeParse(field).success) return invalidField("field", "Choose a supported text field.");
        const size = resolveDefaultTypography(template)[field];
        return size === undefined ? invalidField("field", "This template does not use that text field.") : actions.setFontSize(field, size);
      },
      resetAllFontSizes() {
        const template = currentTemplate();
        return template
          ? commitProject({ ...get().project, typography: resolveDefaultTypography(template) })
          : missing("templateId", "Choose a template to reset font sizes.");
      },
      setActiveTab(tab) {
        const parsed = idSchema.nullable().safeParse(tab);
        return parsed.success ? updateUi({ activeTab: parsed.data }) : invalid(parsed.error);
      },
      setPreviewZoom(zoom) {
        if (!Number.isFinite(zoom) || zoom <= 0) return invalidField("previewZoom", "Use a finite zoom greater than zero.");
        return updateUi({ previewZoom: zoom });
      },
      clearInteraction: () => updateUi({ selectedImageId: null, pendingTransition: null }),
      replaceProject(input) {
        const parsed = validateEditorDraft(input, catalog, teams);
        if (!parsed.success) return invalid(parsed.error);
        projectEpoch++;
        return publishProject(parsed.data, true);
      },
      resetProject() {
        projectEpoch++;
        return publishProject(createInitialEditorDraft(catalog), true);
      },
    };
    return { project: initialProject, ui: initialUi(), actions };
  });

  return {
    getState: api.getState,
    getInitialState: api.getInitialState,
    subscribe: api.subscribe,
    selectors: createEditorSelectors(catalog, teams),
    teams,
    getProjectEpoch: () => projectEpoch,
  };
}
