"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { TemplateCatalog } from "../../domain/cards/catalog.mts";
import type { TeamCatalog } from "../../domain/cards/team-catalog.mts";
import { withLocalClubs, type LocalClubData } from "../../domain/cards/local-club-catalog.mts";
import { createEditorImageRuntime } from "../../domain/images/editor-image-runtime.mts";
import { createAutoSave } from "../../domain/persistence/auto-save.mts";
import { createEditorStore } from "../../stores/editor-store.mts";
import { EditorStoreProvider } from "../../stores/editor-store-provider.mts";
import { PreviewWorkspace } from "../preview/preview-workspace";
import { EditorHeader } from "./editor-header";
import { EditorSidebar } from "./editor-sidebar";
import { ImageAssetsProvider } from "./image-assets-provider";
import { PersistenceStatus } from "./persistence-status";

export function EditorSession({ catalog, teamCatalog, localClubs }: {
  catalog: TemplateCatalog;
  teamCatalog: TeamCatalog;
  localClubs?: LocalClubData;
}) {
  const [store] = useState(() => createEditorStore(catalog, localClubs ? withLocalClubs(teamCatalog, localClubs) : teamCatalog));
  const [runtime] = useState(() => createEditorImageRuntime(store));
  const [save] = useState(() => createAutoSave(store, runtime));
  const host = useRef<HTMLDivElement>(null);
  const imageEditTrigger = useRef<HTMLButtonElement>(null);
  const [editingImage, setEditingImage] = useState<string | null>(null);
  const status = useSyncExternalStore(save.subscribe, save.getStatus, save.getInitialStatus);
  const restoring = status.kind === "restoring";

  useEffect(() => {
    const element = host.current;
    const disconnectImages = runtime.connect();
    const disconnectSave = save.connect();
    const flush = () => { void save.flush(); };
    const onVisibility = () => { if (document.visibilityState === "hidden") flush(); };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flush);
      // Next.js can clean up effects while keeping this editor in the DOM.
      const cached = element?.isConnected;
      disconnectSave(cached);
      disconnectImages(cached);
    };
  }, [runtime, save]);

  function editImage(id: string, trigger: HTMLButtonElement) {
    imageEditTrigger.current = trigger;
    setEditingImage(id);
  }

  function closeImageEditor() {
    setEditingImage(null);
    imageEditTrigger.current?.focus({ preventScroll: true });
    imageEditTrigger.current = null;
  }

  return (
    <EditorStoreProvider store={store}>
      <ImageAssetsProvider runtime={runtime}>
        <div ref={host} data-editor-session className="flex min-h-dvh flex-col bg-background lg:h-dvh lg:overflow-hidden">
          <EditorHeader restoring={restoring} saveBeforeLeaving={save.flushBeforeLeaving} />
          <PersistenceStatus status={status} save={save} />
          <main inert={restoring} aria-busy={restoring} className="grid min-w-0 lg:min-h-0 lg:flex-1 lg:grid-cols-[21rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
            <PreviewWorkspace onEditImage={editImage} />
            <EditorSidebar catalog={catalog} editingImage={editingImage} onEditImage={editImage} onCloseImage={closeImageEditor} />
          </main>
        </div>
      </ImageAssetsProvider>
    </EditorStoreProvider>
  );
}
