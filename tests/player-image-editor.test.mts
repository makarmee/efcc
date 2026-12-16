import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { crc32, deflateSync } from "node:zlib";
import { templateCatalogSchema } from "../src/domain/cards/catalog.mts";
import { developmentCatalog } from "../src/domain/cards/fixtures/development-catalog.mts";
import { bottomEffectsSchema, createDefaultImageTransform, defaultBottomEffects, fullImageCrop, imageCropSchema } from "../src/domain/cards/player-image.mts";
import { ALPHA_MASK_MIME_TYPE, encodeAlphaMask, readAlphaMask } from "../src/domain/images/alpha-mask.mts";
import type { ImageResource } from "../src/domain/images/browser-image.mts";
import { bottomMaskImage, changeCutShape, getBottomCutArc, getBottomLimit, getCutRadii, getEditableCutGeometry,
  updateBottomPosition, updateCutGeometry, withCutGeometry } from "../src/domain/images/bottom-effects.mts";
import { adjustCrop, getCropShape } from "../src/domain/images/crop-geometry.mts";
import { createEditorImageRuntime } from "../src/domain/images/editor-image-runtime.mts";
import {
  cropFromEdges, fitPlayerImage, getCropEdges, getImageBoundsOffset, getOriginalImagePosition,
  getPlayerImageGeometry, getVisibleHitRects, getVisibleImagePosition, parseTransformNumber,
} from "../src/domain/images/image-geometry.mts";
import { inspectPlayerImage } from "../src/domain/images/player-image-file.mts";
import { MAX_PNG_BYTES, PLAYER_PNG_LIMITS, readPngDimensions, validatePngChunks, validatePngRaster, validatePngSize } from "../src/domain/images/png.mts";
import { assetIds, decodeAssetRecord } from "../src/domain/persistence/records.mts";
import { createEditorStore } from "../src/stores/editor-store.mts";

const catalog = templateCatalogSchema.parse(developmentCatalog);

function chunk(name: string, contents = Buffer.alloc(0)) {
  const body = Buffer.concat([Buffer.from(name), contents]);
  const length = Buffer.alloc(4);
  const checksum = Buffer.alloc(4);
  length.writeUInt32BE(contents.length);
  checksum.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, checksum]);
}

function png(width = 1, height = 1, extra = Buffer.alloc(0), alpha = 128) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  return Uint8Array.from(Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", header),
    extra, chunk("IDAT", deflateSync(Buffer.from([0, 128, 32, 60, alpha]))), chunk("IEND"),
  ])).buffer;
}

test("the shared PNG check verifies signature, header, chunk checksums and final data", () => {
  const good = png();
  assert.deepEqual(readPngDimensions(good), { width: 1, height: 1 });
  assert.doesNotThrow(() => validatePngChunks(good));
  assert.throws(() => readPngDimensions(new ArrayBuffer(33)), /valid PNG/);
  const broken = new Uint8Array(good.slice(0));
  broken[45] ^= 1;
  assert.throws(() => validatePngChunks(broken.buffer), /corrupted/);
  assert.throws(() => validatePngChunks(good.slice(0, -1)), /corrupted/);
  assert.throws(() => validatePngChunks(png(1, 1, chunk("acTL", Buffer.alloc(8))), true), /Animated PNGs/);
});

test("file bytes and decoded PNG dimensions have independent limits", () => {
  assert.doesNotThrow(() => validatePngSize(MAX_PNG_BYTES));
  assert.throws(() => validatePngSize(MAX_PNG_BYTES + 1), /10 MB/);
  assert.throws(() => readPngDimensions(png(9_000, 1), PLAYER_PNG_LIMITS), /4,096 px/);
  assert.throws(() => readPngDimensions(png(3_000, 3_000), PLAYER_PNG_LIMITS), /8,000,000/);
  assert.throws(() => readPngDimensions(png(0, 1), PLAYER_PNG_LIMITS), /invalid image header/);
  assert.deepEqual(readPngDimensions(png(4_096, 1_600), PLAYER_PNG_LIMITS), { width: 4096, height: 1600 });
});

