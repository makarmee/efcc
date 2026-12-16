import type { CardDimensions } from "../cards/card-rules.mts";

export type BrushMode = "erase" | "restore";
export type BrushSettings = { size: number; hardness: number; opacity: number };
export type BrushPoint = { x: number; y: number };
export type MaskTile = CardDimensions & BrushPoint & { id: number };

type TileChange = { tile: MaskTile; before: Uint8Array; after?: Uint8Array };
type StrokeTile = { tile: MaskTile; before: Uint8Array; coverage: Uint8Array; changed: boolean };
type Stroke = { mode: BrushMode; brush: BrushSettings; last: BrushPoint; tiles: Map<number, StrokeTile> };
type HistoryStep = { undo: () => void; redo: () => void; bytes: number };

export const MASK_TILE_SIDE = 64;
const MAX_HISTORY_BYTES = 24 * 1024 * 1024;
const MAX_HISTORY_STEPS = 25;

export function createBrushMask({ width, height }: CardDimensions, initial?: Uint8Array<ArrayBuffer>) {
  const alpha = initial ?? new Uint8Array(width * height);
  const columns = Math.ceil(width / MASK_TILE_SIDE);
  const rows = Math.ceil(height / MASK_TILE_SIDE);
  const tiles = Array.from({ length: columns * rows }, (_, id): MaskTile => {
    const x = (id % columns) * MASK_TILE_SIDE;
    const y = Math.floor(id / columns) * MASK_TILE_SIDE;
    return { id, x, y, width: Math.min(MASK_TILE_SIDE, width - x), height: Math.min(MASK_TILE_SIDE, height - y) };
  });
  const dirty = new Set<MaskTile>(initial ? tiles : []);
  let active: Stroke | undefined;
  let history: HistoryStep[] = [];
  let cursor = 0;
  let revision: symbol | undefined;

  function copy(tile: MaskTile) {
    const data = new Uint8Array(tile.width * tile.height);
    for (let y = 0; y < tile.height; y++) {
      const offset = (tile.y + y) * width + tile.x;
      data.set(alpha.subarray(offset, offset + tile.width), y * tile.width);
    }
    return data;
  }

  function write(tile: MaskTile, data?: Uint8Array) {
    for (let y = 0; y < tile.height; y++) {
      const offset = (tile.y + y) * width + tile.x;
      if (data) alpha.set(data.subarray(y * tile.width, (y + 1) * tile.width), offset);
      else alpha.fill(0, offset, offset + tile.width);
    }
    dirty.add(tile);
  }

  function record(step: HistoryStep) {
    history = history.slice(0, cursor);
    history.push(step);
    let bytes = history.reduce((sum, step) => sum + step.bytes, 0);
    while (history.length > MAX_HISTORY_STEPS || bytes > MAX_HISTORY_BYTES) bytes -= history.shift()!.bytes;
    cursor = history.length;
  }

  function recordTiles(changes: TileChange[]) {
    if (!changes.length) return;
    const previous = revision;
    const next = Symbol();
    revision = next;
    record({
      bytes: changes.reduce((sum, change) => sum + change.before.length + (change.after?.length ?? 0), 0),
      undo: () => {
        for (const { tile, before } of changes) write(tile, before);
        revision = previous;
      },
      redo: () => {
        for (const { tile, after } of changes) write(tile, after);
        revision = next;
      },
    });
  }

  function segment(stroke: Stroke, from: BrushPoint, to: BrushPoint) {
    const radius = stroke.brush.size / 2;
    const outer = radius + 0.5;
    const outerSquared = outer * outer;
    const spread = Math.max(1, outer - radius * stroke.brush.hardness / 100);
    const left = Math.max(0, Math.floor(Math.min(from.x, to.x) - outer));
    const right = Math.min(width - 1, Math.floor(Math.max(from.x, to.x) + outer));
    const top = Math.max(0, Math.floor(Math.min(from.y, to.y) - outer));
    const bottom = Math.min(height - 1, Math.floor(Math.max(from.y, to.y) + outer));
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const squaredLength = dx * dx + dy * dy;
    const opacity = stroke.brush.opacity / 100;
    for (let row = Math.floor(top / MASK_TILE_SIDE); row <= Math.floor(bottom / MASK_TILE_SIDE); row++) {
      for (let column = Math.floor(left / MASK_TILE_SIDE); column <= Math.floor(right / MASK_TILE_SIDE); column++) {
        const tile = tiles[row * columns + column];
        let change = stroke.tiles.get(tile.id);
        for (let y = Math.max(top, tile.y); y <= Math.min(bottom, tile.y + tile.height - 1); y++) {
          for (let x = Math.max(left, tile.x); x <= Math.min(right, tile.x + tile.width - 1); x++) {
            const px = x + 0.5 - from.x;
            const py = y + 0.5 - from.y;
            const amount = squaredLength ? Math.max(0, Math.min(1, (px * dx + py * dy) / squaredLength)) : 0;
            const distanceSquared = (px - dx * amount) ** 2 + (py - dy * amount) ** 2;
            if (distanceSquared >= outerSquared) continue;
            const coverage = Math.round(255 * Math.min(1, (outer - Math.sqrt(distanceSquared)) / spread));
            if (!coverage) continue;
            if (!change) {
              const before = copy(tile);
              change = { tile, before, coverage: new Uint8Array(before.length), changed: false };
              stroke.tiles.set(tile.id, change);
            }
            const index = (y - tile.y) * tile.width + x - tile.x;
            if (coverage <= change.coverage[index]) continue;
            change.coverage[index] = coverage;
            const target = stroke.mode === "erase" ? 255 : 0;
            const before = change.before[index];
            // Work from the stroke's initial alpha so overlap and input event rate cannot build opacity.
            const next = Math.round(before + (target - before) * opacity * coverage / 255);
            const offset = y * width + x;
            if (next !== alpha[offset]) {
              alpha[offset] = next;
              change.changed = true;
              dirty.add(tile);
            }
          }
        }
      }
    }
  }

  function extend(point: BrushPoint) {
    if (!active) return;
    const from = active.last;
    const dx = point.x - from.x;
    const dy = point.y - from.y;
    if (dx === 0 && dy === 0) return;
    // Split long sweeps so diagonal movements only visit pixels near the brush.
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / Math.max(8, active.brush.size / 2)));
    let start = from;
    for (let step = 1; step <= steps; step++) {
      const end = { x: from.x + dx * step / steps, y: from.y + dy * step / steps };
      segment(active, start, end);
      start = end;
    }
    active.last = point;
  }

  return {
    alpha,
    takeDirty() {
      const changed = [...dirty];
      dirty.clear();
      return changed;
    },
    get canUndo() { return cursor > 0; },
    get canRedo() { return cursor < history.length; },
    get modified() { return revision !== undefined; },
    begin(point: BrushPoint, mode: BrushMode, brush: BrushSettings) {
      active = { mode, brush: { ...brush }, last: point, tiles: new Map() };
      segment(active, point, point);
    },
    extend,
    finish(cancel = false) {
      if (!active) return;
      const changes: TileChange[] = [];
      for (const { tile, before, changed } of active.tiles.values()) {
        if (!changed) continue;
        if (cancel) write(tile, before);
        else changes.push({ tile, before, after: copy(tile) });
      }
      active = undefined;
      recordTiles(changes);
    },
    undo() {
      if (active || cursor === 0) return;
      history[--cursor].undo();
    },
    redo() {
      if (active || cursor === history.length) return;
      history[cursor++].redo();
    },
    reset() {
      if (active) return;
      const changes: TileChange[] = [];
      for (const tile of tiles) {
        const before = copy(tile);
        if (!before.some(Boolean)) continue;
        write(tile);
        changes.push({ tile, before });
      }
      recordTiles(changes);
    },
    recordEdit(undo: () => void, redo: () => void) {
      if (!active) record({ undo, redo, bytes: 0 });
    },
  };
}
