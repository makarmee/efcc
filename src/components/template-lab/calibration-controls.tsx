import type { ReactNode } from "react";
import type { CardDimensions } from "../../domain/cards/card-rules.mts";
import { suppliedFontFaces } from "../../domain/cards/supplied-artwork-catalog.mts";
import type { CardTemplate, ContainedArtwork, RenderingLayer, TextLayout, TemplateTypography } from "../../domain/cards/template.mts";
import { moveCalibrationLayer } from "./calibration-model.mts";

export const layerLabels: Record<RenderingLayer, string> = {
  background: "Background", frame: "Frame", "player-images": "Player image area",
  team: "Team slot", stars: "Separate stars", rating: "Overall rating", position: "Player position",
  name: "Player name", date: "Big Time date",
};
export type CalibrationTarget = "canvas" | "order" | RenderingLayer;
export const labInput = "min-h-10 w-full min-w-0 rounded-control border border-border bg-background px-2.5 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-primary";
export const labButton = "min-h-10 rounded-control border border-border px-3 text-sm font-medium enabled:hover:border-primary focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-45";

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="grid min-w-0 gap-1 text-sm"><span>{label}</span>{children}</label>;
}

function NumberField({ label, value, update, optional = false, whole = false }: {
  label: string; value?: number; update: (value: number | undefined) => void; optional?: boolean; whole?: boolean;
}) {
  return <Field label={label}><input className={labInput} type="number" step={whole ? 1 : "any"}
    value={Number.isFinite(value) ? value : ""}
    onChange={({ currentTarget }) => update(optional && !currentTarget.value && !currentTarget.validity.badInput
      ? undefined : currentTarget.valueAsNumber)} /></Field>;
}

function Choice<Value extends string>({ label, value, options, update }: {
  label: string; value: Value; options: readonly Value[]; update: (value: Value) => void;
}) {
  return <Field label={label}><select className={labInput} value={value} onChange={(event) => update(event.target.value as Value)}>
    {options.map((option) => <option key={option}>{option}</option>)}
  </select></Field>;
}

function Dimensions({ value, update, whole = true, prefix = "" }: {
  value: CardDimensions; update: (value: CardDimensions) => void; whole?: boolean; prefix?: string;
}) {
  return <div className="grid grid-cols-2 gap-3">
    <NumberField label={prefix + "Width"} value={value.width} whole={whole} update={(width) => update({ ...value, width })} />
    <NumberField label={prefix + "Height"} value={value.height} whole={whole} update={(height) => update({ ...value, height })} />
  </div>;
}

function Point({ x, y, update, prefix = "" }: { x: number; y: number; update: (point: { x: number; y: number }) => void; prefix?: string }) {
  return <div className="grid grid-cols-2 gap-3">
    <NumberField label={prefix + "X"} value={x} update={(next) => update({ x: next, y })} />
    <NumberField label={prefix + "Y"} value={y} update={(next) => update({ x, y: next })} />
  </div>;
}

function Rectangle<Box extends { x: number; y: number } & CardDimensions>({ value, update, whole, prefix }: {
  value: Box; update: (value: Box) => void; whole?: boolean; prefix?: string;
}) {
  return <>
    <Point {...value} prefix={prefix} update={(point) => update({ ...value, ...point })} />
    <Dimensions value={value} whole={whole} prefix={prefix} update={(size) => update({ ...value, ...size })} />
  </>;
}

function FitOptions<Alignment extends Pick<ContainedArtwork, "align" | "verticalAlign">>({ value, update, prefix = "" }: {
  value: Alignment; update: (value: Alignment) => void; prefix?: string;
}) {
  return <div className="grid grid-cols-2 gap-3">
    <Choice label={prefix + "Horizontal alignment"} value={value.align ?? "center"} options={["left", "center", "right"]}
      update={(align) => update({ ...value, align })} />
    <Choice label={prefix + "Vertical alignment"} value={value.verticalAlign ?? "center"} options={["top", "center", "bottom"]}
      update={(verticalAlign) => update({ ...value, verticalAlign })} />
  </div>;
}

