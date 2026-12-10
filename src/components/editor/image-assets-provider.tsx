"use client";

import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import type { EditorImageRuntime } from "../../domain/images/editor-image-runtime.mts";

const ImageAssetsContext = createContext<EditorImageRuntime | null>(null);
const serverVersion = () => 0;

export function ImageAssetsProvider({ runtime, children }: { runtime: EditorImageRuntime; children: ReactNode }) {
  return <ImageAssetsContext.Provider value={runtime}>{children}</ImageAssetsContext.Provider>;
}

export function useImageRuntime() {
  const runtime = useContext(ImageAssetsContext);
  if (!runtime) throw new Error("Use image assets within an ImageAssetsProvider.");
  return runtime;
}

export function useImageAsset(id: string) {
  const runtime = useImageRuntime();
  return useSyncExternalStore(runtime.subscribe, () => runtime.get(id), () => undefined);
}

export function useLiveImageRegistry() {
  const runtime = useImageRuntime();
  useSyncExternalStore(runtime.subscribe, runtime.getVersion, serverVersion);
  return runtime;
}