test("CRC-valid IDAT chunks still need one complete zlib raster with valid filters", async () => {
  const header = Buffer.from(png().slice(0, 33));
  const compressed = deflateSync(Buffer.alloc(5));
  const badAdler = Buffer.from(compressed);
  badAdler[badAdler.length - 1] ^= 1;
  for (const payload of [
    Buffer.from([0, 1, 2, 3, 4]),
    badAdler,
    compressed.subarray(0, -1),
    deflateSync(Buffer.alloc(4)),
    deflateSync(Buffer.alloc(5, 5)),
    deflateSync(Buffer.alloc(4 * 1024 * 1024)),
  ]) {
    const file = Uint8Array.from(Buffer.concat([header, chunk("IDAT", payload), chunk("IEND")])).buffer;
    assert.doesNotThrow(() => validatePngChunks(file));
    await assert.rejects(validatePngRaster(file), /corrupted/);
  }
  const split = Uint8Array.from(Buffer.concat([
    header, chunk("IDAT"), chunk("IDAT", compressed.subarray(0, 1)),
    chunk("IDAT"), chunk("IDAT", compressed.subarray(1)), chunk("IEND"),
  ])).buffer;
  assert.deepEqual(await validatePngRaster(split), { width: 1, height: 1 });
});

test("raster validation accounts for packed scanlines, 16-bit samples, and Adam7 passes", async () => {
  for (const [width, height, depth, color, interlace, rasterBytes] of [
    [9, 2, 1, 0, 0, 6],
    [2, 2, 16, 6, 0, 34],
    [3, 3, 8, 6, 1, 42],
  ]) {
    const prefix = Buffer.from(png().slice(0, 8));
    const header = Buffer.alloc(13);
    header.writeUInt32BE(width);
    header.writeUInt32BE(height, 4);
    header[8] = depth;
    header[9] = color;
    header[12] = interlace;
    const file = Uint8Array.from(Buffer.concat([
      prefix, chunk("IHDR", header), chunk("IDAT", deflateSync(Buffer.alloc(rasterBytes))), chunk("IEND"),
    ])).buffer;
    assert.deepEqual(await validatePngRaster(file), { width, height });
  }
});

test("player image inspection uses file bytes and accepts opaque PNG, JPEG, and WebP", async () => {
  const jpeg = await readFile(new URL("../public/backgrounds/showtime2.jpeg", import.meta.url));
  const webp = await readFile(new URL("../public/site/guide/images.webp", import.meta.url));
  for (const [bytes, mimeType] of [
    [new Uint8Array(png(1, 1, Buffer.alloc(0), 255)), "image/png"],
    [Uint8Array.from(jpeg), "image/jpeg"],
    [Uint8Array.from(webp), "image/webp"],
  ] as const) {
    const file = new File([bytes], "misleading.gif", { type: "image/gif" });
    assert.equal((await inspectPlayerImage(file)).mimeType, mimeType);
    const truncated = new Blob([bytes.slice(0, Math.floor(bytes.length / 2))]);
    await assert.rejects(inspectPlayerImage(truncated), /corrupted/);
  }
  await assert.rejects(inspectPlayerImage(new File(["GIF89a"], "fake.png", { type: "image/png" })), /Unsupported image format/);
});

const dimensions = { width: 380, height: 760 };
const file = (name: string) => new File([new Uint8Array(png())], name, { type: "image/png" });

