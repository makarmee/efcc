import type { CardDimensions } from "../cards/card-rules.mts";

export type BackgroundRemovalStage =
  | { type: "downloading"; received: number; total?: number }
  | { type: "initializing"; downloadingRuntime?: true }
  | { type: "processing" };
type WorkerMessage =
  | BackgroundRemovalStage
  | { type: "result"; alpha: Uint8Array<ArrayBuffer> }
  | { type: "error"; message: string };

const inputSize = 320;
const idleLimitMs = 60_000;
const initializationLimitMs = 120_000;
const inferenceLimitMs = 120_000;
let worker: Worker | undefined;
let idleTimer: number | undefined;
let running = false;

function releaseWorker() {
  window.clearTimeout(idleTimer);
  idleTimer = undefined;
  worker?.terminate();
  worker = undefined;
}

function sampleSource(source: CanvasImageSource) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = inputSize;
  try {
    const context = canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("Could not prepare the image. Try reopening the image editor.");
    context.imageSmoothingQuality = "high";
    context.drawImage(source, 0, 0, inputSize, inputSize);
    return context.getImageData(0, 0, inputSize, inputSize).data;
  } finally {
    canvas.width = canvas.height = 0;
  }
}

export async function removeBackground(source: CanvasImageSource, dimensions: CardDimensions, signal: AbortSignal,
  onStage: (stage: BackgroundRemovalStage) => void) {
  signal.throwIfAborted();
  if (running) throw new Error("Background removal is already running.");
  if (typeof Worker !== "function" || typeof WebAssembly !== "object") {
    throw new Error("This browser cannot run background removal. Try a current browser or use Eraser.");
  }
  const pixels = sampleSource(source);
  const current = worker ??= new Worker("/ai/background-removal-worker.mjs", { type: "module" });
  window.clearTimeout(idleTimer);
  running = true;
  return new Promise<Uint8Array<ArrayBuffer>>((resolve, reject) => {
    let stageTimer: number | undefined;
    function complete(error?: unknown, alpha?: Uint8Array<ArrayBuffer>) {
      window.clearTimeout(stageTimer);
      signal.removeEventListener("abort", cancel);
      current.onmessage = current.onerror = current.onmessageerror = null;
      running = false;
      if (alpha) {
        idleTimer = window.setTimeout(releaseWorker, idleLimitMs);
        resolve(alpha);
      } else {
        releaseWorker();
        reject(error);
      }
    }
    const cancel = () => complete(signal.reason);
    function watchStage(stage: BackgroundRemovalStage) {
      window.clearTimeout(stageTimer);
      // Downloads have their own inactivity timer in the worker.
      if (stage.type === "initializing" && !stage.downloadingRuntime) {
        stageTimer = window.setTimeout(() => complete(new Error(
          "Background removal initialization timed out. Try a current browser or use Eraser.",
        )), initializationLimitMs);
      } else if (stage.type === "processing") {
        stageTimer = window.setTimeout(() => complete(new Error(
          "Background removal inference timed out. Retry with fewer tabs open or use Eraser.",
        )), inferenceLimitMs);
      }
      onStage(stage);
    }
    current.onmessage = ({ data }: MessageEvent<WorkerMessage>) => {
      if (data.type === "downloading" || data.type === "initializing" || data.type === "processing") watchStage(data);
      else if (data.type === "result" && data.alpha.length === dimensions.width * dimensions.height) complete(undefined, data.alpha);
      else complete(new Error(data.type === "error" ? data.message : "Background removal returned an invalid mask. Please try again."));
    };
    current.onerror = current.onmessageerror = () => complete(new Error(
      "The background removal worker could not start. Reload the editor, or try a current browser.",
    ));
    signal.addEventListener("abort", cancel, { once: true });
    try {
      watchStage({ type: "initializing" });
      current.postMessage({ pixels, ...dimensions }, [pixels.buffer]);
    } catch (error) {
      complete(error);
    }
  });
}