type TextStyle = TemplateTypography["name"];
type Face = Pick<TextStyle, "fontFamily" | "fontWeight" | "fontAsset">;

function OutlineControls({ label, value, color, width, update }: {
  label: string; value?: TextStyle["stroke"]; color: string; width: number; update: (value?: TextStyle["stroke"]) => void;
}) {
  return <fieldset className="grid min-w-0 gap-2">
    <legend className="sr-only">{label}</legend>
    <label className="flex min-h-9 items-center gap-2 text-sm">
      <input type="checkbox" checked={Boolean(value)} onChange={(event) =>
        update(event.target.checked ? { color, width } : undefined)} />{label}
    </label>
    {value && <div className="grid grid-cols-2 gap-3">
      <Field label={label + " color"}><input className={labInput} value={value.color}
        onChange={(event) => update({ ...value, color: event.target.value })} /></Field>
      <NumberField label={label + " width"} value={value.width} update={(width) => update({ ...value, width })} />
    </div>}
  </fieldset>;
}

export function calibrationFaces(templates: readonly CardTemplate[]): Face[] {
  const faces = new Map<string, Face>(suppliedFontFaces.map((face) => [`${face.fontFamily}-${face.fontWeight}`, face]));
  for (const { typography } of templates) {
    for (const style of Object.values(typography)) {
      if (!style?.fontAsset) continue;
      const { fontFamily, fontWeight, fontAsset } = style;
      faces.set(`${fontFamily}-${fontWeight}`, { fontFamily, fontWeight, fontAsset });
    }
  }
  return [...faces.values()].sort((a, b) => a.fontFamily.localeCompare(b.fontFamily) || a.fontWeight - b.fontWeight);
}

