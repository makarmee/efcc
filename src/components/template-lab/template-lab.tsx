import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { TemplateCatalog } from "../../domain/cards/catalog.mts";
import { mainCardCatalog } from "../../domain/cards/supplied-artwork-catalog.mts";
import { mainTeamCatalog } from "../../domain/cards/production-teams.mts";
import { cardDateSchema, PLAYER_NAME_LIMIT, PLAYER_RATING_LIMITS, playerPositionSchema, type PlayerInfo } from "../../domain/cards/player.mts";
import { listCompatibleFrames } from "../../domain/cards/registry.mts";
import type { CardTemplate } from "../../domain/cards/template.mts";
import { calibrationFaces, CalibrationControls, labButton, labInput, layerLabels, type CalibrationTarget } from "./calibration-controls";
import { calibrationPlayers, createCalibration, serializeCalibration, updateCalibration } from "./calibration-model.mts";
import { guideLabels, LabPreview, type Guides } from "./lab-preview";

const catalog: TemplateCatalog = mainCardCatalog;
const faces = calibrationFaces(catalog.templates);
const sampleTeamIds = ["nation-por", "nation-bra", "nation-esp", "nation-bel", "fixture-club"];
const sampleTeams = sampleTeamIds.flatMap((id) => {
  const team = mainTeamCatalog.entries.find((entry) => entry.id === id);
  return team ? [team] : [];
});
const originalGuides: Guides = {
  grid: false, center: true, bounds: false, selection: true, boundary: true, coordinates: true,
};
const referenceFormats = ["image/png", "image/jpeg", "image/webp"];
const referenceMaxBytes = 16 * 1024 * 1024;
const sampleRatings = Array.from({ length: PLAYER_RATING_LIMITS.max - PLAYER_RATING_LIMITS.min + 1 },
  (_, i) => PLAYER_RATING_LIMITS.min + i);
type ReferenceResult = { file: File; url?: string; error?: string };

function useReference(file?: File) {
  const [loaded, setLoaded] = useState<ReferenceResult>();
  useEffect(() => {
    if (!file) return;
    let current = true;
    const url = URL.createObjectURL(file);
    const image = new window.Image();
    image.onload = () => {
      if (current) setLoaded({ file, url });
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      if (current) setLoaded({ file, error: "The selected reference image could not be decoded." });
    };
    image.src = url;
    return () => {
      current = false;
      image.onload = image.onerror = null;
      image.removeAttribute("src");
      URL.revokeObjectURL(url);
    };
  }, [file]);
  return loaded?.file === file ? loaded : undefined;
}

