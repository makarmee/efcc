import type { Layer as KonvaLayer } from "konva/lib/Layer";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Layer, Stage } from "react-konva";
import type { CardTemplate } from "../../domain/cards/template.mts";
import type { PngOutput } from "../../domain/export/export-model.mts";
import { CardComposition, getCardClip, getCardScene } from "./card-composition";
import { StaticPlayerImage, type CompositionPlayer } from "./player-image-art";
import type { PreviewLayer } from "./preview-model.mts";

export type CompositionArtwork = {
  layers: readonly PreviewLayer[];
  artwork: React.ComponentProps<typeof CardComposition>["artwork"];
  teamArtwork?: HTMLImageElement;
  teamKind?: React.ComponentProps<typeof CardComposition>["teamKind"];
  flagGeometry?: React.ComponentProps<typeof CardComposition>["flagGeometry"];
  players: readonly CompositionPlayer[];
};

function encodePng(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error("PNG encoding took too long. Try again.")), 20000);
    try {
      canvas.toBlob((blob) => {
        window.clearTimeout(timer);
        if (blob) resolve(blob);
        else reject(new Error("The browser could not encode the PNG. Try again or choose a smaller resolution."));
      }, "image/png");
    } catch (error) {
      window.clearTimeout(timer);
      reject(error);
    }
  });
}

export async function renderCardPng(plan: { template: CardTemplate; output: PngOutput }, assets: CompositionArtwork, signal: AbortSignal) {
  signal.throwIfAborted();
  const { template, output } = plan;
  const { width, height } = template.dimensions;
  const scene = getCardScene(assets.layers, template.dimensions);
  let layer: KonvaLayer | null = null;
  let renderError: unknown;
  let canvas: HTMLCanvasElement | undefined;
  const root = createRoot(document.createElement("div"), { onUncaughtError: (error) => { renderError = error; } });
  try {
    // The stage has no display buffers. Konva draws the logical card into the explicit export bounds.
    flushSync(() => root.render(
      <Stage width={0} height={0}>
        <Layer ref={(node) => { layer = node; }} {...getCardClip(template)} listening={false}>
          <CardComposition template={template} scene={scene} artwork={assets.artwork} teamArtwork={assets.teamArtwork} teamKind={assets.teamKind}
            flagGeometry={assets.flagGeometry} fontsResolved
            players={assets.players.map((player) => (
              <StaticPlayerImage key={player.layer.id} {...player} fit={template.layout.imageFit} />
            ))} />
        </Layer>
      </Stage>,
    ));
    if (renderError) throw renderError;
    if (!layer) throw new Error("The browser could not create the card export canvas.");
    canvas = (layer as KonvaLayer).toCanvas({ x: 0, y: 0, width, height, pixelRatio: output.pixelRatio });
  } catch (error) {
    if (error instanceof Error && error.name === "SecurityError") {
      throw new Error("The browser blocked canvas access. Check that all card artwork is available locally, then retry.");
    }
    throw error;
  } finally {
    root.unmount();
  }
  try {
    if (canvas.width !== output.width || canvas.height !== output.height) {
      throw new Error("The browser could not allocate the requested PNG dimensions. Choose a smaller resolution.");
    }
    signal.throwIfAborted();
    return await encodePng(canvas);
  } catch (error) {
    if (error instanceof Error && error.name === "SecurityError") {
      throw new Error("The browser blocked canvas access. Check that all card artwork is available locally, then retry.");
    }
    throw error;
  } finally {
    canvas.width = canvas.height = 0;
  }
}
