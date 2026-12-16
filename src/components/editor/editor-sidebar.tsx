import { ChevronDown, Flag, ImagePlus, Settings2, Type, UserRound } from "lucide-react";
import dynamic from "next/dynamic";
import { useId, useSyncExternalStore, type KeyboardEvent } from "react";
import type { TemplateCatalog } from "../../domain/cards/catalog.mts";
import { useEditorStore } from "../../stores/editor-store-provider.mts";
import { CardConfiguration } from "./card-configuration";
import { useImageAsset } from "./image-assets-provider";
import { PlayerInformation } from "./player-information";
import { PlayerImages } from "./player-images";
import { ResetProject } from "./reset-project";
import { SelectionConflictDialog } from "./selection-conflict-dialog";
import { TeamSelector } from "./team-selector";
import { TypographyControls } from "./typography-controls";

const DESKTOP_QUERY = "(min-width: 64rem)";
const PlayerImageEditor = dynamic(() => import("./player-image-editor").then((module) => module.PlayerImageEditor), {
  ssr: false,
  loading: () => <p role="status" className="ui-notice fixed start-4 bottom-4 z-30">Loading image editor…</p>,
});
const sections = [
  { id: "card", label: "Card", title: "Card Configuration", icon: Settings2, Content: CardConfiguration },
  { id: "player", label: "Player", title: "Player Information", icon: UserRound, Content: PlayerInformation },
  { id: "team", label: "Team", title: "Club / National Team", icon: Flag, Content: TeamSelector },
  { id: "images", label: "Images", title: "Player Images", icon: ImagePlus, Content: PlayerImages },
  { id: "text", label: "Text", title: "Typography", icon: Type, Content: TypographyControls },
] as const;

function subscribeToDesktop(update: () => void) {
  const media = window.matchMedia(DESKTOP_QUERY);
  media.addEventListener("change", update);
  return () => media.removeEventListener("change", update);
}
const isDesktop = () => window.matchMedia(DESKTOP_QUERY).matches;
const serverLayout = () => false;

export function EditorSidebar({ catalog, editingImage, onEditImage, onCloseImage, loadClubs, galleryReady }: {
  catalog: TemplateCatalog;
  editingImage: string | null;
  onEditImage: (id: string, trigger: HTMLButtonElement) => void;
  onCloseImage: () => void;
  loadClubs?: () => Promise<void>;
  galleryReady: boolean;
}) {
  const desktop = useSyncExternalStore(subscribeToDesktop, isDesktop, serverLayout);
  const heading = useId();
  const layer = useEditorStore((state) => state.project.images.find(({ id }) => id === editingImage));
  const asset = useImageAsset(layer?.assetId ?? "");

  return (
    <aside aria-labelledby={heading} className="flex min-w-0 flex-col border-t border-border bg-surface lg:col-start-1 lg:row-start-1 lg:min-h-0 lg:border-t-0 lg:border-r">
      <div className="px-4 pt-4 pb-3 sm:px-5 lg:border-b lg:border-border lg:py-4">
        <h2 id={heading} className="text-sm">Configuration</h2>
      </div>
      <div className="min-w-0 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain" aria-label={desktop ? "Configuration sections" : undefined}
        role={desktop ? "region" : undefined} tabIndex={desktop ? 0 : undefined}>
        {desktop ? sections.map(({ id, title, icon: Icon, Content }) => (
          <details key={id} open={id === "card" || undefined} className="group border-b border-border">
            <summary className="list-none cursor-pointer px-5 py-3.5 hover:bg-secondary focus-visible:-outline-offset-3 [&::-webkit-details-marker]:hidden">
              <h3 className="flex items-center gap-2 text-sm">
                <Icon aria-hidden="true" size={18} className="shrink-0 text-muted group-open:text-primary" />
                <span className="flex-1">{title}</span>
                <ChevronDown aria-hidden="true" size={16} className="shrink-0 text-muted group-open:rotate-180" />
              </h3>
            </summary>
            <div className="px-5 pt-1 pb-5">
              {id === "card" ? <CardConfiguration galleryReady={galleryReady} />
                : id === "images" ? <PlayerImages onEdit={onEditImage} />
                : id === "team" ? <TeamSelector loadClubs={loadClubs} /> : <Content />}
            </div>
          </details>
        )) : <EditorTabs onEdit={onEditImage} loadClubs={loadClubs} galleryReady={galleryReady} />}
      </div>
      <div className="border-t border-border bg-surface px-4 py-3 sm:px-5 lg:shrink-0 lg:py-4">
        <ResetProject />
      </div>
      <SelectionConflictDialog catalog={catalog} />
      {layer && asset?.status === "ready" && <PlayerImageEditor key={layer.id} layer={layer} asset={asset} close={onCloseImage} />}
    </aside>
  );
}

function EditorTabs({ onEdit, loadClubs, galleryReady }: {
  onEdit: (id: string, trigger: HTMLButtonElement) => void;
  loadClubs?: () => Promise<void>;
  galleryReady: boolean;
}) {
  const prefix = useId();
  const requestedTab = useEditorStore((state) => state.ui.activeTab);
  const setActiveTab = useEditorStore((state) => state.actions.setActiveTab);
  const active = sections.find(({ id }) => id === requestedTab) ?? sections[0];

  function moveTab(event: KeyboardEvent<HTMLDivElement>) {
    const index = sections.indexOf(active);
    const last = sections.length - 1;
    let next;
    switch (event.key) {
      case "ArrowLeft": next = index === 0 ? last : index - 1; break;
      case "ArrowRight": next = index === last ? 0 : index + 1; break;
      case "Home": next = 0; break;
      case "End": next = last; break;
      default: return;
    }

    event.preventDefault();
    const target = sections[next].id;
    setActiveTab(target);
    document.getElementById(`${prefix}-tab-${target}`)?.focus();
  }

  return (
    <>
      <div role="tablist" aria-label="Configuration sections" onKeyDown={moveTab}
        className="mx-4 grid grid-cols-5 gap-0.5 rounded-control border border-border bg-secondary p-1 sm:mx-5">
        {sections.map(({ id, label, icon: Icon }) => (
          <button
            key={id} type="button" role="tab" id={`${prefix}-tab-${id}`} aria-controls={`${prefix}-panel-${id}`}
            aria-selected={active.id === id} tabIndex={active.id === id ? 0 : -1} onClick={() => setActiveTab(id)}
            className="flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-md px-0.5 text-xs font-medium text-muted hover:bg-surface hover:text-foreground aria-selected:bg-selection aria-selected:text-primary aria-selected:shadow-[inset_0_-2px_0_var(--primary)]"
          >
            <Icon aria-hidden="true" size={16} /> {label}
          </button>
        ))}
      </div>
      {sections.map(({ id, title, Content }) => (
        <section key={id} role="tabpanel" hidden={active.id !== id} tabIndex={id === "card" ? undefined : 0}
          id={`${prefix}-panel-${id}`} aria-labelledby={`${prefix}-tab-${id}`} className="px-4 py-4 sm:px-5">
          <h3 className="mb-3 text-sm">{title}</h3>
          {active.id === id && (id === "card" ? <CardConfiguration galleryReady={galleryReady} />
            : id === "images" ? <PlayerImages onEdit={onEdit} />
            : id === "team" ? <TeamSelector loadClubs={loadClubs} /> : <Content />)}
        </section>
      ))}
    </>
  );
}
