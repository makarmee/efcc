const modelUrl = new URL("./u2netp.onnx", import.meta.url);
const runtimeDir = new URL("./ort/", import.meta.url);
const side = 320;
const pixelsPerChannel = side * side;
const means = [0.485, 0.456, 0.406];
const deviations = [0.229, 0.224, 0.225];
const downloadInactivityMs = 60_000;

let runtime;
let session;
let backend;
let modelBytes;
let running = false;

function preprocess(rgba) {
  const tensor = new Float32Array(3 * pixelsPerChannel);
  let peak = 0;
  for (let index = 0; index < pixelsPerChannel; index++) {
    const source = index * 4;
    const opacity = rgba[source + 3] / 255;
    for (let channel = 0; channel < 3; channel++) {
      // Give transparent source pixels a neutral RGB input. The original alpha is applied during rendering.
      const color = rgba[source + channel] * opacity + 255 * means[channel] * (1 - opacity);
      tensor[channel * pixelsPerChannel + index] = color;
      peak = Math.max(peak, color);
    }
  }
  const scale = peak || 255;
  for (let channel = 0; channel < 3; channel++) {
    for (let index = channel * pixelsPerChannel; index < (channel + 1) * pixelsPerChannel; index++) {
      tensor[index] = (tensor[index] / scale - means[channel]) / deviations[channel];
    }
  }
  return tensor;
}

class UnclearSubject extends Error {}
class BackgroundRemovalError extends Error {}

async function downloadAsset(url, label, onProgress) {
  const controller = new AbortController();
  let timeout;
  let reader;
  function waitForBytes() {
    clearTimeout(timeout);
    timeout = setTimeout(() => controller.abort(), downloadInactivityMs);
  }

  try {
    waitForBytes();
    const response = await fetch(url, { mode: "same-origin", signal: controller.signal });
    if (response.status !== 200 || !response.body) throw new Error("Asset unavailable");
    waitForBytes();
    const encoding = response.headers.get("Content-Encoding");
    const length = Number(response.headers.get("Content-Length"));
    // The stream contains decoded bytes. A compressed response's length is the wire size.
    const total = (!encoding || encoding === "identity") && Number.isSafeInteger(length) && length > 0 ? length : undefined;
    const buffer = total === undefined ? undefined : new Uint8Array(total);
    const chunks = [];
    let received = 0;
    let reportedAt = performance.now();
    onProgress?.(received, total);
    reader = response.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value.byteLength) continue;
      waitForBytes();
      if (buffer) buffer.set(value, received);
      else chunks.push(value);
      received += value.byteLength;
      const now = performance.now();
      if (now - reportedAt >= 250 || received === total) {
        onProgress?.(received, total);
        reportedAt = now;
      }
    }
    if (!received || (total !== undefined && received !== total)) throw new Error("Incomplete asset");
    if (buffer) return buffer;
    const bytes = new Uint8Array(received);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return bytes;
  } catch {
    if (controller.signal.aborted) {
      throw new BackgroundRemovalError(`The ${label} download stalled. Check your connection and try again.`);
    }
    controller.abort();
    throw new BackgroundRemovalError(`Could not download the ${label}. Check your connection and try again.`);
  } finally {
    clearTimeout(timeout);
    reader?.releaseLock();
  }
}

function expandMask(scores, width, height) {
  let low = Infinity;
  let high = -Infinity;
  for (const value of scores) {
    low = Math.min(low, value);
    high = Math.max(high, value);
  }
  if (!Number.isFinite(high - low) || high - low < 0.001) {
    throw new UnclearSubject("The model could not separate a foreground subject. Try an image with a clearer subject or use Eraser.");
  }

  const alpha = new Uint8Array(width * height);
  const columns = Array.from({ length: width }, (_, x) => {
    const source = Math.max(0, Math.min(side - 1, (x + 0.5) * side / width - 0.5));
    const left = Math.floor(source);
    return { left, right: Math.min(side - 1, left + 1), amount: source - left };
  });
  const multiplier = 255 / (high - low);
  for (let y = 0; y < height; y++) {
    const source = Math.max(0, Math.min(side - 1, (y + 0.5) * side / height - 0.5));
    const top = Math.floor(source);
    const bottom = Math.min(side - 1, top + 1);
    const blend = source - top;
    for (let x = 0; x < width; x++) {
      const { left, right, amount } = columns[x];
      const upper = scores[top * side + left] * (1 - amount) + scores[top * side + right] * amount;
      const lower = scores[bottom * side + left] * (1 - amount) + scores[bottom * side + right] * amount;
      const foreground = (upper * (1 - blend) + lower * blend - low) * multiplier;
      alpha[y * width + x] = 255 - Math.max(0, Math.min(255, Math.round(foreground)));
    }
  }
  return alpha;
}

