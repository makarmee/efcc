import type { CardDimensions } from "../cards/card-rules.mts";

export const ALPHA_MASK_MIME_TYPE = "application/x-efcc-alpha-mask";
const MASK_LAYERS_HEADER = [0x45, 0x46, 0x4d, 1] as const;

export function combineErasure(manual: number, ai: number) {
  return 255 - Math.round((255 - manual) * (255 - ai) / 255);
}

// One deflated byte per source pixel in row-major order. Zero keeps the source alpha.
export async function encodeAlphaMask(alpha: Uint8Array<ArrayBuffer>, signal?: AbortSignal) {
  const stream = new Blob([alpha]).stream().pipeThrough(new CompressionStream("deflate"), { signal });
  return new Response(stream, { headers: { "Content-Type": ALPHA_MASK_MIME_TYPE } }).blob();
}

export async function encodeImageMask(manual: Uint8Array<ArrayBuffer>, ai?: Uint8Array<ArrayBuffer>, signal?: AbortSignal) {
  const brush = await encodeAlphaMask(manual, signal);
  if (!ai) return brush;
  const generated = await encodeAlphaMask(ai, signal);
  const header = new Uint8Array(8);
  header.set(MASK_LAYERS_HEADER);
  new DataView(header.buffer).setUint32(4, brush.size);
  return new Blob([header, brush, generated], { type: ALPHA_MASK_MIME_TYPE });
}

export async function splitImageMask(blob: Blob) {
  const header = new Uint8Array(await blob.slice(0, 8).arrayBuffer());
  // Earlier projects store one zlib stream containing only the brush mask.
  if (!MASK_LAYERS_HEADER.every((byte, index) => header[index] === byte)) return { manual: blob };
  const endOfManual = header.length === 8 ? 8 + new DataView(header.buffer).getUint32(4) : 8;
  if (endOfManual <= 8 || endOfManual >= blob.size) throw new Error("The saved image mask is incomplete or corrupted.");
  return { manual: blob.slice(8, endOfManual), ai: blob.slice(endOfManual) };
}

export async function imageMaskMatches(blob: Blob, dimensions: CardDimensions,
  manual: Uint8Array, ai?: Uint8Array, signal?: AbortSignal) {
  const planes = await splitImageMask(blob);
  if (Boolean(planes.ai) !== Boolean(ai)) return false;
  async function matches(encoded: Blob, expected: Uint8Array) {
    let same = true;
    await readAlphaMask(encoded, dimensions, (bytes, offset) => {
      if (same && bytes.some((byte, index) => byte !== expected[offset + index])) same = false;
    }, signal);
    return same;
  }
  return await matches(planes.manual, manual) && (!planes.ai || !ai || await matches(planes.ai, ai));
}

export async function readAlphaMask(blob: Blob, { width, height }: CardDimensions,
  visit: (bytes: Uint8Array, offset: number) => void, signal?: AbortSignal) {
  const length = width * height;
  let offset = 0;
  // Bound each inflater write, including highly compressible masks.
  let position = 0;
  const source = new ReadableStream<Uint8Array<ArrayBuffer>>({
    async pull(controller) {
      if (position === blob.size) {
        controller.close();
        return;
      }
      const end = Math.min(blob.size, position + 1024);
      const bytes = new Uint8Array(await blob.slice(position, end).arrayBuffer());
      position = end;
      controller.enqueue(bytes);
    },
  });
  const reader = source.pipeThrough(new DecompressionStream("deflate")).getReader();
  const cancel = () => { void reader.cancel().catch(() => {}); };
  signal?.addEventListener("abort", cancel, { once: true });
  try {
    signal?.throwIfAborted();
    for (;;) {
      const { value, done } = await reader.read();
      signal?.throwIfAborted();
      if (done) break;
      if (offset + value.length > length) throw new Error();
      visit(value, offset);
      offset += value.length;
    }
    if (offset !== length) throw new Error();
  } catch (error) {
    cancel();
    if (signal?.aborted) throw error;
    throw new Error("The saved image mask is incomplete or corrupted.");
  } finally {
    signal?.removeEventListener("abort", cancel);
    reader.releaseLock();
  }
}