test("applied masks keep the original and transform, participate in history, and restore from saved assets", async () => {
  const size = { width: 1, height: 1 };
  const sourceFile = file("original.png");
  const sourceImage = {} as ImageBitmap;
  const maskedImage = {} as HTMLCanvasElement;
  const resource = (image: ImageResource["image"]): ImageResource => ({
    image, thumbnailUrl: "blob:test", mask: { ...size, runs: [] }, release() {},
  });
  const loaders = {
    async preparePlayerImage() { return { dimensions: size, mimeType: "image/png" as const, resource: resource(sourceImage) }; },
    async decodeImageResource() { return resource(sourceImage); },
    async createMaskedImageResource(image: ImageResource["image"], blob: Blob) {
      assert.equal(image, sourceImage);
      await readAlphaMask(blob, size, (bytes) => assert.equal(bytes[0], 170));
      return resource(maskedImage);
    },
  };
  const store = createEditorStore(catalog);
  const runtime = createEditorImageRuntime(store, loaders);
  const dispose = runtime.connect();
  const fresh = createEditorStore(catalog);
  const reopened = createEditorImageRuntime(fresh, loaders);
  let disposeReopened = reopened.connect();
  try {
    await runtime.upload([sourceFile]);
    const initial = store.getState().project.images[0];
    store.getState().actions.updateImageTransform(initial.id, { rotation: 45, flipped: true });
    const layer = store.getState().project.images[0];
    const entries = store.selectors.undoCount(store.getState());
    const blob = await encodeAlphaMask(new Uint8Array([170]));
    runtime.applyMask(layer, store.getProjectEpoch(), blob);
    const project = store.getState().project;
    const edited = project.images[0];
    assert.ok(edited.maskId);
    assert.equal(edited.assetId, initial.assetId);
    assert.equal(edited.id, initial.id);
    assert.equal(edited.transform, layer.transform);
    assert.equal(store.selectors.undoCount(store.getState()), entries + 1);
    assert.deepEqual(assetIds(project), [layer.assetId, edited.maskId]);
    const lease = runtime.acquireSave(project);
    const records = lease.assets.map((asset) => decodeAssetRecord(asset.id, asset));
    lease.release();
    assert.equal(records[0].blob, sourceFile);
    assert.equal(records[1].mimeType, ALPHA_MASK_MIME_TYPE);
    assert.equal(records[1].blob, blob);

    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => { stop(); reject(new Error("The mask render did not finish.")); }, 2_000);
      const stop = runtime.subscribe(check);
      function check() {
        const status = runtime.get(edited.maskId!)?.status;
        if (status === "ready" || status === "error") {
          clearTimeout(timeout);
          stop();
          resolve();
        }
      }
      check();
    });
    const ready = runtime.get(edited.maskId);
    assert.equal(ready?.status === "ready" && ready.resource.image, maskedImage);
    assert.equal(store.getState().actions.undo().status, "applied");
    assert.equal(store.getState().project.images[0].maskId, undefined);
    assert.equal(store.getState().actions.redo().status, "applied");
    assert.equal(store.getState().project.images[0].maskId, edited.maskId);

    assert.equal(await reopened.restoreSavedProject(project, records.toReversed(), () => true), true);
    const restored = reopened.get(edited.maskId);
    assert.equal(restored?.status === "ready" && restored.resource.image, maskedImage);
    runtime.applyMask(store.getState().project.images[0], store.getProjectEpoch());
    assert.equal(store.getState().project.images[0].maskId, undefined);

    const before = store.getState().project.images[0];
    const crop = { x: 0.125, y: 0.125, width: 0.75, height: 0.5, shape: "ellipse" } as const;
    const bottomEffects = { cut: { enabled: true, position: 0.6 }, fade: { enabled: true, start: 0.35, end: 0.7 } };
    const count = store.selectors.undoCount(store.getState());
    runtime.applyImageEdits(before, store.getProjectEpoch(), { crop, mask: { blob }, bottomEffects });
    const combined = store.getState().project;
    const [cropped] = combined.images;
    assert.deepEqual(cropped.transform, { ...before.transform, crop });
    assert.equal(cropped.id, before.id);
    assert.equal(cropped.assetId, before.assetId);
    assert.deepEqual(cropped.bottomEffects, bottomEffects);
    assert.ok(cropped.maskId);
    assert.equal(store.selectors.undoCount(store.getState()), count + 1);
    store.getState().actions.undo();
    assert.deepEqual(store.getState().project.images[0], before);
    store.getState().actions.redo();
    assert.deepEqual(store.getState().project.images[0], cropped);
    const combinedLease = runtime.acquireSave(combined);
    try {
      disposeReopened();
      disposeReopened = reopened.connect();
      assert.equal(await reopened.restoreSavedProject(structuredClone(combined), combinedLease.assets, () => true), true);
      assert.deepEqual(fresh.getState().project.images[0], cropped);
      assert.equal(reopened.get(before.assetId)?.blob, sourceFile);
      assert.equal(reopened.get(cropped.maskId)?.blob, blob);
      reopened.applyMask(fresh.getState().project.images[0], fresh.getProjectEpoch());
      assert.deepEqual(fresh.getState().project.images[0], { id: cropped.id, assetId: cropped.assetId, transform: cropped.transform, bottomEffects });
    } finally {
      combinedLease.release();
    }
  } finally {
    dispose();
    disposeReopened();
  }
});

