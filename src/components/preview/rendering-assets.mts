import type { PreviewLayer, TextLayer } from "./preview-model.mts";

const artwork = new Map<string, Promise<HTMLImageElement>>();
const artworkListeners = new Map<string, Set<(image: HTMLImageElement | null) => void>>();
const fontFaces = new Map<string, Promise<FontFace>>();
const localFontNames = new Map<string, string>();
const fontRanges = new Map<string, [number, number][]>();
const MAX_CACHED_ARTWORK = 12;
const genericFonts = new Set([
  "serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui", "ui-serif", "ui-sans-serif",
  "ui-monospace", "ui-rounded", "emoji", "math", "fangsong",
]);

export type ArtworkRetention = "recent" | "observed";

export function observeCardArtwork(path: string, listener: (image: HTMLImageElement | null) => void, retention: ArtworkRetention = "recent") {
  const listeners = artworkListeners.get(path) ?? new Set();
  artworkListeners.set(path, listeners);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      artworkListeners.delete(path);
      if (retention === "observed") artwork.delete(path);
    }
  };
}

export function loadCardArtwork(path: string, retention: ArtworkRetention = "recent"): Promise<HTMLImageElement> {
  const cached = artwork.get(path);
  if (cached) return cached;
  const pending = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.fetchPriority = "high";
    image.decoding = "async";
    const label = path.split("/").at(-1);
    const timer = setTimeout(() => {
      image.removeAttribute("src");
      settle(false);
    }, 45000);
    function settle(loaded: boolean) {
      clearTimeout(timer);
      image.onload = image.onerror = null;
      if (loaded && image.naturalWidth && image.naturalHeight) resolve(image);
      else reject(new Error(`Could not load artwork "${label}".`));
    }
    image.onload = () => settle(true);
    image.onerror = () => settle(false);
    image.src = path;
  }).then(
    (image) => {
      if (retention === "observed" && !artworkListeners.has(path) && artwork.get(path) === pending) artwork.delete(path);
      for (const listener of artworkListeners.get(path) ?? []) listener(image);
      return image;
    },
    (error: unknown) => {
      if (artwork.get(path) === pending) artwork.delete(path);
      throw error;
    },
  );
  artwork.set(path, pending);
  if (artwork.size > MAX_CACHED_ARTWORK) {
    const oldest = artwork.keys().next().value;
    if (oldest) artwork.delete(oldest);
  }
  return pending;
}

export function loadPreviewCardArtwork(path: string, original: string, retention: ArtworkRetention = "recent") {
  const artwork = loadCardArtwork(path, retention);
  return path === original ? artwork : artwork.catch(() => loadCardArtwork(original, retention));
}

export const CARD_FONT_FALLBACK_NOTICE = "Some characters use a system fallback font.";

function localFontFamily({ style }: TextLayer) {
  const { path, fallbackPaths, unicodeRange } = style.fontAsset!;
  // A source list, coverage and weight identify the exact face across templates.
  const source = JSON.stringify([path, fallbackPaths, unicodeRange, style.fontWeight]);
  let family = localFontNames.get(source);
  if (!family) {
    family = `efcc-local-${localFontNames.size}`;
    localFontNames.set(source, family);
  }
  return family;
}

export function cardFontFamily(layer: TextLayer) {
  return layer.style.fontAsset ? `${localFontFamily(layer)}, system-ui, sans-serif` : layer.style.fontFamily;
}

export function usesCardFontFallback(layers: readonly PreviewLayer[]) {
  return layers.some((layer) => {
    const range = layer.kind === "text" && layer.style.fontAsset?.unicodeRange;
    if (layer.kind !== "text" || !range) return false;
    let ranges = fontRanges.get(range);
    if (!ranges) {
      ranges = range.split(", ").map((entry) => {
        const [start, end = start] = entry.slice(2).split("-").map((hex) => Number.parseInt(hex, 16));
        return [start, end];
      });
      fontRanges.set(range, ranges);
    }
    return Array.from(layer.value).some((character) => {
      if (/^[\s\p{Cf}]$/u.test(character)) return false;
      const codePoint = character.codePointAt(0)!;
      return !ranges.some(([start, end]) => codePoint >= start && codePoint <= end);
    });
  });
}

function primaryFont(family: string) {
  return family.split(",")[0].trim().replace(/^["']|["']$/g, "");
}

export function needsFontPreparation(layer: PreviewLayer) {
  return layer.kind === "text" && (Boolean(layer.style.fontAsset)
    || !genericFonts.has(primaryFont(layer.style.fontFamily).toLowerCase()));
}

async function readyFont(layer: TextLayer, fonts: FontFaceSet) {
  const { style } = layer;
  const error = () => new Error(`The configured font "${style.fontFamily}" could not be loaded for export.`);
  if (style.fontAsset) {
    const family = localFontFamily(layer);
    let pending = fontFaces.get(family);
    if (!pending) {
      const { path, fallbackPaths = [], unicodeRange } = style.fontAsset;
      const sources = [path, ...fallbackPaths].map((src) => `url("${src}")`).join(", ");
      const face = new FontFace(family, sources, { weight: String(style.fontWeight), unicodeRange });
      pending = face.load().then((loaded) => {
        fonts.add(loaded);
        return loaded;
      }).catch(() => {
        fontFaces.delete(family);
        throw error();
      });
      fontFaces.set(family, pending);
    }
    await pending;
    return;
  }
  const family = cardFontFamily(layer);
  const firstFamily = primaryFont(family);
  const faces = await fonts.load(`${style.fontWeight} ${layer.size}px ${family}`, layer.value).catch(() => { throw error(); });
  if (!genericFonts.has(firstFamily.toLowerCase()) && !faces.some((face) => face.status === "loaded"
    && face.family.replace(/^["']|["']$/g, "").toLowerCase() === firstFamily.toLowerCase())) throw error();
}

export async function prepareCardFonts(layers: readonly PreviewLayer[]) {
  const text = layers.filter((layer): layer is TextLayer => layer.kind === "text" && needsFontPreparation(layer));
  if (text.length && !document.fonts) throw new Error("This browser could not check the card fonts.");
  const attempts = await Promise.allSettled(text.map((layer) => readyFont(layer, document.fonts)));
  const failure = attempts.find((attempt) => attempt.status === "rejected");
  if (failure) throw failure.reason;
}