async function selectBackend() {
  try {
    return await self.navigator.gpu?.requestAdapter() ? "webgpu" : "wasm";
  } catch {
    return "wasm";
  }
}

async function openSession(selected) {
  const gpu = selected === "webgpu";
  const wasmUrl = new URL(gpu ? "ort-wasm-simd-threaded.asyncify.wasm" : "ort-wasm-simd-threaded.wasm", runtimeDir);
  self.postMessage({ type: "initializing", downloadingRuntime: true });
  const binary = await downloadAsset(wasmUrl, "background removal runtime");
  self.postMessage({ type: "initializing" });
  try {
    runtime = await import(new URL(gpu ? "ort.webgpu.min.mjs" : "ort.wasm.min.mjs", runtimeDir));
    runtime.env.wasm.wasmPaths = runtimeDir.href;
    // This worker owns the inference thread. No nested proxy worker or cross-origin isolation is required.
    runtime.env.wasm.numThreads = 1;
    runtime.env.wasm.proxy = false;
    runtime.env.wasm.wasmBinary = binary;
    try {
      session = await runtime.InferenceSession.create(modelBytes, { executionProviders: [selected] });
      backend = selected;
    } finally {
      runtime.env.wasm.wasmBinary = undefined;
    }
  } catch {
    throw new BackgroundRemovalError("Could not initialize background removal. Try a current browser, close other tabs, or use Eraser.");
  }
}

async function predict(input, width, height) {
  const tensor = new runtime.Tensor("float32", input, [1, 3, side, side]);
  const outputName = session.outputNames[0];
  let outputs;
  try {
    outputs = await session.run({ [session.inputNames[0]]: tensor }, [outputName]);
    const field = outputs[outputName];
    const scores = await field.getData();
    if (scores.length !== pixelsPerChannel || field.dims.at(-1) !== side || field.dims.at(-2) !== side) {
      throw new Error("Unexpected foreground output dimensions.");
    }
    return expandMask(scores, width, height);
  } finally {
    tensor.dispose();
    if (outputs) for (const output of Object.values(outputs)) output.dispose();
  }
}

self.onmessage = async ({ data: { pixels, width, height } }) => {
  if (running) return;
  running = true;
  const started = performance.now();
  try {
    const preferredBackend = backend ?? selectBackend();
    if (!modelBytes) {
      self.postMessage({ type: "downloading", received: 0 });
      modelBytes = await downloadAsset(modelUrl, "background removal model", (received, total) => {
        self.postMessage({ type: "downloading", received, total });
      });
      self.postMessage({ type: "initializing" });
    }
    const preferred = await preferredBackend;
    let input;
    async function run(selected) {
      if (!session) await openSession(selected);
      self.postMessage({ type: "processing" });
      try {
        input ??= preprocess(pixels);
        const alpha = await predict(input, width, height);
        self.postMessage({ type: "result", alpha, backend, durationMs: performance.now() - started }, [alpha.buffer]);
      } catch (failure) {
        if (failure instanceof UnclearSubject) throw failure;
        throw new BackgroundRemovalError("Background removal inference failed. Try again, close other tabs, or use Eraser.");
      }
    }
    try {
      await run(preferred);
    } catch (failure) {
      if (preferred !== "webgpu" || failure instanceof UnclearSubject) throw failure;
      self.postMessage({ type: "initializing" });
      if (session) await session.release().catch(() => {});
      session = undefined;
      backend = undefined;
      await run("wasm");
    }
  } catch (failure) {
    const message = failure instanceof UnclearSubject || failure instanceof BackgroundRemovalError
      ? failure.message : "Background removal failed. Try again or use Eraser.";
    self.postMessage({ type: "error", message });
  } finally {
    running = false;
  }
};