test("bottom effects default to full visibility, constrain fade handles, and combine at the earliest alpha limit", () => {
  assert.equal(bottomMaskImage(defaultBottomEffects), undefined);
  const effects = { cut: { enabled: true, position: 0.5 }, fade: { enabled: true, start: 0.25, end: 0.75 } };
  assert.ok(bottomEffectsSchema.safeParse(effects).success);
  assert.equal(getBottomLimit(effects), 0.5);
  assert.equal(bottomMaskImage(effects), "linear-gradient(to bottom, black 25%, rgba(0, 0, 0, 0.5) 50%, transparent 50%)");
  assert.equal(updateBottomPosition(effects, "start", 1).fade.start, 0.749);
  assert.equal(updateBottomPosition(effects, "end", 0).fade.end, 0.251);
  assert.equal(getBottomLimit(updateBottomPosition(effects, "cut", 0)), 0);
  assert.equal(getBottomLimit(updateBottomPosition(effects, "cut", 1)), 0.75);
  assert.equal(getBottomLimit({ ...effects, cut: { ...effects.cut, enabled: false } }), 0.75);
  assert.equal(bottomEffectsSchema.safeParse({ ...effects, fade: { ...effects.fade, start: 0.75 } }).success, false);
});

function setup(beforeReady?: () => Promise<void>, historyCapacity?: number) {
  const store = createEditorStore(catalog, undefined, { historyCapacity });
  const resources: { released: number }[] = [];
  function makeResource(): ImageResource {
    const tracker = { released: 0 };
    resources.push(tracker);
    return { image: {} as ImageBitmap, thumbnailUrl: "blob:test", mask: { width: 1, height: 1, runs: [[0, 1, 0]] },
      release() { tracker.released++; } };
  }
  const runtime = createEditorImageRuntime(store, {
    async preparePlayerImage(input, beforeDecode) {
      if (input.name === "bad.png") throw new Error("Unsupported file.");
      beforeDecode(dimensions);
      await beforeReady?.();
      return { dimensions, mimeType: "image/png", resource: makeResource() };
    },
    async decodeImageResource() { return makeResource(); },
  });
  const dispose = runtime.connect();
  return { store, runtime, resources, dispose };
}

