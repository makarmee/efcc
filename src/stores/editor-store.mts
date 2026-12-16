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
  bottomEffectsSchema, createDefaultImageTransform, imageCropSchema, imageTransformSchema, playerImageSchema, sameBottomEffects,
  type BottomEffects, type ImageCrop, type ImageTransform, type PlayerImage,
} from "../domain/cards/player-image.mts";
import type { PlayerInfo, PlayerPosition, TeamSelection } from "../domain/cards/player.mts";
import { resolveDefaultTypography, resolveTemplate } from "../domain/cards/registry.mts";
import type { TeamCatalog } from "../domain/cards/team-catalog.mts";
import { createTeamRegistry, emptyTeamRegistry, type TeamRegistry } from "../domain/cards/team-registry.mts";
import { isEditableFontSize, TEXT_FIELDS, type TypographySettings } from "../domain/cards/template.mts";
import {
  DEFAULT_HISTORY_CAPACITY, emptyHistory, finishHistoryGroup, fitHistoryAssets, freezeSnapshot, recordProject, sameImageLayers,
  type EditorHistory, type HistoryAssetPolicy, type HistoryGroup,
} from "./editor-history.mts";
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
  | { status: "stale-transition"; message: string }
  | { status: "history-error"; message: string };

type NewImageLayer = Pick<PlayerImage, "id" | "assetId"> & { transform?: ImageTransform; select?: true };
type EditorAction<Args extends unknown[] = []> = (...args: Args) => EditorActionResult;

type EditorActions = {
  requestSelection: EditorAction<[change: SelectionChange]>;
  cancelTransition: EditorAction<[transitionId: number]>;
  resolveTransition: EditorAction<[transitionId: number, resolution: TransitionResolution]>;
  setPlayerName: EditorAction<[name: string, group?: HistoryGroup]>;
  setOverallRating: EditorAction<[rating: number | null, group?: HistoryGroup]>;
  setPlayerPosition: EditorAction<[position: PlayerPosition | null]>;
  setCardDate: EditorAction<[date: string | null, group?: HistoryGroup]>;
  selectClub: EditorAction<[clubId: string]>;
  selectNation: EditorAction<[nationId: string]>;
  clearTeamSelection: EditorAction;
  addImageLayer: EditorAction<[image: NewImageLayer, group?: HistoryGroup, finishGroup?: boolean]>;
  removeImageLayer: EditorAction<[id: string]>;
  selectImage: EditorAction<[id: string | null]>;
  reorderImageLayers: EditorAction<[ids: readonly string[]]>;
  moveImageForward: EditorAction<[id: string]>;
  moveImageBackward: EditorAction<[id: string]>;
  updateImageTransform: EditorAction<[id: string, patch: TransformPatch, group?: HistoryGroup]>;
  setImageCrop: EditorAction<[id: string, crop: ImageCrop]>;
  setImageMask: EditorAction<[id: string, maskId: string | undefined]>;
  setImageEdits: EditorAction<[id: string, edits: {
    crop?: ImageCrop; mask?: { id?: string }; bottomEffects?: BottomEffects;
    flip?: Pick<ImageTransform, "flipped"> & Partial<Pick<ImageTransform, "x" | "y">>;
  }]>;
  resetImageTransform: EditorAction<[id: string]>;
  setFontSize: EditorAction<[field: TextField, size: number, group?: HistoryGroup]>;
  resetFontSize: EditorAction<[field: TextField]>;
  resetAllFontSizes: EditorAction;
  setActiveTab: EditorAction<[tab: string | null]>;
  setPreviewZoom: EditorAction<[zoom: number]>;
  clearInteraction: EditorAction;
  replaceProject: EditorAction<[input: unknown]>;
  resetProject: EditorAction;
  finishHistoryTransaction: EditorAction<[group: HistoryGroup]>;
  cancelHistoryTransaction: EditorAction<[group: HistoryGroup]>;
  undo: EditorAction;
  redo: EditorAction;
};

type InteractionState = Pick<EditorUiState, "selectedImageId" | "activeTab" | "previewZoom"> & {
  pendingTransition: PendingTransition | null;
};

