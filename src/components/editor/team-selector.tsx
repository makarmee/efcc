import { Check, ChevronDown, Search } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { getTeamArtwork, type TeamEntry } from "../../domain/cards/team-catalog.mts";
import type { TeamRegistry } from "../../domain/cards/team-registry.mts";
import { useEditorStore, useEditorStoreApi } from "../../stores/editor-store-provider.mts";
import { CompactAssetThumbnail } from "./asset-thumbnail";
import { textInputClass } from "./use-field-input";

const PAGE_SIZE = 6;
const MAX_VISIBLE_RESULTS = 24;
const buttonClass = "min-h-11 rounded-control border border-muted/65 bg-surface px-3 text-sm font-medium hover:border-primary hover:text-primary";
const teamModes = [
  { kind: "club", label: "Club" },
  { kind: "nation", label: "National team" },
] as const;

export function TeamSelector() {
  const id = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const { teams } = useEditorStoreApi();
  const selection = useEditorStore((state, select) => select.team(state));
  const selected = useEditorStore((state, select) => select.teamEntry(state));
  const { selectClub, selectNation, clearTeamSelection } = useEditorStore((state) => state.actions);

  function close() {
    setOpen(false);
    toggle.current?.focus();
  }

  function choose(entry: TeamEntry) {
    const result = entry.kind === "club" ? selectClub(entry.id) : selectNation(entry.id);
    if (result.status === "applied" || result.status === "noop") {
      setError("");
      close();
    } else if (result.status === "invalid-input") {
      setError(result.issues.map((issue) => issue.message).join(" "));
    } else if ("message" in result) {
      setError(result.message);
    }
  }

  return (
    <div className="grid min-w-0 gap-3">
      {teams.label && <p className="text-xs font-medium text-muted">{teams.label}</p>}
      <div role="status" aria-label="Current team" className="min-w-0">
        {selected ? (
          <div className="flex min-w-0 items-center gap-2.5 rounded-control border border-border/50 bg-background p-2.5">
            <CompactAssetThumbnail asset={getTeamArtwork(selected)} />
            <div className="min-w-0">
              <p className="wrap-break-word text-sm font-semibold">{selected.name}</p>
              <p className="wrap-break-word text-xs text-muted">
                {selected.kind === "club" ? "Club" : "National team"}
                {selected.association.name !== selected.name && ` · ${selected.association.name}`}
              </p>
              {selected.kind === "nation" && selected.flagVariant
                && <p className="wrap-break-word text-xs text-muted">{selected.flagVariant}</p>}
            </div>
          </div>
        ) : <p className="text-sm text-muted">{selection ? "Team selection unavailable" : "No team selected"}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button ref={toggle} type="button" aria-expanded={open} aria-controls={open ? id : undefined}
          className={`${buttonClass} flex items-center gap-1.5`} onClick={() => { setError(""); setOpen(!open); }}>
          {open ? "Close team search" : "Browse teams"}
          <ChevronDown aria-hidden="true" size={16} className={open ? "rotate-180" : undefined} />
        </button>
        {selection && <button type="button" className={buttonClass}
          onClick={() => { clearTeamSelection(); setError(""); toggle.current?.focus(); }}>Clear selection</button>}
      </div>
      {open && <TeamBrowser id={id} registry={teams} selected={selected} choose={choose} close={close} />}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

function TeamBrowser({ id, registry, selected, choose, close }: {
  id: string;
  registry: TeamRegistry;
  selected?: TeamEntry;
  choose: (entry: TeamEntry) => void;
  close: () => void;
}) {
  const [mode, setMode] = useState<TeamEntry["kind"]>(selected?.kind ?? "club");
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [activeId, setActiveId] = useState<string>();
  const searchInput = useRef<HTMLInputElement>(null);
  const listbox = useRef<HTMLUListElement>(null);
  const options = useMemo(() => mode === "club" ? registry.searchClubs(query) : registry.searchNationalTeams(query), [registry, mode, query]);
  const end = Math.min(options.length, offset + limit);
  const visible = options.slice(offset, end);
  const activeIndex = visible.findIndex((entry) => entry.id === activeId);
  const active = visible[activeIndex];
  const resultId = (entryId: string) => `${id}-option-${entryId}`;

  useEffect(() => { searchInput.current?.focus(); }, []);
  useEffect(() => {
    const list = listbox.current;
    const row = activeId && document.getElementById(`${id}-option-${activeId}`);
    if (!list || !row) return;
    const bounds = list.getBoundingClientRect();
    const item = row.getBoundingClientRect();
    if (item.top < bounds.top) list.scrollTop -= bounds.top - item.top;
    else if (item.bottom > bounds.bottom) list.scrollTop += item.bottom - bounds.bottom;
  }, [activeId, id]);

  function updateQuery(value: string) {
    setQuery(value);
    setOffset(0);
    setLimit(PAGE_SIZE);
    setActiveId(undefined);
    if (listbox.current) listbox.current.scrollTop = 0;
  }

  function moveResults(start: number, count: number, keyboard: boolean, focusIndex = start) {
    setOffset(start);
    setLimit(count);
    setActiveId(undefined);
    if (start !== offset && listbox.current) listbox.current.scrollTop = 0;
    if (keyboard) {
      searchInput.current?.focus({ preventScroll: true });
      setActiveId(options[focusIndex]?.id);
    }
  }

  function navigate(event: KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing || visible.length === 0) return;
    if (event.key === "Enter") {
      event.preventDefault();
      choose(active ?? visible[0]);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const next = event.key === "ArrowDown"
        ? (activeIndex + 1) % visible.length
        : (activeIndex <= 0 ? visible.length - 1 : activeIndex - 1);
      setActiveId(visible[next].id);
    }
  }

  const name = mode === "club" ? "clubs" : "national teams";

  return (
    <div id={id} className="grid min-w-0 gap-2.5 rounded-control border border-border/55 bg-background p-2.5"
      onKeyDown={(event) => {
        if (event.key === "Escape" && !event.nativeEvent.isComposing) {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
      }}>
      <fieldset className="relative grid min-w-0 grid-cols-2 gap-1 rounded-control border border-border/55 bg-surface p-1">
        <legend className="sr-only">Team type</legend>
        {teamModes.map(({ kind, label }) => (
          <label key={kind} className="relative min-w-0 cursor-pointer">
            <input type="radio" className="peer sr-only" name={`${id}-mode`} checked={mode === kind}
              onChange={() => { setMode(kind); updateQuery(""); }} />
            <span className="grid min-h-11 content-center rounded-md px-1.5 text-center text-sm leading-tight text-muted peer-checked:bg-primary/10 peer-checked:font-semibold peer-checked:text-primary peer-checked:shadow-[inset_0_-2px_0_var(--primary)] peer-focus-visible:outline-2 peer-focus-visible:outline-primary">
              {label}
            </span>
          </label>
        ))}
      </fieldset>
      <div className="relative min-w-0">
        <label className="sr-only" htmlFor={`${id}-search`}>Search {name}</label>
        <Search aria-hidden="true" size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
        <input ref={searchInput} id={`${id}-search`} type="search" role="combobox" value={query}
          placeholder={`Search ${name}`} autoComplete="off"
          aria-expanded={visible.length > 0} aria-autocomplete="list" aria-controls={`${id}-results`}
          aria-activedescendant={active && resultId(active.id)}
          className={`${textInputClass} pl-9`}
          onChange={(event) => updateQuery(event.target.value)} onKeyDown={navigate} />
      </div>
      <p role="status" className="px-0.5 text-xs text-muted">
        {visible.length === 0 ? `No ${name} match your search.`
          : `Showing ${offset ? `${offset + 1}–${end}` : end} of ${options.length} ${name}`}
      </p>
      <ul ref={listbox} id={`${id}-results`} role="listbox" aria-label={`Matching ${name}`}
        className="max-h-72 min-w-0 space-y-1 overflow-y-auto overscroll-contain empty:hidden">
        {visible.map((entry) => {
          const isSelected = entry.id === selected?.id;
          const isActive = entry.id === activeId;
          const detail = entry.kind === "club"
            ? [entry.association.name, entry.league].filter(Boolean).join(" · ")
            : entry.flagVariant ?? (entry.association.name !== entry.name ? entry.association.name : undefined);
          return (
            <li key={entry.id} id={resultId(entry.id)} role="option" aria-selected={isSelected}
              onClick={() => choose(entry)}
              className={`flex min-h-12 min-w-0 cursor-pointer items-center gap-2 rounded-control border px-1.5 py-1.5 hover:border-primary
                ${isActive ? "border-primary bg-primary/10" : "border-border/45 bg-surface"}`}>
                <CompactAssetThumbnail asset={getTeamArtwork(entry)} />
              <span className="min-w-0 flex-1">
                <span className="block wrap-break-word text-sm font-semibold">{entry.name}</span>
                {detail && <span className="block wrap-break-word text-xs text-muted">{detail}</span>}
              </span>
              {isSelected && <Check aria-hidden="true" size={17} className="shrink-0 text-primary" />}
            </li>
          );
        })}
      </ul>
      {(offset > 0 || end < options.length) && <div className="flex flex-wrap gap-2">
        {offset > 0 && <button type="button" className={buttonClass}
          onClick={(event) => moveResults(offset - MAX_VISIBLE_RESULTS, MAX_VISIBLE_RESULTS, event.detail === 0)}>Previous results</button>}
        {end < options.length && (limit < MAX_VISIBLE_RESULTS
          ? <button type="button" className={buttonClass}
            onClick={(event) => moveResults(offset, limit + PAGE_SIZE, event.detail === 0, end)}>Show more</button>
          : <button type="button" className={buttonClass}
            onClick={(event) => moveResults(end, PAGE_SIZE, event.detail === 0)}>Next results</button>)}
      </div>}
    </div>
  );
}