test("uploads register original bytes, select newly added layers atomically and isolate editors", async () => {
  const first = setup();
  const second = setup();
  const original = file("first.png");
  let published = 0;
  const unsubscribe = first.store.subscribe((state) => {
    published++;
    assert.equal(state.ui.selectedImageId, state.project.images.at(-1)?.id);
    assert.equal("blob" in state.project.images[0], false);
  });
  await first.runtime.upload([original, file("bad.png"), file("second.png")]);
  unsubscribe();
  const images = first.store.getState().project.images;
  assert.equal(published, 2);
  assert.equal(images.length, 2);
  assert.notEqual(images[0].id, images[1].id);
  assert.equal(first.runtime.get(images[0].assetId)?.blob, original);
  assert.equal(first.runtime.get(images[0].assetId)?.name, original.name);
  assert.equal(first.runtime.get(images[0].assetId)?.status, "ready");
  assert.equal(second.runtime.get(images[0].assetId), undefined);
  assert.deepEqual(first.runtime.uploadState().errors, ["bad.png — Unsupported file."]);
  first.dispose();
  second.dispose();
});

test("a shared file releases resources only after its last layer detaches and can decode again", async () => {
  const { store, runtime, resources, dispose } = setup();
  await runtime.upload([file("original.png")]);
  const initial = store.getState().project;
  const first = initial.images[0];
  const { actions } = store.getState();
  actions.addImageLayer({ id: "second", assetId: first.assetId });
  actions.removeImageLayer(first.id);
  assert.equal(resources[0].released, 0);
  actions.removeImageLayer("second");
  assert.equal(resources[0].released, 1);
  assert.equal(runtime.get(first.assetId)?.status, "retained");
  assert.equal(runtime.get(first.assetId)?.name, "original.png");
  actions.replaceProject(initial);
  assert.equal(runtime.get(first.assetId)?.status, "loading");
  await new Promise(setImmediate);
  assert.equal(runtime.get(first.assetId)?.status, "ready");
  actions.resetProject();
  assert.equal(resources[1].released, 1);
  dispose();
  assert.equal(runtime.get(first.assetId), undefined);
  assert.deepEqual(resources.map(({ released }) => released), [1, 1]);
});

test("only a bounded set of detached originals remains in the session", async () => {
  const { store, runtime, resources, dispose } = setup();
  const ids: string[] = [];
  for (let index = 0; index < 34; index++) {
    await runtime.upload([file(`source-${index}.png`)]);
    const [layer] = store.getState().project.images;
    ids.push(layer.assetId);
    store.getState().actions.removeImageLayer(layer.id);
  }
  assert.equal(runtime.get(ids[0]), undefined);
  assert.equal(runtime.get(ids[1]), undefined);
  assert.equal(runtime.get(ids[33])?.status, "retained");
  assert.ok(resources.every(({ released }) => released === 1));
  dispose();
});

test("selection and reset changes reject late uploads and release transient resources", async () => {
  for (const change of ["reset", "template", "dispose"] as const) {
    const { promise, resolve } = Promise.withResolvers<void>();
    const { store, runtime, resources, dispose } = setup(() => promise);
    const upload = runtime.upload([file("late.png")]);
    await new Promise(setImmediate);
    if (change === "reset") assert.equal(store.getState().actions.resetProject().status, "noop");
    if (change === "template") store.getState().actions.requestSelection({ kind: "card-type", cardType: "big-time" });
    if (change === "dispose") dispose();
    resolve();
    await upload;
    assert.equal(store.getState().project.images.length, 0);
    assert.equal(resources[0].released, 1);
    if (change !== "dispose") {
      assert.match(runtime.uploadState().errors[0], /Choose the files again/);
      dispose();
    }
  }
});

test("template capacity remains authoritative after validation and excess files are reported", async () => {
  const { store, runtime, dispose } = setup();
  store.getState().actions.requestSelection({ kind: "card-type", cardType: "highlight" });
  await runtime.upload([file("bad.png"), file("valid.png"), file("excess.png")]);
  assert.equal(store.getState().project.images.length, 1);
  assert.match(runtime.uploadState().errors[0], /bad.png/);
  assert.match(runtime.uploadState().errors[1], /excess.png.*image limit/);
  dispose();
});