function TextControls({ style, faces, update }: { style: TextStyle; faces: readonly Face[]; update: (style: TextStyle) => void }) {
  const { layout, fontSize, shadow } = style;
  const family = style.fontAsset ? style.fontFamily : "system-ui";
  const weights = faces.filter((face) => face.fontFamily === family);
  const updateLayout = (layout: TextLayout) => update({ ...style, layout });
  return <>
    <Point {...layout} update={(point) => updateLayout({ ...layout, ...point })} />
    <div className="grid grid-cols-2 gap-3">
      <Choice label="Font family" value={family} options={["system-ui", ...new Set(faces.map((face) => face.fontFamily))]}
        update={(fontFamily) => {
          const options = faces.filter((face) => face.fontFamily === fontFamily);
          const face = options.find((face) => face.fontWeight === style.fontWeight) ?? options[0];
          update(face ? { ...style, ...face } : { ...style, fontFamily, fontAsset: undefined });
        }} />
      {style.fontAsset
        ? <Choice label="Font weight" value={String(style.fontWeight)} options={weights.map((face) => String(face.fontWeight))}
          update={(weight) => {
            const face = weights.find((face) => face.fontWeight === Number(weight));
            if (face) update({ ...style, ...face });
          }} />
        : <NumberField label="Font weight" value={style.fontWeight} whole update={(fontWeight) => update({ ...style, fontWeight })} />}
    </div>
    <div className="grid grid-cols-3 gap-2">
      <NumberField label="Font size" value={fontSize.default} whole={Boolean(fontSize.step)}
        update={(size) => update({ ...style, fontSize: { ...fontSize, default: size } })} />
      <NumberField label="Minimum size" value={fontSize.min} whole={Boolean(fontSize.step)}
        update={(min) => update({ ...style, fontSize: { ...fontSize, min } })} />
      <NumberField label="Maximum size" value={fontSize.max} whole={Boolean(fontSize.step)}
        update={(max) => update({ ...style, fontSize: { ...fontSize, max } })} />
    </div>
    <Field label="Text color"><input className={labInput} value={style.color}
      onChange={(event) => update({ ...style, color: event.target.value })} /></Field>
    <OutlineControls label="Text stroke" value={style.stroke} color="#151515" width={1}
      update={(stroke) => update({ ...style, stroke })} />
    <label className="flex min-h-9 items-center gap-2 text-sm">
      <input type="checkbox" checked={Boolean(shadow)} onChange={(event) => update({ ...style, shadow: event.target.checked
        ? { color: "#151515", opacity: 0.5, blur: 2, offsetX: 0, offsetY: 1 } : undefined })} />Text shadow
    </label>
    {shadow && <>
      <Field label="Shadow color"><input className={labInput} value={shadow.color}
        onChange={(event) => update({ ...style, shadow: { ...shadow, color: event.target.value } })} /></Field>
      <div className="grid grid-cols-2 gap-3">
        <NumberField label="Shadow opacity (0–1)" value={shadow.opacity}
          update={(opacity) => update({ ...style, shadow: { ...shadow, opacity } })} />
        <NumberField label="Shadow blur" value={shadow.blur}
          update={(blur) => update({ ...style, shadow: { ...shadow, blur } })} />
        <NumberField label="Shadow offset X" value={shadow.offsetX}
          update={(offsetX) => update({ ...style, shadow: { ...shadow, offsetX } })} />
        <NumberField label="Shadow offset Y" value={shadow.offsetY}
          update={(offsetY) => update({ ...style, shadow: { ...shadow, offsetY } })} />
      </div>
    </>}
    <div className="grid grid-cols-2 gap-3">
      <Choice label="Orientation" value={layout.orientation} options={["horizontal", "rotated"]}
        update={(orientation) => updateLayout(orientation === "horizontal"
          ? { ...layout, orientation, rotation: 0 }
          : { ...layout, orientation, rotation: -90 })} />
      <Choice label="Text alignment" value={layout.align} options={["left", "center", "right"]}
        update={(align) => updateLayout({ ...layout, align })} />
      {layout.orientation === "rotated" && <NumberField label="Rotation (degrees)" value={layout.rotation}
        update={(rotation) => updateLayout({ ...layout, rotation })} />}
    </div>
    <div className="grid grid-cols-2 gap-3">
      <NumberField label="Clip width" value={layout.width} optional update={(width) => updateLayout({ ...layout, width })} />
      <NumberField label="Clip height" value={layout.height} optional update={(height) => updateLayout({ ...layout, height })} />
    </div>
    <p className="text-xs text-muted">Leave a clip bound empty to use the text’s measured size.</p>
  </>;
}