export default function TemplateLab() {
  const [templateId, setTemplateId] = useState<string>(catalog.templates[0].id);
  const [choices, setChoices] = useState<Record<string, ReturnType<typeof createCalibration>>>({});
  const [frameIds, setFrameIds] = useState<Record<string, string>>({});
  const [target, setTarget] = useState<CalibrationTarget>("canvas");
  const [guides, setGuides] = useState(originalGuides);
  const [teamId, setTeamId] = useState("nation-por");
  const [name, setName] = useState("João Félix");
  const [rating, setRating] = useState(108);
  const [position, setPosition] = useState<PlayerInfo["position"]>("CF");
  const [date, setDate] = useState("2026-06-25");
  const [pair, setPair] = useState(false);
  const [file, setFile] = useState<File>();
  const [referenceVisible, setReferenceVisible] = useState(true);
  const [opacity, setOpacity] = useState(40);
  const [referenceError, setReferenceError] = useState("");
  const [copyMessage, setCopyMessage] = useState("");
  const original = catalog.templates.find(({ id }) => id === templateId)!;
  const initial = useMemo(() => createCalibration(original), [original]);
  const current = choices[templateId] ?? initial;
  const { draft, preview, issues } = current;
  const frames = useMemo(() => listCompatibleFrames(catalog, original.id), [original]);
  const frame = frames.find(({ id }) => id === (frameIds[templateId] ?? original.defaultFrameId))!;
  const team = sampleTeams.find(({ id }) => id === teamId);
  const player = useMemo<PlayerInfo>(() => ({ name, rating, position, date: cardDateSchema.safeParse(date).data }), [name, rating, position, date]);
  const playerLayers = useMemo(() => calibrationPlayers(preview, catalog, pair), [preview, pair]);
  const supportsPair = calibrationPlayers(original, catalog, true).length > 1;
  const reference = useReference(file);
  const json = serializeCalibration(preview);
  const modified = issues.length > 0 || json !== serializeCalibration(original);

  function changeTemplate(next: string) {
    setTemplateId(next);
    setTarget("canvas");
    setCopyMessage("");
  }

  function update(draft: CardTemplate) {
    setChoices((all) => ({ ...all, [templateId]: updateCalibration(all[templateId] ?? initial, draft, original, catalog) }));
    setCopyMessage("");
  }

  function reset() {
    setChoices((all) => ({ ...all, [templateId]: createCalibration(original) }));
    setFrameIds((all) => ({ ...all, [templateId]: original.defaultFrameId }));
    setCopyMessage("");
  }

  async function copy() {
    if (issues.length) return;
    try {
      await navigator.clipboard.writeText(json);
      setCopyMessage("Configuration copied.");
    } catch {
      setCopyMessage("Clipboard unavailable. Select and copy the JSON below.");
    }
  }

  return (
    <main className="mx-auto grid max-w-[86rem] gap-5 px-4 py-5 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Template Lab</h1>
          <p className="mt-1 text-sm text-muted">Local calibration workspace. Changes stay in this tab until applied to the catalog.</p>
        </div>
        <Link href="/" className={`${labButton} inline-flex items-center`}>Open editor</Link>
      </header>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <LabPreview template={preview} frame={frame} player={player} playerLayers={playerLayers} team={team}
          guides={guides} target={target} valid={issues.length === 0}
          reference={reference?.url && referenceVisible ? { url: reference.url, opacity: opacity / 100 } : undefined} />

        <div className="grid min-w-0 gap-4">
          <section aria-labelledby="lab-template-heading" className="grid gap-3 rounded-xl border border-border/55 bg-surface p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="lab-template-heading" className="font-semibold">Template settings</h2>
              <span data-calibration-status className={`text-xs ${modified ? "font-semibold text-primary" : "text-muted"}`}>
                {modified ? "Modified" : "Original configuration"}
              </span>
            </div>
            <label className="grid gap-1 text-sm">Template
              <select className={labInput} value={templateId} onChange={(event) => changeTemplate(event.target.value)}>
                <optgroup label="Supplied artwork">
                  {catalog.templates.filter(({ provisional }) => provisional).map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                </optgroup>
                <optgroup label="Development fixtures">
                  {catalog.templates.filter(({ provisional }) => !provisional).map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                </optgroup>
              </select>
            </label>
            <label className="grid gap-1 text-sm">Preview frame
              <select className={labInput} value={frame.id} onChange={(event) => setFrameIds((all) => ({ ...all, [templateId]: event.target.value }))}>
                {frames.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
            <label className="grid gap-1 text-sm">Calibration target
              <select className={labInput} value={target} onChange={(event) => setTarget(event.target.value as CalibrationTarget)}>
                <option value="canvas">Canvas</option>
                {original.renderOrder.map((layer) => <option key={layer} value={layer}>{layerLabels[layer]}</option>)}
                <option value="order">Layer order</option>
              </select>
            </label>
            <CalibrationControls key={`${templateId}-${target}`} draft={draft} target={target} faces={faces} update={update} />
            {target === "order" && frame.playerOrder && (
              <p className="text-xs text-muted">This frame overrides its order relative to player images.</p>
            )}
            {issues.length > 0 && <div role="alert" className="rounded-control border border-destructive/40 p-2 text-sm text-destructive">
              <p>The preview shows the last valid values.</p>
              <ul className="mt-1 list-disc space-y-1 pl-4">{[...new Set(issues)].map((issue) => <li key={issue}>{issue}</li>)}</ul>
            </div>}
            <button type="button" className={labButton} onClick={reset} disabled={!modified && frame.id === original.defaultFrameId}>
              Reset template
            </button>
          </section>

          <details className="rounded-xl border border-border/55 bg-surface p-4" open>
            <summary className="cursor-pointer font-semibold">Sample layers</summary>
            <div className="mt-3 grid gap-3 text-sm">
              <label className="grid gap-1">Sample name
                <input className={labInput} value={name} onChange={(event) =>
                  setName(Array.from(event.target.value).slice(0, PLAYER_NAME_LIMIT).join(""))} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1">Sample rating
                  <select className={labInput} value={rating} onChange={(event) => setRating(Number(event.target.value))}>
                    {sampleRatings.map((value) => <option key={value}>{value}</option>)}
                  </select>
                </label>
                <label className="grid gap-1">Sample position
                  <select className={labInput} value={position ?? ""} onChange={(event) => setPosition(playerPositionSchema.parse(event.target.value))}>
                    {playerPositionSchema.options.map((value) => <option key={value}>{value}</option>)}
                  </select>
                </label>
              </div>
              {preview.typography.date && <label className="grid gap-1">Sample date
                <input className={labInput} type="date" value={date} onChange={(event) => setDate(event.target.value)} />
              </label>}
              <label className="grid gap-1">Sample team
                <select className={labInput} value={teamId} onChange={(event) => setTeamId(event.target.value)}>
                  <option value="">None</option>
                  {sampleTeams.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                </select>
              </label>
              {supportsPair && <label className="flex min-h-9 items-center gap-2">
                <input type="checkbox" checked={pair} onChange={(event) => setPair(event.target.checked)} /> Add a second sample portrait
              </label>}
            </div>
          </details>

          <details className="rounded-xl border border-border/55 bg-surface p-4" open>
            <summary className="cursor-pointer font-semibold">Guides and reference</summary>
            <div className="mt-3 grid gap-3">
              <fieldset className="grid grid-cols-2 gap-x-2 gap-y-1 text-sm">
                <legend className="sr-only">Calibration guides</legend>
                {Object.entries(guideLabels).map(([key, label]) => (
                  <label key={key} className="flex min-h-8 items-center gap-2">
                    <input type="checkbox" checked={guides[key]} onChange={(event) =>
                      setGuides({ ...guides, [key]: event.target.checked })} /> {label}
                  </label>
                ))}
              </fieldset>
              <label className="grid gap-1 text-sm">Local reference image
                <input type="file" accept={referenceFormats.join(",")} className="block w-full text-xs file:mr-2 file:rounded-control file:border file:border-border file:bg-background file:px-2 file:py-2"
                  onChange={(event) => {
                    const selected = event.currentTarget.files?.[0];
                    event.currentTarget.value = "";
                    if (!selected) return;
                    if (!referenceFormats.includes(selected.type) || selected.size > referenceMaxBytes) {
                      setReferenceError("Choose a PNG, JPEG or WebP file up to 16 MiB.");
                      return;
                    }
                    setReferenceError("");
                    setFile(selected);
                    setReferenceVisible(true);
                  }} />
              </label>
              {(referenceError || reference?.error) && <p role="alert" className="text-sm text-destructive">{referenceError || reference?.error}</p>}
              {file && <>
                <p className="wrap-anywhere text-xs text-muted">{file.name}</p>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={referenceVisible} onChange={(event) => setReferenceVisible(event.target.checked)} />
                  Show reference
                </label>
                <label className="grid gap-1 text-sm">Reference opacity <span className="sr-only">percent</span>
                  <input className="w-full" type="range" min="0" max="100" value={opacity}
                    onChange={(event) => setOpacity(Number(event.target.value))} />
                  <output className="text-xs text-muted">{opacity}%</output>
                </label>
                <button type="button" className={labButton} onClick={() => { setFile(undefined); setReferenceError(""); }}>
                  Remove reference
                </button>
              </>}
            </div>
          </details>
        </div>
      </div>

      <section aria-labelledby="lab-json-heading" className="grid gap-3 rounded-xl border border-border/55 bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 id="lab-json-heading" className="font-semibold">Configuration JSON</h2>
            <p className="mt-1 text-sm text-muted">Review the validated template before applying changes to the catalog.</p>
          </div>
          <button type="button" className={labButton} onClick={() => void copy()} disabled={issues.length > 0}>Copy configuration</button>
        </div>
        <textarea aria-label="Configuration JSON" readOnly value={json} rows={12} spellCheck={false}
          className={`${labInput} resize-y p-3 font-mono text-xs`} />
        <p role="status" className="text-sm text-muted empty:hidden">{copyMessage}</p>
      </section>
    </main>
  );
}
