import { getEffectiveImageLimits } from "../domain/cards/card-rules.mts";
import type { TemplateCatalog } from "../domain/cards/catalog.mts";
import { validateCompletedCard, validateEditorDraft } from "../domain/cards/editor-state.mts";
import {
  listCompatibleFrames, listSeries, listTemplatesByCardType, resolveImageLimits, resolveSelectedFrame, resolveTemplate,
} from "../domain/cards/registry.mts";
import { emptyTeamRegistry } from "../domain/cards/team-registry.mts";
import { DEFAULT_HISTORY_CAPACITY } from "./editor-history.mts";
import type { EditorStoreState } from "./editor-store.mts";

function memoize<Key, Value>(
  read: (key: Key) => Value,
  cache: {
    has(key: Key): boolean;
    get(key: Key): Value | undefined;
    set(key: Key, value: Value): void;
  } = new Map<Key, Value>(),
) {
  return (key: Key) => {
    if (cache.has(key)) return cache.get(key) as Value;
    const value = read(key);
    cache.set(key, value);
    return value;
  };
}

export function createEditorSelectors(catalog: TemplateCatalog, teams = emptyTeamRegistry, capacity = DEFAULT_HISTORY_CAPACITY) {
  const availableSeries = memoize((type: EditorStoreState["project"]["selection"]["cardType"]) =>
    type === null ? [] : listSeries(catalog, type));
  const availableTemplates = memoize((type: EditorStoreState["project"]["selection"]["cardType"]) =>
    type === null ? [] : listTemplatesByCardType(catalog, type).filter(({ archived }) => !archived));
  const compatibleFrames = memoize((id: string | null) => id === null ? [] : listCompatibleFrames(catalog, id));
  const templateLimits = memoize((id: string) => resolveImageLimits(catalog, id));
  const typeLimits = memoize(getEffectiveImageLimits);
  const draftValidation = memoize((project: EditorStoreState["project"]) => validateEditorDraft(project, catalog, teams), new WeakMap());
  const completedValidation = memoize((project: EditorStoreState["project"]) => validateCompletedCard(project, catalog, teams), new WeakMap());
  const noConflicts = [] as const;

  return {
    project: (state: EditorStoreState) => state.project,
    selection: (state: EditorStoreState) => state.project.selection,
    template: ({ project: { selection } }: EditorStoreState) =>
      selection.templateId === null ? undefined : resolveTemplate(catalog, selection.templateId),
    frame: ({ project: { selection } }: EditorStoreState) =>
      selection.templateId === null || selection.frameId === null
        ? undefined : resolveSelectedFrame(catalog, selection.templateId, selection.frameId),
    availableSeries: (state: EditorStoreState) => availableSeries(state.project.selection.cardType),
    availableTemplates: (state: EditorStoreState) => availableTemplates(state.project.selection.cardType),
    compatibleFrames: (state: EditorStoreState) => compatibleFrames(state.project.selection.templateId),
    imageLimits: ({ project: { selection } }: EditorStoreState) => {
      if (selection.templateId !== null) return templateLimits(selection.templateId);
      return selection.cardType === null ? undefined : typeLimits(selection.cardType);
    },
    player: (state: EditorStoreState) => state.project.player,
    team: (state: EditorStoreState) => state.project.team,
    teamEntry: (state: EditorStoreState) => teams.resolveSelection(state.project.team),
    images: (state: EditorStoreState) => state.project.images,
    activeImage: (state: EditorStoreState) => state.project.images.find(({ id }) => id === state.ui.selectedImageId),
    typography: (state: EditorStoreState) => state.project.typography,
    pendingConflicts: (state: EditorStoreState) => state.ui.pendingTransition?.conflicts ?? noConflicts,
    canUndo: ({ history }: EditorStoreState) => Boolean(history.group || history.past.length),
    canRedo: ({ history }: EditorStoreState) => !history.group && history.future.length > 0,
    undoCount: ({ history }: EditorStoreState) => Math.min(capacity, history.past.length + Number(Boolean(history.group))),
    redoCount: ({ history }: EditorStoreState) => history.group ? 0 : history.future.length,
    memoryReducedHistory: ({ history }: EditorStoreState) => history.memoryReduced,
    draftValidation: (state: EditorStoreState) => draftValidation(state.project),
    completedValidation: (state: EditorStoreState) => completedValidation(state.project),
    canExport: (state: EditorStoreState) => completedValidation(state.project).success,
  };
}

export type EditorSelectors = ReturnType<typeof createEditorSelectors>;
