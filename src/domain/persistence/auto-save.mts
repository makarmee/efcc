import type { EditorStore } from "../../stores/editor-store.mts";
import type { EditorImageRuntime } from "../images/editor-image-runtime.mts";
import { openProjectStorage, type ProjectStorage } from "./database.mts";
import { decodeAssetRecord, PersistenceError, sameRevision, type Revision } from "./records.mts";

export const SAVE_DELAY = 750;
export const MAX_SAVE_WAIT = 3000;

export type SaveStatus = Readonly<{
  kind: "restoring" | "ready" | "dirty" | "saving" | "saved" | "unavailable" | "failed" | "recovery" | "conflict";
  message?: string;
  savedAt?: number;
}>;
const initialStatus: SaveStatus = { kind: "restoring" };
type OpenStorage = typeof openProjectStorage;
const clock = {
  now: () => Date.now(),
  later: (task: () => void, delay: number) => setTimeout(task, delay),
  cancel: (timer: ReturnType<typeof setTimeout>) => clearTimeout(timer),
};

function failureMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.name === "QuotaExceededError") {
    return "Browser storage is full. Free some space, then retry.";
  }
  if (error instanceof Error && error.name === "VersionError") {
    return "The local database uses a newer format. Open it with a matching version of EFCC.";
  }
  return error instanceof PersistenceError ? error.message : fallback;
}

