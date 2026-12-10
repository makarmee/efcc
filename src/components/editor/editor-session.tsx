"use client";

import { useRef, useState } from "react";
import type { TemplateCatalog } from "../../domain/cards/catalog.mts";
import type { TeamCatalog } from "../../domain/cards/team-catalog.mts";
import { createEditorStore } from "../../stores/editor-store.mts";
import { EditorStoreProvider } from "../../stores/editor-store-provider.mts";
import { PreviewWorkspace } from "../preview/preview-workspace";
import { EditorHeader } from "./editor-header";
import { EditorSidebar } from "./editor-sidebar";
import { ImageAssetsProvider } from "./image-assets-provider";

export function EditorSession({ catalog, teamCatalog }: { catalog: TemplateCatalog; teamCatalog: TeamCatalog }) {
  const [store] = useState(() => createEditorStore(catalog, teamCatalog));
  const host = useRef<HTMLDivElement>(null);

  return (
    <EditorStoreProvider store={store}>
      <ImageAssetsProvider store={store} host={host}>
        <div ref={host} data-editor-session className="flex min-h-dvh flex-col lg:h-dvh lg:overflow-hidden">
          <EditorHeader />
          <main className="grid min-w-0 lg:min-h-0 lg:flex-1 lg:grid-cols-[21rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
            <PreviewWorkspace />
            <EditorSidebar catalog={catalog} />
          </main>
        </div>
      </ImageAssetsProvider>
    </EditorStoreProvider>
  );
}
