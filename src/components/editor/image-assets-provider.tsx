"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { createEditorImageRuntime, type EditorImageRuntime } from "../../domain/images/editor-image-runtime.mts";
import type { EditorStore } from "../../stores/editor-store.mts";

const ImageAssetsContext = createContext<EditorImageRuntime | null>(null);
const serverVersion = () => 0;

export function ImageAssetsProvider({ store, children }: { store: EditorStore; children: ReactNode }) {
  const [runtime] = useState(() => createEditorImageRuntime(store));
  useEffect(() => runtime.connect(), [runtime]);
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
