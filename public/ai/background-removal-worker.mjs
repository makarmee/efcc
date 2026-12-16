const modelUrl = new URL("./u2netp.onnx", import.meta.url);
const runtimeDir = new URL("./ort/", import.meta.url);
const side = 320;
const pixelsPerChannel = side * side;
const means = [0.485, 0.456, 0.406];
const deviations = [0.229, 0.224, 0.225];

let runtime;
let session;
let backend;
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

async function openSession(selected, model) {
  if (session && backend === selected) return;
  runtime = await import(new URL(selected === "webgpu" ? "ort.webgpu.min.mjs" : "ort.wasm.min.mjs", runtimeDir));
  runtime.env.wasm.wasmPaths = runtimeDir.href;
  // This worker owns the inference thread. No nested proxy worker or cross-origin isolation is required.
  runtime.env.wasm.numThreads = 1;
  runtime.env.wasm.proxy = false;
  session = await runtime.InferenceSession.create(model, { executionProviders: [selected] });
  backend = selected;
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
  let bytes;
  const started = performance.now();
  async function loadModel() {
    if (bytes) return bytes;
    self.postMessage({ type: "loading" });
    try {
      const response = await fetch(modelUrl, { mode: "same-origin" });
      if (!response.ok) throw new Error("Model unavailable");
      bytes = await response.arrayBuffer();
      return bytes;
    } catch {
      throw new Error("Could not load the background removal model. Check your connection and reload the editor.");
    }
  }
  function sendResult(alpha) {
    self.postMessage({ type: "result", alpha, backend, durationMs: performance.now() - started }, [alpha.buffer]);
  }
  try {
    const input = preprocess(pixels);
    const [preferred, model] = await Promise.all([
      backend ?? selectBackend(),
      session ? undefined : loadModel(),
    ]);
    try {
      if (!session) await openSession(preferred, model);
      self.postMessage({ type: "processing" });
      sendResult(await predict(input, width, height));
    } catch (failure) {
      if (preferred !== "webgpu" || failure instanceof UnclearSubject) throw failure;
      if (session) await session.release().catch(() => {});
      session = undefined;
      backend = undefined;
      await openSession("wasm", await loadModel());
      self.postMessage({ type: "processing" });
      sendResult(await predict(input, width, height));
    }
  } catch (failure) {
    const message = failure instanceof UnclearSubject || failure?.message?.startsWith("Could not load the background removal model")
      ? failure.message : "Background removal could not run. Try a current browser, close other tabs, or use Eraser.";
    self.postMessage({ type: "error", message });
  } finally {
    running = false;
  }
};
