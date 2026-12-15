import type { ExportPlan } from "../../domain/export/export-model.mts";
import type { EditorImageRuntime, RuntimeImage } from "../../domain/images/editor-image-runtime.mts";
import type { PlayerImage } from "../../domain/cards/player-image.mts";
import { getPreviewLayers } from "./preview-model.mts";
import { loadCardArtwork, prepareCardFonts } from "./rendering-assets.mts";

type ReadyImage = Extract<RuntimeImage, { status: "ready" }>;

export function playerImageIssues(
  project: ExportPlan["project"], get: (id: string) => RuntimeImage | undefined,
) {
  return [...new Set(project.images.map(({ assetId, maskId }, index) => {
    const asset = get(maskId ?? assetId);
    if (!asset) return `Player image ${index + 1} is missing. Remove and re-add that layer.`;
    if (asset.status === "error") return `Could not decode "${asset.name}". Preparing the PNG again will retry that image.`;
  }).filter((message): message is string => Boolean(message)))];
}

function waitForPlayers(project: ExportPlan["project"], runtime: EditorImageRuntime, signal: AbortSignal) {
  return new Promise<{ layer: PlayerImage; asset: ReadyImage }[]>((resolve, reject) => {
    for (const { assetId, maskId } of project.images) runtime.retry(maskId ?? assetId);
    const { images } = project;
    const unsubscribe = runtime.subscribe(read);
    function finish() {
      unsubscribe();
      signal.removeEventListener("abort", abort);
    }
    function abort() {
      finish();
      reject(signal.reason);
    }
    function read() {
      const issues = playerImageIssues(project, runtime.get);
      if (issues.length) {
        finish();
        reject(new Error(issues.join(" ")));
        return;
      }
      const ready = images.flatMap((layer) => {
        const asset = runtime.get(layer.maskId ?? layer.assetId);
        return asset?.status === "ready" ? [{ layer, asset }] : [];
      });
      if (ready.length === images.length) {
        finish();
        resolve(ready);
      }
    }
    signal.addEventListener("abort", abort, { once: true });
    if (signal.aborted) abort();
    else read();
  });
}

function abortable<T>(signal: AbortSignal, work: Promise<T>) {
  return new Promise<T>((resolve, reject) => {
    const abort = () => reject(signal.reason);
    if (signal.aborted) abort();
    else signal.addEventListener("abort", abort, { once: true });
    void work.then(resolve, reject).then(() => signal.removeEventListener("abort", abort));
  });
}

export async function prepareCardExport(plan: ExportPlan, runtime: EditorImageRuntime, signal: AbortSignal) {
  const { project, template, frame } = plan;
  const layers = getPreviewLayers(template, frame, project.player, project.typography);
  const art = layers.filter((layer) => layer.kind === "asset");
  const [sources, teamArtwork, players] = await abortable(signal, Promise.all([
    Promise.all(art.map(async ({ id, path }) => [id, await loadCardArtwork(path)] as const)),
    loadCardArtwork(plan.teamArtwork, "observed"),
    waitForPlayers(project, runtime, signal),
    prepareCardFonts(layers),
  ]));
  return {
    layers, artwork: Object.fromEntries(sources), teamArtwork, teamKind: project.team?.kind, flagGeometry: plan.flagGeometry,
    players: players.map(({ layer, asset }) => ({ layer, dimensions: asset.dimensions, image: asset.resource.image })),
  };
}