export function CalibrationControls({ draft, target, faces, update }: {
  draft: CardTemplate; target: CalibrationTarget; faces: readonly Face[]; update: (draft: CardTemplate) => void;
}) {
  const { layout, dimensions, stars, typography, renderOrder } = draft;
  const clip = layout.contentClip;
  const updateLayout = (patch: Partial<CardTemplate["layout"]>) => update({ ...draft, layout: { ...layout, ...patch } });

  switch (target) {
    case "canvas":
      return <>
        <Dimensions value={dimensions} update={(dimensions) => update({ ...draft, dimensions })} />
        <NumberField label="Corner radius" value={draft.cornerRadius} optional update={(cornerRadius) => update({ ...draft, cornerRadius })} />
        <Choice label="Artwork clipping" value={clip?.mode ?? "none"} options={["none", "frame", "bounds"]}
          update={(mode) => updateLayout({ contentClip: mode === "none" ? undefined : mode === "frame"
            ? { mode } : { mode, x: 0, y: 0, ...dimensions } })} />
        {clip?.mode === "bounds" && <>
          <Rectangle value={clip} whole={false} prefix="Mask " update={(contentClip) => updateLayout({ contentClip })} />
          <NumberField label="Mask corner radius" value={clip.radius} optional
            update={(radius) => updateLayout({ contentClip: { ...clip, radius } })} />
        </>}
      </>;
    case "background":
    case "frame": {
      const field = target === "background" ? "backgroundFit" : "frameFit";
      const box = layout[field];
      const setBox = (value?: ContainedArtwork) => updateLayout({ [field]: value });
      return <>
        <label className="flex min-h-9 items-center gap-2 text-sm">
          <input type="checkbox" checked={Boolean(box)} onChange={(event) =>
            setBox(event.target.checked ? { x: 0, y: 0, ...dimensions } : undefined)} />
          Fit inside a placement box
        </label>
        {box && <>
          <Rectangle value={box} update={setBox} />
          <FitOptions value={box} update={setBox} />
          <p className="text-xs text-muted">Artwork keeps its aspect ratio inside this box.</p>
        </>}
        {!box && <p className="text-xs text-muted">Artwork fills the logical canvas.</p>}
      </>;
    }
    case "player-images": {
      const anchor = layout.imageAnchor ?? { x: dimensions.width / 2, y: dimensions.height / 2 };
      return <>
        <Point {...anchor} update={(imageAnchor) => updateLayout({ imageAnchor })} />
        <Dimensions value={layout.imageFit} update={(imageFit) => updateLayout({ imageFit })} />
        <p className="text-xs text-muted">X and Y mark the center of a newly placed portrait.</p>
      </>;
    }
    case "team": {
      const mark = layout.teamMark;
      const { align, verticalAlign } = mark;
      return <>
        <Rectangle value={mark} update={(teamMark) => updateLayout({ teamMark })} />
        <label className="flex min-h-9 items-center gap-2 text-sm">
          <input type="checkbox" checked={Boolean(mark.crestSlot)} onChange={(event) => {
            const { x, y, width, height } = mark;
            updateLayout({ teamMark: { ...mark, crestSlot: event.target.checked ? { x, y, width, height } : undefined } });
          }} />Separate crest slot
        </label>
        {mark.crestSlot && <Rectangle value={mark.crestSlot} prefix="Crest "
          update={(crestSlot) => updateLayout({ teamMark: { ...mark, crestSlot } })} />}
        <FitOptions value={{ align, verticalAlign, ...mark.flagAlignment }} prefix="Flag "
          update={(flagAlignment) => updateLayout({ teamMark: { ...mark, flagAlignment } })} />
        <FitOptions value={{ align, verticalAlign, ...mark.crestAlignment }} prefix="Crest "
          update={(crestAlignment) => updateLayout({ teamMark: { ...mark, crestAlignment } })} />
        <NumberField label="Rotation (degrees)" value={mark.rotation ?? 0}
          update={(rotation) => updateLayout({ teamMark: { ...mark, rotation } })} />
        <OutlineControls label="Flag border" value={mark.flagBorder} color="#ffffff" width={1.5}
          update={(flagBorder) => updateLayout({ teamMark: { ...mark, flagBorder } })} />
        <OutlineControls label="Crest border" value={mark.crestBorder} color="#ffffff" width={2.5}
          update={(crestBorder) => updateLayout({ teamMark: { ...mark, crestBorder } })} />
      </>;
    }
    case "stars":
      return stars.mode !== "embedded" && <Rectangle value={stars.layout} update={(layout) => update({ ...draft, stars: { ...stars, layout } })} />;
    case "order":
      return <ol className="grid gap-1.5">
        {renderOrder.map((layer, index) => <li key={layer} className="flex items-center justify-between gap-2 text-sm">
          <span>{layerLabels[layer]}</span>
          <span className="flex gap-1">
            <button type="button" className={labButton} aria-label={`Move ${layerLabels[layer]} earlier`} disabled={index <= 1}
              onClick={() => update({ ...draft, renderOrder: moveCalibrationLayer(renderOrder, layer, -1) })}>↑</button>
            <button type="button" className={labButton} aria-label={`Move ${layerLabels[layer]} later`}
              disabled={index === 0 || index === renderOrder.length - 1}
              onClick={() => update({ ...draft, renderOrder: moveCalibrationLayer(renderOrder, layer, 1) })}>↓</button>
          </span>
        </li>)}
      </ol>;
    default: {
      const style = typography[target];
      return style && <TextControls style={style} faces={faces}
        update={(next) => update({ ...draft, typography: { ...typography, [target]: next } })} />;
    }
  }
}
