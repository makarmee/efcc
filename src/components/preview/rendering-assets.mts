import type { PreviewLayer, TextLayer } from "./preview-model.mts";

const artwork = new Map<string, Promise<HTMLImageElement>>();
const artworkListeners = new Map<string, Set<(image: HTMLImageElement | null) => void>>();
const fontFaces = new Map<string, Promise<FontFace>>();
const MAX_CACHED_ARTWORK = 12;
const genericFonts = new Set([
  "serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui", "ui-serif", "ui-sans-serif",
  "ui-monospace", "ui-rounded", "emoji", "math", "fangsong",
]);

export function observeCardArtwork(path: string, listener: (image: HTMLImageElement | null) => void) {
  const listeners = artworkListeners.get(path) ?? new Set();
  artworkListeners.set(path, listeners);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) artworkListeners.delete(path);
  };
}

export function loadCardArtwork(path: string): Promise<HTMLImageElement> {
  const cached = artwork.get(path);
  if (cached) return cached;
  const pending = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    const label = path.split("/").at(-1);
    const timer = setTimeout(() => {
      image.removeAttribute("src");
      settle(false);
    }, 15000);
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

export function cardFontFamily({ style }: TextLayer) {
  if (!style.fontAsset) return style.fontFamily;
  // A local source and weight identify the exact face across templates.
  const key = Array.from(style.fontAsset.path, (character) => character.charCodeAt(0).toString(16).padStart(2, "0")).join("");
  return `efcc-${key}-${style.fontWeight}`;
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
  const family = cardFontFamily(layer);
  const error = () => new Error(`The configured font "${style.fontFamily}" could not be loaded for export.`);
  if (style.fontAsset) {
    let pending = fontFaces.get(family);
    if (!pending) {
      const face = new FontFace(family, `url("${style.fontAsset.path}")`, { weight: String(style.fontWeight) });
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
  const firstFamily = primaryFont(family);
  const faces = await fonts.load(`${style.fontWeight} ${layer.size}px ${family}`, layer.value).catch(() => { throw error(); });
  if (!genericFonts.has(firstFamily.toLowerCase()) && !faces.some((face) => face.status === "loaded"
    && face.family.replace(/^["']|["']$/g, "").toLowerCase() === firstFamily.toLowerCase())) throw error();
}

export async function prepareCardFonts(layers: readonly PreviewLayer[]) {
  const text = layers.filter((layer): layer is TextLayer => layer.kind === "text" && needsFontPreparation(layer));
  if (text.length && !document.fonts) throw new Error("This browser could not check the card fonts.");
  await Promise.all(text.map((layer) => readyFont(layer, document.fonts)));
}
