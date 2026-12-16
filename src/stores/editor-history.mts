import { shallow } from "zustand/vanilla/shallow";
import type { EditorState } from "../domain/cards/editor-state.mts";
import { imageAssetIds, sameBottomEffects } from "../domain/cards/player-image.mts";

export const DEFAULT_HISTORY_CAPACITY = 50;
export type HistoryGroup = symbol;
export type EditorHistory = Readonly<{
  past: readonly EditorState[];
  future: readonly EditorState[];
  group?: Readonly<{ key: HistoryGroup; before: EditorState }>;
  memoryReduced: boolean;
}>;
export type HistoryAssetPolicy = {
  maxEncodedBytes: number;
  sizeOf(id: string): number | undefined;
  pinnedIds?(): Iterable<string>;
  checkRestore(project: EditorState): string | undefined;
};

export const emptyHistory: EditorHistory = Object.freeze({
  past: Object.freeze([]), future: Object.freeze([]), memoryReduced: false,
});

export function freezeSnapshot<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    for (const entry of Object.values(value)) freezeSnapshot(entry);
    Object.freeze(value);
  }
  return value;
}

export function sameImageLayers(previous: EditorState["images"], next: EditorState["images"]) {
  return previous === next || (previous.length === next.length && previous.every((image, index) => {
    const other = next[index];
    if (image === other) return true;
    const { crop, ...transform } = other.transform;
    return image.id === other.id && image.assetId === other.assetId && image.maskId === other.maskId
      && sameBottomEffects(image.bottomEffects, other.bottomEffects)
      && shallow(image.transform.crop, crop)
      && shallow(image.transform, { ...transform, crop: image.transform.crop });
  }));
}

function sameProject(first: EditorState, second: EditorState) {
  return shallow(first.selection, second.selection) && shallow(first.player, second.player)
    && shallow(first.team, second.team) && shallow(first.typography, second.typography)
    && sameImageLayers(first.images, second.images);
}

function appendPast(past: EditorHistory["past"], project: EditorState, capacity: number) {
  const first = Math.max(0, past.length + 1 - capacity);
  return [...past.slice(first), project];
}

export function finishHistoryGroup(history: EditorHistory, capacity: number): EditorHistory {
  if (!history.group) return history;
  return { ...history, past: appendPast(history.past, history.group.before, capacity), future: [], group: undefined };
}

export function recordProject(history: EditorHistory, before: EditorState, next: EditorState, capacity: number, key?: HistoryGroup): EditorHistory {
  if (key !== undefined && history.group?.key === key) {
    return sameProject(history.group.before, next) ? { ...history, group: undefined } : history;
  }
  const closed = finishHistoryGroup(history, capacity);
  return key === undefined
    ? { ...closed, past: appendPast(closed.past, before, capacity), future: [] }
    : { ...closed, group: { key, before } };
}

export function getHistoryAssetIds({ past, future, group }: EditorHistory) {
  const ids = new Set<string>();
  for (const project of [...past, ...future, ...(group ? [group.before] : [])]) {
    for (const id of imageAssetIds(project.images)) ids.add(id);
  }
  return ids;
}

export function fitHistoryAssets(history: EditorHistory, project: EditorState, policy?: HistoryAssetPolicy): EditorHistory | undefined {
  if (!policy) return history;
  const sizes = new Map<string, { bytes: number; owners: number }>();
  let total = 0;
  function retain(assetId: string) {
    const entry = sizes.get(assetId);
    if (entry) entry.owners++;
    else {
      const bytes = policy?.sizeOf(assetId) ?? 0;
      sizes.set(assetId, { bytes, owners: 1 });
      total += bytes;
    }
  }
  function account(snapshot: EditorState) {
    for (const id of imageAssetIds(snapshot.images)) retain(id);
  }
  function discard(snapshot: EditorState) {
    for (const id of imageAssetIds(snapshot.images)) {
      const entry = sizes.get(id);
      if (entry && --entry.owners === 0) total -= entry.bytes;
    }
  }
  account(project);
  for (const id of policy.pinnedIds?.() ?? []) retain(id);
  if (history.group) account(history.group.before);
  if (total > policy.maxEncodedBytes) return undefined;
  for (const past of history.past) account(past);
  for (const future of history.future) account(future);
  if (total <= policy.maxEncodedBytes) return history;

  const past = [...history.past];
  const future = [...history.future];
  // A provisional group hides the redo branch. Reclaim its farthest entries first.
  let snapshot = future.pop() ?? past.shift();
  while (snapshot) {
    discard(snapshot);
    if (total <= policy.maxEncodedBytes) break;
    snapshot = future.pop() ?? past.shift();
  }
  return { ...history, past, future, memoryReduced: true };
}
