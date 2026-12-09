"use client";

import { useState } from "react";
import type { TemplateCatalog } from "../../domain/cards/catalog.mts";
import { createEditorStore } from "../../stores/editor-store.mts";
import { EditorStoreProvider } from "../../stores/editor-store-provider.mts";
import { PreviewWorkspace } from "../preview/preview-workspace";
import { EditorSidebar } from "./editor-sidebar";

export function EditorSession({ catalog }: { catalog: TemplateCatalog }) {
  const [store] = useState(() => createEditorStore(catalog));

  return (
    <EditorStoreProvider store={store}>
      <main className="grid min-w-0 lg:min-h-0 lg:flex-1 lg:grid-cols-[21rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
        <PreviewWorkspace />
        <EditorSidebar catalog={catalog} />
      </main>
    </EditorStoreProvider>
  );
}