export type EditorStoreState = Readonly<{
  project: EditorState;
  ui: Readonly<InteractionState>;
  history: EditorHistory;
  actions: Readonly<EditorActions>;
}>;

export type EditorStore = Pick<StoreApi<EditorStoreState>, "getState" | "getInitialState" | "subscribe"> & {
  selectors: EditorSelectors;
  teams: TeamRegistry;
  getProjectEpoch(): number;
  parseProject(input: unknown): EditorState | undefined;
  attachHistoryAssets(policy: HistoryAssetPolicy): () => void;
};

type StoreOptions = { historyCapacity?: number };
type PublishOptions = { resetUi?: true; select?: string; group?: HistoryGroup; finishGroup?: boolean; history?: EditorHistory; invalidate?: true };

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
const imageFlipSchema = imageTransformSchema.pick({ flipped: true, x: true, y: true }).partial({ x: true, y: true });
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

function incompatibleSelection(conflicts: PendingTransition["conflicts"]): EditorActionResult | undefined {
  const incompatibility = conflicts.find(({ code }) => code === "invalid-selection");
  return incompatibility
    ? { status: "incompatible-selection", message: incompatibility.message }
    : undefined;
}

export function createEditorStore(catalog: TemplateCatalog, teamCatalog?: TeamCatalog, options?: StoreOptions): EditorStore {
  const teams = teamCatalog ? createTeamRegistry(teamCatalog) : emptyTeamRegistry;
  return initializeEditorStore(catalog, teams, createInitialEditorDraft(catalog), options);
}

export function createEditorStoreFromProject(
  catalog: TemplateCatalog,
  input: unknown,
  teamCatalog?: TeamCatalog,
  options?: StoreOptions,
): { status: "created"; store: EditorStore } | InvalidInput {
  const teams = teamCatalog ? createTeamRegistry(teamCatalog) : emptyTeamRegistry;
  const parsed = validateEditorDraft(input, catalog, teams);
  return parsed.success
    ? { status: "created", store: initializeEditorStore(catalog, teams, parsed.data, options) }
    : invalid(parsed.error);
}