test("an active save holds the original after history eviction until it releases ownership", async () => {
  const { store, runtime, resources, dispose } = setup(undefined, 1);
  const upload = file("source.png");
  await runtime.upload([upload]);
  const project = store.getState().project;
  const [layer] = project.images;
  const lease = runtime.acquireSave(project);
  assert.equal(lease.assets[0].blob, upload);
  assert.equal("resource" in lease.assets[0], false);
  const { actions } = store.getState();
  actions.removeImageLayer(layer.id);
  actions.setPlayerName("Evict the prior image snapshot");
  assert.equal(runtime.get(layer.assetId)?.status, "retained");
  assert.equal(resources[0].released, 1);
  lease.release();
  assert.equal(runtime.get(layer.assetId), undefined);
  dispose();
});

test("a stale staged restoration releases decoded resources and never publishes the project", async () => {
  const source = createEditorStore(catalog);
  source.getState().actions.addImageLayer({ id: "saved-layer", assetId: "saved-image" });
  const store = createEditorStore(catalog);
  const original = file("saved.png");
  const decode = Promise.withResolvers<void>();
  const decoding = Promise.withResolvers<void>();
  let released = 0;
  const runtime = createEditorImageRuntime(store, {
    async preparePlayerImage() { throw new Error("Unexpected upload."); },
    async decodeImageResource() {
      decoding.resolve();
      await decode.promise;
      return { image: {} as ImageBitmap, thumbnailUrl: "blob:test", mask: { width: 1, height: 1, runs: [] },
        release() { released++; } };
    },
  });
  const dispose = runtime.connect();
  const promise = runtime.restoreSavedProject(source.getState().project, [
    { id: "saved-image", name: original.name, blob: original, mimeType: "image/png", dimensions: { width: 1, height: 1 } },
  ], () => true);
  await decoding.promise;
  store.getState().actions.resetProject();
  decode.resolve();
  assert.equal(await promise, false);
  assert.equal(released, 1);
  assert.equal(store.getState().project.images.length, 0);
  assert.equal(runtime.get("saved-image"), undefined);
  dispose();
});

test("crop and flip keep the uncropped image pivot and clip hit regions in normalized source space", () => {
  const fit = fitPlayerImage(dimensions, { width: 280, height: 380 });
  assert.deepEqual(fit, { width: 190, height: 380 });
  const transform = createDefaultImageTransform({ width: 480, height: 678 });
  const crop = { x: 0.25, y: 0.2, width: 0.5, height: 0.6 };
  assert.deepEqual(cropFromEdges(getCropEdges(crop)), crop);
  const geometry = getPlayerImageGeometry(dimensions, fit, { ...transform, crop });
  const flipped = getPlayerImageGeometry(dimensions, fit, { ...transform, crop, flipped: true, rotation: 178, scale: 2 });
  assert.equal(geometry.x, -47.5);
  assert.equal(flipped.x, 47.5);
  assert.equal(flipped.scaleX, -1);
  assert.deepEqual(flipped.crop, geometry.crop);
  const hit = getVisibleHitRects({ width: 2, height: 2, runs: [[0, 1, 0], [1, 2, 1]] }, crop, fit);
  assert.equal(hit.length, 2);
  assert.equal(hit[0].width, 47.5);
  assert.equal(hit[1].x, 47.5);
  assert.equal(cropFromEdges({ left: "10", top: "0", right: "90", bottom: "0" }), undefined);
  assert.equal(parseTransformNumber("-24.5"), -24.5);
  assert.equal(parseTransformNumber("4e2"), 400);
  assert.equal(parseTransformNumber("-"), undefined);
});

test("crop adjustments produce rectangles while legacy round crops remain valid", () => {
  assert.equal(getCropShape(imageCropSchema.parse(fullImageCrop)), "rectangle");
  const legacy = imageCropSchema.parse({ shape: "circle", x: 0, y: 0.25, width: 1, height: 0.5 });
  assert.equal(adjustCrop(legacy, dimensions, { x: 0, y: 0 }), legacy);
  const smaller = adjustCrop(legacy, dimensions, { x: -0.25, y: -0.125 }, { x: 1, y: 1 });
  assert.deepEqual(smaller, { x: 0, y: 0.25, width: 0.75, height: 0.375 });
});

