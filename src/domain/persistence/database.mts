import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { EditorState } from "../cards/editor-state.mts";
import {
  ACTIVE_PROJECT, assetIds, assetRecordSchema, DATABASE_NAME, DATABASE_VERSION,
  decodeProjectRecord, PersistenceError, RECORD_VERSION, recordRevision, sameRevision,
  type AssetRecord, type ProjectRecord, type Revision,
} from "./records.mts";

interface ProjectDatabase extends DBSchema {
  projects: { key: typeof ACTIVE_PROJECT; value: unknown };
  assets: { key: string; value: unknown };
}

export type WriteProject = {
  snapshot: EditorState;
  assets: readonly AssetRecord[];
  expected: Revision;
  replace: boolean;
};
export type ReadProject = {
  revision: Revision;
  record?: ProjectRecord;
  assets: readonly [string, unknown][];
  problem?: PersistenceError;
};

export type ProjectStorage = {
  read(parse: (input: unknown) => EditorState | undefined): Promise<ReadProject>;
  write(input: WriteProject): Promise<ProjectRecord>;
  close(): void;
};

function sameAsset(raw: unknown, original: AssetRecord) {
  const result = assetRecordSchema.safeParse(raw);
  if (!result.success) return false;
  const saved = result.data;
  return saved.id === original.id && saved.name === original.name && saved.mimeType === original.mimeType
    && ("sourceId" in saved ? saved.sourceId : undefined) === ("sourceId" in original ? original.sourceId : undefined)
    && saved.blob.size === original.blob.size && saved.blob.type === original.blob.type
    && saved.dimensions.width === original.dimensions.width && saved.dimensions.height === original.dimensions.height;
}

function makeStorage(db: IDBPDatabase<ProjectDatabase>): ProjectStorage {
  return {
    async read(parse) {
      const tx = db.transaction(["projects", "assets"]);
      void tx.done.catch(() => {});
      const projects = tx.objectStore("projects");
      const [raw, key] = await Promise.all([projects.get(ACTIVE_PROJECT), projects.getKey(ACTIVE_PROJECT)]);
      const revision = recordRevision(raw, key !== undefined);
      let record: ProjectRecord | undefined;
      let problem: PersistenceError | undefined;
      if (revision) {
        try {
          record = decodeProjectRecord(raw, parse);
        } catch (error) {
          if (!(error instanceof PersistenceError)) throw error;
          problem = error;
        }
      }
      const assets = record && await Promise.all(assetIds(record.snapshot).map(async (id): Promise<[string, unknown]> =>
        [id, await tx.objectStore("assets").get(id)]));
      await tx.done;
      return { revision, record, assets: assets ?? [], problem };
    },
    async write({ snapshot, assets, expected, replace }) {
      const required = new Set(assetIds(snapshot));
      const sources = new Map(assets.map((asset) => [asset.id, asset]));
      if (assets.length !== sources.size || required.size !== sources.size || [...required].some((id) => !sources.has(id))) {
        throw new PersistenceError("invalid", "The card contains a player image or mask whose asset is unavailable.");
      }
      const commitId = Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) => part.toString(16).padStart(8, "0")).join("");
      const tx = db.transaction(["projects", "assets"], "readwrite");
      const done = tx.done;
      const pending: Promise<unknown>[] = [done];
      void done.catch(() => {});
      try {
        const projects = tx.objectStore("projects");
        const images = tx.objectStore("assets");
        const [raw, key] = await Promise.all([projects.get(ACTIVE_PROJECT), projects.getKey(ACTIVE_PROJECT)]);
        const current = recordRevision(raw, key !== undefined);
        if (!sameRevision(expected, current)) {
          throw new PersistenceError("conflict", "Another tab changed the saved card. Your edits are still in this tab.", current);
        }
        const revision = (current?.revision ?? 0) + 1;
        if (!Number.isSafeInteger(revision)) throw new Error("The save revision limit was reached.");
        const keys = await images.getAllKeys();
        const saved = replace ? [] : await Promise.all(assets.map((asset) => images.get(asset.id)));
        const record: ProjectRecord = { id: ACTIVE_PROJECT, version: RECORD_VERSION, revision, commitId, savedAt: Date.now(), snapshot };
        for (const [index, asset] of assets.entries()) {
          if (!sameAsset(saved[index], asset)) pending.push(images.put(asset, asset.id));
        }
        for (const id of keys) {
          if (!required.has(id)) pending.push(images.delete(id));
        }
        pending.push(projects.put(record, ACTIVE_PROJECT));
        await Promise.all(pending);
        return record;
      } catch (error) {
        try { tx.abort(); } catch { /* The transaction may already have aborted. */ }
        await Promise.allSettled(pending);
        throw error;
      }
    },
    close: () => db.close(),
  };
}

export function openProjectStorage(disconnected: (message: string) => void): Promise<ProjectStorage> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(new PersistenceError("unavailable", "IndexedDB is unavailable in this browser."));
  }
  return new Promise((resolve, reject) => {
    let blocked = false;
    let connection: IDBPDatabase<ProjectDatabase> | undefined;
    openDB<ProjectDatabase>(DATABASE_NAME, DATABASE_VERSION, {
      upgrade(db, oldVersion) {
        if (oldVersion < 1) {
          db.createObjectStore("projects");
          db.createObjectStore("assets");
        }
      },
      blocked() {
        blocked = true;
        reject(new PersistenceError("unavailable", "Close other EFCC tabs to finish the local database upgrade, then retry."));
      },
      blocking() {
        connection?.close();
        disconnected("The local database changed in another tab. Retry to reconnect.");
      },
      terminated() {
        disconnected("The browser closed the local database. Retry to reconnect.");
      },
    }).then((db) => {
      connection = db;
      if (blocked) db.close();
      else resolve(makeStorage(db));
    }, reject);
  });
}