function initializeEditorStore(catalog: TemplateCatalog, teams: TeamRegistry, initialProject: EditorState, options?: StoreOptions): EditorStore {
  let nextTransitionId = 1;
  let projectEpoch = 0;
  let assets: HistoryAssetPolicy | undefined;
  const capacity = options?.historyCapacity ?? DEFAULT_HISTORY_CAPACITY;
  if (!Number.isSafeInteger(capacity) || capacity < 1) throw new RangeError("History capacity must be a positive integer.");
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

    function publishProject(candidate: EditorState, options: PublishOptions = {}): EditorActionResult {
      const { project, ui, history } = get();
      const { resetUi, select, group } = options;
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
      if (unchanged && !resetUi && !options.history) return NOOP;

      const nextUi = resetUi ? initialUi() : {
        ...ui,
        selectedImageId: select ?? selectedImageAfterEdit(project.images, next.images, ui.selectedImageId),
        pendingTransition: null,
      };
      const recorded = options.history ?? (unchanged
        ? history : recordProject(history, project, next, capacity, group));
      const proposed = options.finishGroup ? finishHistoryGroup(recorded, capacity) : recorded;
      const nextHistory = proposed === history && next.images === project.images
        ? history : fitHistoryAssets(proposed, next, assets);
      if (!nextHistory) return { status: "history-error", message: "This edit exceeds the session image budget. Remove a layer or use a smaller image." };
      if (options.invalidate) projectEpoch++;
      const sameUi = shallow(ui, nextUi);
      if (unchanged && sameUi && history === nextHistory) return NOOP;
      set({
        project: unchanged ? project : freezeSnapshot(next),
        ui: sameUi ? ui : nextUi,
        history: freezeSnapshot(nextHistory),
      });
      return APPLIED;
    }

    function commitProject(candidate: EditorState, options?: PublishOptions): EditorActionResult {
      const parsed = validateEditorDraft(candidate, catalog, teams);
      return parsed.success ? publishProject(candidate, options) : invalid(parsed.error);
    }

    function restoreProject(target: EditorState, history: EditorHistory): EditorActionResult {
      const parsed = validateEditorDraft(target, catalog, teams);
      if (!parsed.success) {
        return { status: "history-error", message: "This history entry is no longer valid for the current catalog." };
      }
      const problem = assets?.checkRestore(target) ?? (!assets && target.images.length > 0
        ? "The original player images are unavailable. Reopen the project with its original image files." : undefined);
      if (problem) return { status: "history-error", message: problem };
      return publishProject(target, { history, invalidate: true });
    }

    function moveHistory(direction: "undo" | "redo"): EditorActionResult {
      const { project, history } = get();
      if (direction === "redo" && history.group) return NOOP;
      const closed = finishHistoryGroup(history, capacity);
      if (direction === "undo") {
        const target = closed.past.at(-1);
        return target ? restoreProject(target, {
          ...closed, past: closed.past.slice(0, -1), future: [project, ...closed.future],
        }) : NOOP;
      }
      const [target, ...remaining] = closed.future;
      return target ? restoreProject(target, { ...closed, past: [...closed.past, project], future: remaining }) : NOOP;
    }

    function updatePlayer<Key extends keyof PlayerInfo>(field: Key, value: PlayerInfo[Key], group?: HistoryGroup): EditorActionResult {
      const { project } = get();
      return commitProject({ ...project, player: { ...project.player, [field]: value } }, { group });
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

    function changeTransform(id: string, update: (transform: ImageTransform) => ImageTransform, group?: HistoryGroup): EditorActionResult {
      const { project } = get();
      const image = project.images.find((layer) => layer.id === id);
      if (!image) return missing("imageId", "The image layer does not exist.");
      const candidate = update(image.transform);
      const transform = shallow(image.transform.crop, candidate.crop)
        ? { ...candidate, crop: image.transform.crop } : candidate;
      if (shallow(image.transform, transform)) return NOOP;
      const images = project.images.map((layer) => layer === image ? { ...image, transform } : layer);
      return commitProject({ ...project, images }, { group });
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
      setPlayerName: (name, group) => updatePlayer("name", name, group),
      setOverallRating: (rating, group) => updatePlayer("rating", rating, group),
      setPlayerPosition: (position) => updatePlayer("position", position),
      setCardDate(date, group) {
        const { project } = get();
        if (typeof date === "string") return updatePlayer("date", date, group);
        if (date !== null) return invalidField("date", "Enter a calendar date or clear it.");
        const player = { ...project.player };
        delete player.date;
        return commitProject({ ...project, player }, { group });
      },
      selectClub: (clubId) => updateTeam({ kind: "club", clubId }),
      selectNation: (nationId) => updateTeam({ kind: "nation", nationId }),
      clearTeamSelection: () => updateTeam(null),
      addImageLayer(input, group, finishGroup) {
        const parsed = newImageSchema.safeParse(input);
        if (!parsed.success) return invalid(parsed.error);
        const { id, assetId, transform, select } = parsed.data;
        const template = currentTemplate();
        const initialTransform = transform ?? (template && createDefaultImageTransform(template.dimensions, template.layout.imageAnchor));
        if (!initialTransform) return missing("templateId", "Choose a template to use the default image transform.");
        const { project } = get();
        const image = { id, assetId, transform: initialTransform };
        return commitProject({ ...project, images: [...project.images, image] }, { select: select ? id : undefined, group, finishGroup });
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
      updateImageTransform(id, patch, group) {
        const parsed = transformPatchSchema.safeParse(patch);
        return parsed.success ? changeTransform(id, (transform) => ({ ...transform, ...parsed.data }), group) : invalid(parsed.error);
      },
      setImageCrop(id, crop) {
        return actions.setImageEdits(id, { crop });
      },
      setImageMask(id, maskId) {
        return actions.setImageEdits(id, { mask: { id: maskId } });
      },
      setImageEdits(id, edits) {
        const { project } = get();
        const layer = project.images.find((image) => image.id === id);
        if (!layer) return missing("imageId", "The image layer does not exist.");
        const crop = edits.crop === undefined ? undefined : imageCropSchema.safeParse(edits.crop);
        if (crop && !crop.success) return invalid(crop.error);
        const cropped = crop?.success && !shallow(layer.transform.crop, crop.data)
          ? { ...layer.transform, crop: crop.data } : layer.transform;
        const flip = edits.flip === undefined ? undefined : imageFlipSchema.safeParse(edits.flip);
        if (flip && !flip.success) return invalid(flip.error);
        const flipped = flip?.success ? { ...cropped, x: flip.data.x ?? cropped.x, y: flip.data.y ?? cropped.y,
          flipped: flip.data.flipped ?? cropped.flipped } : cropped;
        const transform = shallow(layer.transform, flipped) ? layer.transform : flipped;
        const maskId = edits.mask ? edits.mask.id : layer.maskId;
        const effects = edits.bottomEffects === undefined ? undefined : bottomEffectsSchema.safeParse(edits.bottomEffects);
        if (effects && !effects.success) return invalid(effects.error);
        const bottomEffects = effects && !sameBottomEffects(layer.bottomEffects, effects.data) ? effects.data : layer.bottomEffects;
        if (layer.maskId === maskId && transform === layer.transform && bottomEffects === layer.bottomEffects) return NOOP;
        const unmasked = { id: layer.id, assetId: layer.assetId, transform, ...(bottomEffects && { bottomEffects }) };
        const replacement = maskId === undefined ? unmasked : { ...unmasked, maskId };
        const candidate = { ...project, images: project.images.map((image) => image === layer ? replacement : image) };
        const problem = assets?.checkRestore(candidate);
        if (problem) return { status: "history-error", message: problem };
        return commitProject(candidate);
      },
      resetImageTransform(id) {
        const template = currentTemplate();
        return template
          ? changeTransform(id, ({ crop, flipped }) => ({
            ...createDefaultImageTransform(template.dimensions, template.layout.imageAnchor), crop, flipped,
          }))
          : missing("templateId", "Choose a template to reset the image transform.");
      },
      setFontSize(field, size, group) {
        const { project } = get();
        if (!textFieldSchema.safeParse(field).success) return invalidField("field", "Choose a supported text field.");
        if (typeof size !== "number") return invalidField("size", "Enter a number for the font size.");
        const limits = currentTemplate()?.typography[field]?.fontSize;
        if (limits && !isEditableFontSize(limits, size)) {
          return invalidField("size", limits.step
            ? `Enter a whole-pixel font size from ${limits.min} to ${limits.max}.`
            : `Use a font size between ${limits.min} and ${limits.max}.`);
        }
        return commitProject({ ...project, typography: { ...project.typography, [field]: size } }, { group });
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
        const { project, ui } = get();
        const result = publishProject(parsed.data, { resetUi: true, history: emptyHistory, invalidate: true });
        return result.status === "applied" && get().project === project && get().ui === ui ? NOOP : result;
      },
      resetProject() {
        return publishProject(createInitialEditorDraft(catalog), { resetUi: true, invalidate: true });
      },
      finishHistoryTransaction(group) {
        const { history } = get();
        if (history.group?.key !== group) return NOOP;
        set({ history: freezeSnapshot(finishHistoryGroup(history, capacity)) });
        return APPLIED;
      },
      cancelHistoryTransaction(group) {
        const { history } = get();
        if (history.group?.key !== group) return NOOP;
        return restoreProject(history.group.before, { ...history, group: undefined });
      },
      undo: () => moveHistory("undo"),
      redo: () => moveHistory("redo"),
    };
    return { project: freezeSnapshot(initialProject), ui: initialUi(), history: emptyHistory, actions };
  });

  return {
    getState: api.getState,
    getInitialState: api.getInitialState,
    subscribe: api.subscribe,
    selectors: createEditorSelectors(catalog, teams, capacity),
    teams,
    getProjectEpoch: () => projectEpoch,
    parseProject(input) {
      const parsed = validateEditorDraft(input, catalog, teams);
      return parsed.success ? parsed.data : undefined;
    },
    attachHistoryAssets(policy) {
      assets = policy;
      return () => { if (assets === policy) assets = undefined; };
    },
  };
}
