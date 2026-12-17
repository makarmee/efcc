"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { TemplateCatalog } from "../../domain/cards/catalog.mts";
import { cardSelectionSchema, getSelectionIssue, resolveSelectedFrame, resolveTemplate } from "../../domain/cards/registry.mts";
import type { TeamCatalog } from "../../domain/cards/team-catalog.mts";
import type { CardFrame, CardTemplate } from "../../domain/cards/template.mts";
import { teamSelectionSchema } from "../../domain/cards/player.mts";
import { createEditorImageRuntime } from "../../domain/images/editor-image-runtime.mts";
import { createAutoSave } from "../../domain/persistence/auto-save.mts";
import { createEditorStore } from "../../stores/editor-store.mts";
import { EditorStoreProvider } from "../../stores/editor-store-provider.mts";
import { PreviewWorkspace } from "../preview/preview-workspace";
import { EditorHeader } from "./editor-header";
import { EditorSidebar } from "./editor-sidebar";
import { ImageAssetsProvider } from "./image-assets-provider";
import { PersistenceStatus } from "./persistence-status";

export function EditorSession({ catalog, teamCatalog, localClubsEnabled }: {
  catalog: TemplateCatalog;
  teamCatalog: TeamCatalog;
  localClubsEnabled: boolean;
}) {
  const [store] = useState(() => createEditorStore(catalog, teamCatalog));
  const [runtime] = useState(() => createEditorImageRuntime(store));
  const [restoringArtwork, setRestoringArtwork] = useState<{ template: CardTemplate; frame: CardFrame }>();
  const [loadClubs] = useState(() => {
    if (!localClubsEnabled) return undefined;
    let request: Promise<void> | undefined;
    return () => request ??= import("./load-club-catalog")
      .then(({ loadClubCatalog }) => loadClubCatalog())
      .then((clubs) => { store.teams.setLocalClubs(clubs); })
      .catch((error: unknown) => { request = undefined; throw error; });
  });
  const [save] = useState(() => createAutoSave(store, runtime, {
    onRestoreSnapshot(snapshot) {
      if (!snapshot || typeof snapshot !== "object" || !("selection" in snapshot)) return;
      const parsed = cardSelectionSchema.safeParse(snapshot.selection);
      if (!parsed.success || getSelectionIssue(catalog, parsed.data)) return;
      const { templateId, frameId } = parsed.data;
      if (!templateId || !frameId) return;
      const template = resolveTemplate(catalog, templateId);
      const frame = resolveSelectedFrame(catalog, templateId, frameId);
      if (template && frame) setRestoringArtwork({ template, frame });
    },
    prepareProject(snapshot) {
      if (!loadClubs || !snapshot || typeof snapshot !== "object" || !("team" in snapshot)) return;
      const team = teamSelectionSchema.safeParse(snapshot.team);
      if (team.success && team.data.kind === "club" && !store.teams.hasSelection(team.data)) return loadClubs();
    },
  }));
  const host = useRef<HTMLDivElement>(null);
  const imageEditTrigger = useRef<HTMLButtonElement>(null);
  const [editingImage, setEditingImage] = useState<string | null>(null);
  const [galleryReady, setGalleryReady] = useState(false);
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

  const editImage = useCallback((id: string, trigger: HTMLButtonElement) => {
    imageEditTrigger.current = trigger;
    setEditingImage(id);
  }, []);

  const closeImageEditor = useCallback(() => {
    setEditingImage(null);
    imageEditTrigger.current?.focus({ preventScroll: true });
    imageEditTrigger.current = null;
  }, []);

  const showGallery = useCallback(() => setGalleryReady(true), []);

  return (
    <EditorStoreProvider store={store}>
      <ImageAssetsProvider runtime={runtime}>
        <div ref={host} data-editor-session className="flex min-h-dvh flex-col bg-background lg:h-dvh lg:overflow-hidden">
          <EditorHeader restoring={restoring} saveBeforeLeaving={save.flushBeforeLeaving} />
          <PersistenceStatus status={status} save={save} />
          <main inert={restoring} aria-busy={restoring} className="grid min-w-0 lg:min-h-0 lg:flex-1 lg:grid-cols-[21rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
            <PreviewWorkspace onEditImage={editImage} restoring={restoring} restoringArtwork={restoringArtwork}
              onArtworkSettled={showGallery} />
            <EditorSidebar catalog={catalog} editingImage={editingImage} onEditImage={editImage}
              onCloseImage={closeImageEditor} loadClubs={loadClubs} galleryReady={galleryReady} />
          </main>
        </div>
      </ImageAssetsProvider>
    </EditorStoreProvider>
  );
}