test("bottom cut curves use the original image aspect ratio and leave the upper portion visible", () => {
  const cut = { enabled: true, shape: "circle", position: 0.66, curvature: 0.75 } as const;
  const circle = getBottomCutArc(cut, dimensions)!;
  const ellipse = getBottomCutArc({ ...cut, shape: "ellipse" }, dimensions)!;
  assert.equal(circle.rx * dimensions.width, circle.ry * dimensions.height);
  assert.notEqual(ellipse.rx * dimensions.width, ellipse.ry * dimensions.height);
  assert.ok(circle.edge >= 0 && circle.edge < cut.position);
  assert.ok(ellipse.edge >= 0 && ellipse.edge < cut.position);
  assert.equal(circle.cy + circle.ry, cut.position);
  assert.equal(getBottomCutArc({ ...cut, curvature: 0 }, dimensions), undefined);
  assert.ok(getBottomCutArc({ ...cut, position: 0.01 }, dimensions)!.edge >= 0);
  assert.equal(getBottomCutArc({ ...cut, position: 0 }, dimensions), undefined);
});

test("geometric bottom cuts resize in source pixels and retain legacy arcs", () => {
  const legacy = { ...defaultBottomEffects, cut: { enabled: true, shape: "circle", position: 0.65, curvature: 0.45 } } as const;
  const originalArc = getBottomCutArc(legacy.cut, dimensions);
  const geometry = getEditableCutGeometry(legacy.cut, dimensions)!;
  assert.equal(geometry.kind, "circle");
  assert.deepEqual(getBottomCutArc(withCutGeometry(legacy, geometry).cut, dimensions), originalArc);
  const resized = updateCutGeometry(geometry, "radius", 120, dimensions);
  const shifted = updateCutGeometry(updateCutGeometry(resized, "x", 90, dimensions), "y", 185, dimensions);
  assert.deepEqual(getCutRadii(shifted), { x: 120, y: 120 });
  const cut = withCutGeometry(legacy, shifted);
  const arc = getBottomCutArc(cut.cut, dimensions)!;
  assert.equal(arc.rightY, 185 / dimensions.height);
  assert.ok(Math.abs(getBottomLimit(cut, arc) - 305 / dimensions.height) < 1e-9);
  assert.ok(bottomEffectsSchema.safeParse(cut).success);

  const elliptical = changeCutShape(cut, "ellipse", dimensions);
  const ellipse = elliptical.cut.geometry!;
  const wider = updateCutGeometry(ellipse, "width", 300, dimensions);
  assert.deepEqual(getCutRadii(wider), { x: 150, y: 120 });
  const taller = updateCutGeometry(wider, "height", 320, dimensions);
  assert.deepEqual(getCutRadii(taller), { x: 150, y: 160 });
  assert.equal(taller.x, shifted.x);
  assert.equal(taller.y, shifted.y);
});

test("visible-center transforms round-trip the original anchor after flip, scaling, and rotation", () => {
  const bounds = { x: 0.1, y: 0.3, width: 0.4, height: 0.6 };
  const pose = { x: 120, y: 220, scale: 2, rotation: 90 };
  const offset = getImageBoundsOffset(bounds, { width: 200, height: 400 }, true);
  const center = getVisibleImagePosition(pose, offset);
  assert.ok(Math.abs(center.x - 40) < 1e-9);
  assert.ok(Math.abs(center.y - 300) < 1e-9);
  const moved = getOriginalImagePosition({ ...pose, x: center.x + 15, y: center.y - 20 }, offset);
  assert.ok(Math.abs(moved.x - 135) < 1e-9);
  assert.ok(Math.abs(moved.y - 200) < 1e-9);
});
