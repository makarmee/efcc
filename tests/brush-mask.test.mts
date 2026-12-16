import assert from "node:assert/strict";
import { test } from "node:test";
import { encodeAlphaMask, readAlphaMask } from "../src/domain/images/alpha-mask.mts";
import { createBrushMask } from "../src/domain/images/brush-mask.mts";

test("brush sweeps bridge fast pointer movement with consistent coverage and opacity", () => {
  const dimensions = { width: 200, height: 20 };
  const brush = { size: 10, hardness: 100, opacity: 50 };
  const mask = createBrushMask(dimensions);
  const at = (x: number, y: number) => mask.alpha[y * dimensions.width + x];
  mask.begin({ x: 3.5, y: 9.5 }, "erase", brush);
  mask.extend({ x: 190.5, y: 9.5 });
  mask.extend({ x: 3.5, y: 9.5 });
  mask.finish();
  for (let x = 3; x <= 190; x++) assert.equal(at(x, 9), 128);
  assert.equal(at(90, 3), 0);
  mask.undo();
  assert.equal(at(90, 9), 0);
  mask.redo();
  assert.equal(at(90, 9), 128);

  mask.begin({ x: 90.5, y: 9.5 }, "restore", { ...brush, opacity: 100, hardness: 0 });
  mask.finish();
  assert.equal(at(90, 9), 0);
  assert.ok(at(93, 9) > 0 && at(93, 9) < 128);
  assert.equal(at(100, 9), 128);
  mask.undo();
  assert.equal(at(90, 9), 128);
  mask.reset();
  assert.ok(mask.alpha.every((value) => value === 0));
  assert.equal(mask.canRedo, false);
  mask.undo();
  assert.equal(at(90, 9), 128);
});

test("cancelled strokes restore the mask and a saved mask round-trips exactly", async () => {
  const dimensions = { width: 72, height: 40 };
  const mask = createBrushMask(dimensions);
  const before = mask.alpha.slice();
  const brush = { size: 22, hardness: 25, opacity: 72 };
  mask.begin({ x: 30.5, y: 20.5 }, "erase", brush);
  mask.extend({ x: 68.5, y: 30.5 });
  mask.finish(true);
  assert.deepEqual(mask.alpha, before);
  assert.equal(mask.canUndo, false);
  mask.begin({ x: 30.5, y: 20.5 }, "erase", brush);
  mask.finish();
  const blob = await encodeAlphaMask(mask.alpha);
  await assert.rejects(readAlphaMask(blob, { width: 2, height: 1 }, () => {}), /corrupted/);
  const restored = new Uint8Array(mask.alpha.length);
  await readAlphaMask(blob, dimensions, (bytes, offset) => restored.set(bytes, offset));
  assert.deepEqual(restored, mask.alpha);
});

test("reset all restores brush, AI and draft edits in one undo step", () => {
  const brush = new Uint8Array([0, 64, 0, 128]);
  const ai = new Uint8Array([255, 0, 128, 0]);
  const mask = createBrushMask({ width: 2, height: 2 }, brush.slice(), ai);
  let flipped = true;
  mask.resetAll(() => { flipped = true; }, () => { flipped = false; });
  assert.deepEqual(mask.alpha, new Uint8Array(4));
  assert.equal(mask.ai, undefined);
  assert.equal(flipped, false);
  mask.undo();
  assert.deepEqual(mask.alpha, brush);
  assert.equal(mask.ai, ai);
  assert.equal(flipped, true);
  assert.equal(mask.canUndo, false);
  mask.redo();
  assert.equal(mask.ai, undefined);
  assert.equal(flipped, false);
});
