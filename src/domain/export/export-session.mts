import type { EditorStore } from "../../stores/editor-store.mts";
import { captureExportPlan, matchesExportProject, type ExportPlan } from "./export-model.mts";

export type PreparedPng = { plan: ExportPlan; blob: Blob };
export type ExportStatus = {
  kind: "idle" | "preparing" | "generating" | "prepared" | "error";
  busy: boolean;
  result?: PreparedPng;
  message?: string;
};
const idle: ExportStatus = { kind: "idle", busy: false };
const obsolete = "The card changed. Prepare a new PNG for the current card.";

export function createExportSession<Artwork>(store: EditorStore, dependencies: {
  acquire(plan: ExportPlan): { release(): void };
  prepare(plan: ExportPlan, signal: AbortSignal): Promise<Artwork>;
  render(plan: ExportPlan, artwork: Artwork, signal: AbortSignal): Promise<Blob>;
  preparationLimit?: number;
}) {
  let status = idle;
  let active: { controller: AbortController; plan: ExportPlan } | undefined;
  const listeners = new Set<() => void>();

  function publish(next: ExportStatus) {
    status = next;
    for (const listener of listeners) listener();
  }

  function clear(message?: string) {
    active?.controller.abort();
    if (active || message) publish({ kind: message ? "error" : "idle", busy: Boolean(active), message });
    else if (status !== idle) publish(idle);
  }

  function hasCurrent(result: PreparedPng) {
    return status.result === result && matchesExportProject(store, result.plan);
  }

  async function generate(scale: unknown) {
    if (active) return;
    if (status.result?.plan.output.pixelRatio === scale && status.result && hasCurrent(status.result)) return status.result;
    let plan: ExportPlan;
    let lease: ReturnType<typeof dependencies.acquire>;
    try {
      plan = captureExportPlan(store, scale);
      lease = dependencies.acquire(plan);
    } catch (error) {
      publish({ kind: "error", busy: false, message: error instanceof Error ? error.message : "The card could not be prepared." });
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    active = { controller, plan };
    const stillCurrent = () => !signal.aborted && matchesExportProject(store, plan);
    const deadline = setTimeout(() => controller.abort(new Error("Preparing the card took too long. Try again.")),
      dependencies.preparationLimit ?? 20000);
    publish({ kind: "preparing", busy: true });
    try {
      const artwork = await dependencies.prepare(plan, signal);
      clearTimeout(deadline);
      if (!stillCurrent()) return;
      publish({ kind: "generating", busy: true });
      const blob = await dependencies.render(plan, artwork, signal);
      if (!stillCurrent()) return;
      if (blob.type !== "image/png" || blob.size === 0) throw new Error("The browser did not return a PNG. Try again.");
      const result = { plan, blob };
      publish({ kind: "prepared", busy: true, result });
      return result;
    } catch (error) {
      if (signal.aborted && signal.reason?.name === "AbortError") return;
      if (matchesExportProject(store, plan)) {
        publish({ kind: "error", busy: true, message: error instanceof Error ? error.message : "The browser could not generate the PNG." });
      }
    } finally {
      clearTimeout(deadline);
      controller.abort();
      lease.release();
      active = undefined;
      if (status.busy) publish({ ...status, busy: false });
    }
  }

  return {
    connect() {
      const stop = store.subscribe(() => {
        const plan = active?.plan ?? status.result?.plan;
        if (plan && !matchesExportProject(store, plan)) clear(obsolete);
      });
      return () => { stop(); clear(); };
    },
    get: () => status,
    getInitial: () => idle,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    clear,
    generate,
    hasCurrent,
  };
}
