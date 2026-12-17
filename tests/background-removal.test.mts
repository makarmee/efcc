import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { removeBackground, type BackgroundRemovalStage } from "../src/domain/images/background-removal.mts";

const source = {} as CanvasImageSource;
const dimensions = { width: 2, height: 1 };
const stageLimitMs = 120_000;

function mockBrowser(context: TestContext) {
  const workers: TestWorker[] = [];
  type Message = BackgroundRemovalStage | { type: "result"; alpha: Uint8Array };
  class TestWorker {
    onmessage: ((event: { data: Message }) => void) | null = null;
    terminated = false;

    constructor() {
      workers.push(this);
    }

    postMessage() {}

    terminate() {
      this.terminated = true;
    }

    emit(data: Message) {
      this.onmessage?.({ data });
    }
  }

  context.mock.timers.enable({ apis: ["setTimeout"] });
  const canvas = {
    getContext: () => ({
      drawImage() {},
      getImageData: () => ({ data: new Uint8ClampedArray(320 * 320 * 4) }),
    }),
  };
  const browserGlobals = {
    Worker: TestWorker,
    document: { createElement: () => canvas },
    window: { setTimeout, clearTimeout },
  };
  for (const [key, value] of Object.entries(browserGlobals)) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    context.after(() => {
      if (original) Object.defineProperty(globalThis, key, original);
      else Reflect.deleteProperty(globalThis, key);
    });
  }
  return workers;
}

test("model and runtime downloads can outlast either computation budget and the worker is reused", async (context) => {
  const workers = mockBrowser(context);
  const stages: BackgroundRemovalStage[] = [];
  const signal = new AbortController().signal;
  const job = removeBackground(source, dimensions, signal, (stage) => stages.push(stage));
  const [worker] = workers;

  worker.emit({ type: "downloading", received: 0, total: 100 });
  for (const received of [25, 50, 75]) {
    context.mock.timers.tick(45_000);
    worker.emit({ type: "downloading", received, total: 100 });
  }
  assert.equal(worker.terminated, false);
  assert.deepEqual(stages.at(-1), { type: "downloading", received: 75, total: 100 });

  worker.emit({ type: "initializing", downloadingRuntime: true });
  context.mock.timers.tick(140_000);
  worker.emit({ type: "initializing" });
  context.mock.timers.tick(stageLimitMs - 1);
  worker.emit({ type: "processing" });
  context.mock.timers.tick(stageLimitMs - 1);
  const alpha = new Uint8Array([0, 255]);
  worker.emit({ type: "result", alpha });
  assert.deepEqual(await job, alpha);

  const nextJob = removeBackground(source, dimensions, signal, () => {});
  assert.equal(workers.length, 1);
  worker.emit({ type: "result", alpha });
  await nextJob;
  context.mock.timers.tick(60_000);
  assert.equal(worker.terminated, true);
});

test("initialization, inference and cancellation end only the current worker with distinct errors", async (context) => {
  const workers = mockBrowser(context);
  const controller = new AbortController();

  const initializing = removeBackground(source, dimensions, controller.signal, () => {});
  const initializationError = assert.rejects(initializing, /initialization timed out/);
  context.mock.timers.tick(stageLimitMs);
  await initializationError;
  assert.equal(workers[0].terminated, true);

  const processing = removeBackground(source, dimensions, controller.signal, () => {});
  const processingError = assert.rejects(processing, /inference timed out/);
  workers[1].emit({ type: "processing" });
  context.mock.timers.tick(stageLimitMs);
  await processingError;
  assert.equal(workers[1].terminated, true);

  const downloading = removeBackground(source, dimensions, controller.signal, () => {});
  const canceled = assert.rejects(downloading, { name: "AbortError" });
  workers[2].emit({ type: "downloading", received: 0 });
  controller.abort();
  await canceled;
  assert.equal(workers[2].terminated, true);
});
