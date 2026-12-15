import type { CardDimensions } from "../cards/card-rules.mts";

export const ALPHA_MASK_MIME_TYPE = "application/x-efcc-alpha-mask";

// One deflated byte per source pixel in row-major order. Zero keeps the source alpha.
export async function encodeAlphaMask(alpha: Uint8Array<ArrayBuffer>, signal?: AbortSignal) {
  const stream = new Blob([alpha]).stream().pipeThrough(new CompressionStream("deflate"), { signal });
  return new Response(stream, { headers: { "Content-Type": ALPHA_MASK_MIME_TYPE } }).blob();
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