export function createAutoSave(
  store: EditorStore,
  runtime: Pick<EditorImageRuntime, "acquireSave" | "restoreSavedProject">,
  dependencies: {
    open?: OpenStorage;
    time?: typeof clock;
    onRestoreSnapshot?: (snapshot: unknown) => void;
    prepareProject?: (snapshot: unknown) => Promise<void> | undefined;
  } = {},
) {
  const open = dependencies.open ?? openProjectStorage;
  const time = dependencies.time ?? clock;
  const initial = store.getInitialState().project;
  const initialText = JSON.stringify(initial);
  const listeners = new Set<() => void>();
  let status = initialStatus;
  let storage: ProjectStorage | undefined;
  let opening: Promise<ProjectStorage> | undefined;
  let connection = 0;
  let activation = 0;
  let startAttempt = 0;
  let active = false;
  let disposed = false;
  let enabled = false;
  let baselineKnown = false;
  let restoring = false;
  let revision: Revision = null;
  let recoveryRevision: Revision = null;
  let replace = false;
  let savedText = initialText;
  let savedAt: number | undefined;
  let running: Promise<void> | undefined;
  let flushRequested = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let firstDirty: number | undefined;
  let lastChange = 0;

  function publish(next: SaveStatus) {
    if (status.kind === next.kind && status.message === next.message && status.savedAt === next.savedAt) return;
    status = next;
    if (!disposed) for (const listener of listeners) listener();
  }

  function clearTimer() {
    if (timer !== undefined) time.cancel(timer);
    timer = undefined;
  }

  function closeStorage() {
    connection++;
    storage?.close();
    storage = undefined;
    opening = undefined;
  }

  function disconnected(epoch: number, message: string) {
    if (epoch !== connection) return;
    closeStorage();
    startAttempt++;
    restoring = false;
    enabled = false;
    clearTimer();
    publish({ kind: "unavailable", message });
  }

  function getStorage() {
    if (storage) return Promise.resolve(storage);
    if (!opening) {
      const epoch = ++connection;
      opening = open((message) => disconnected(epoch, message)).then((db) => {
        if (epoch !== connection) {
          db.close();
          throw new PersistenceError("unavailable", "The database connection changed. Retry to reconnect.");
        }
        storage = db;
        return db;
      }).finally(() => { if (epoch === connection) opening = undefined; });
    }
    return opening;
  }

  function settled() {
    publish(savedAt === undefined ? { kind: "ready" } : { kind: "saved", savedAt });
  }

  function schedule() {
    clearTimer();
    if (!active || !enabled || running || firstDirty === undefined) return;
    const deadline = Math.min(firstDirty + MAX_SAVE_WAIT, lastChange + SAVE_DELAY);
    timer = time.later(() => { void flush(); }, Math.max(0, deadline - time.now()));
  }

  function changed() {
    if (!enabled) return;
    lastChange = time.now();
    firstDirty ??= lastChange;
    if (!running) publish({ kind: "dirty" });
    schedule();
  }

  function protect(kind: "recovery" | "conflict", message: string, latest: Revision) {
    enabled = false;
    recoveryRevision = latest;
    clearTimer();
    publish({ kind, message });
  }

  async function restore() {
    if (!active || restoring) return;
    restoring = true;
    const attempt = ++startAttempt;
    const owner = activation;
    const epoch = store.getProjectEpoch();
    const current = () => active && owner === activation && attempt === startAttempt;
    publish(initialStatus);
    let read: Awaited<ReturnType<ProjectStorage["read"]>> | undefined;
    try {
      const db = await getStorage();
      if (!current()) return;
      let unrecognized: unknown;
      read = await db.read((snapshot) => {
        if (current() && store.getState().project === initial && store.getProjectEpoch() === epoch) {
          dependencies.onRestoreSnapshot?.(snapshot);
        }
        const project = store.parseProject(snapshot);
        if (!project) unrecognized = snapshot;
        return project;
      });
      if (!current()) return;
      if (read.problem && unrecognized !== undefined) {
        const preparation = dependencies.prepareProject?.(unrecognized);
        if (preparation) {
          // Let the IndexedDB transaction close before loading a deferred catalog.
          await preparation;
          if (!current()) return;
          read = await db.read(store.parseProject);
          if (!current()) return;
        }
      }
      if (read.problem) throw read.problem;
      if (read.record) {
        if (store.getState().project !== initial || store.getProjectEpoch() !== epoch) {
          protect("conflict", "A saved card exists. Your edits are still in this tab.", read.revision);
          return;
        }
        const assets = read.assets.map(([id, value]) => decodeAssetRecord(id, value));
        const restored = await runtime.restoreSavedProject(read.record.snapshot, assets,
          () => current() && store.getState().project === initial && store.getProjectEpoch() === epoch);
        if (!current()) return;
        if (!restored) {
          protect("conflict", "The card changed while the local copy was loading. Your current edits were kept.", read.revision);
          return;
        }
        savedAt = read.record.savedAt;
        savedText = JSON.stringify(store.getState().project);
      }
      revision = read.revision;
      baselineKnown = true;
      enabled = true;
      settled();
      if (JSON.stringify(store.getState().project) !== savedText) changed();
    } catch (error) {
      if (!current()) return;
      if (read) protect("recovery", failureMessage(error, error instanceof Error ? error.message : "The saved card could not be restored."), read.revision);
      else publish({ kind: "unavailable", message: failureMessage(error, "Local storage is unavailable. You can keep editing in this tab.") });
    } finally {
      if (attempt === startAttempt) restoring = false;
    }
  }

  async function retryConnection() {
    if (replace || JSON.stringify(store.getState().project) !== savedText) {
      enabled = true;
      return flush();
    }
    restoring = true;
    const attempt = ++startAttempt;
    const owner = activation;
    const current = () => active && owner === activation && attempt === startAttempt;
    try {
      const db = await getStorage();
      const read = await db.read(store.parseProject);
      if (!current()) return;
      if (!sameRevision(read.revision, revision) || read.problem) {
        protect("conflict", "The saved card changed. Your current card is still in this tab.", read.revision);
      } else {
        enabled = true;
        settled();
        if (JSON.stringify(store.getState().project) !== savedText) changed();
      }
    } catch (error) {
      if (current()) {
        publish({ kind: "unavailable", message: failureMessage(error, "Local storage is unavailable. You can keep editing in this tab.") });
      }
    } finally {
      if (attempt === startAttempt) restoring = false;
    }
  }

  function flush(forceWhenFree = false): Promise<void> {
    clearTimer();
    if (!enabled || disposed) return Promise.resolve();
    if (running) {
      flushRequested ||= forceWhenFree;
      return running;
    }
    const snapshot = store.getState().project;
    const text = JSON.stringify(snapshot);
    firstDirty = undefined;
    if (!replace && text === savedText) {
      settled();
      return Promise.resolve();
    }
    let lease: ReturnType<EditorImageRuntime["acquireSave"]>;
    try {
      lease = runtime.acquireSave(snapshot);
    } catch (error) {
      enabled = false;
      publish({ kind: "failed", message: error instanceof Error ? error.message : "The originals could not be prepared for saving." });
      return Promise.resolve();
    }

    publish({ kind: "saving" });
    running = getStorage().then((db) => db.write({ snapshot, assets: lease.assets, expected: revision, replace }))
      .then((record) => {
        revision = { revision: record.revision, commitId: record.commitId };
        savedAt = record.savedAt;
        savedText = text;
        replace = false;
        if (enabled) {
          if (JSON.stringify(store.getState().project) === savedText) {
            firstDirty = undefined;
            settled();
          } else {
            publish({ kind: "dirty" });
          }
        }
      }).catch((error) => {
        if (error instanceof PersistenceError && error.kind === "conflict") {
          protect("conflict", error.message, error.latest ?? null);
        } else if (enabled) {
          if (error instanceof Error && error.name === "InvalidStateError") closeStorage();
          enabled = false;
          publish({ kind: "failed", message: failureMessage(error, "The local save failed. Your edits are still in this tab.") });
        }
      }).finally(() => {
        lease.release();
        running = undefined;
        const immediately = flushRequested;
        flushRequested = false;
        if (disposed) closeStorage();
        else if (immediately && enabled && firstDirty !== undefined) void flush(true);
        else schedule();
      });
    return running;
  }

  return {
    connect() {
      active = true;
      disposed = false;
      activation++;
      const unsubscribe = store.subscribe((state, previous) => {
        if (state.project !== previous.project) changed();
      });
      if (status.kind === "restoring") void restore();
      else schedule();
      return (keepSession = false) => {
        void flush(true);
        active = false;
        activation++;
        startAttempt++;
        restoring = false;
        unsubscribe();
        clearTimer();
        if (!keepSession) {
          disposed = true;
          if (!running) closeStorage();
        }
      };
    },
    flush: () => flush(true),
    async flushBeforeLeaving() {
      const hasPendingChanges = () => replace || JSON.stringify(store.getState().project) !== savedText;
      while (enabled && !disposed && (running || hasPendingChanges())) await flush(true);
      return !hasPendingChanges();
    },
    retry() {
      if (!active || running || restoring) return;
      if (!baselineKnown || status.kind === "recovery" || status.kind === "conflict") void restore();
      else void retryConnection();
    },
    replaceSaved() {
      if (!active || running || restoring || (status.kind !== "recovery" && status.kind !== "conflict")) return;
      revision = recoveryRevision;
      baselineKnown = true;
      enabled = true;
      replace = true;
      void flush();
    },
    getStatus: () => status,
    getInitialStatus: () => initialStatus,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}

export type AutoSave = ReturnType<typeof createAutoSave>;
