import type { ReactNode } from "react";
import type { CardDimensions } from "../../domain/cards/card-rules.mts";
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

function Dimensions({ value, update }: { value: CardDimensions; update: (value: CardDimensions) => void }) {
  return <div className="grid grid-cols-2 gap-3">
    <NumberField label="Width" value={value.width} whole update={(width) => update({ ...value, width })} />
    <NumberField label="Height" value={value.height} whole update={(height) => update({ ...value, height })} />
  </div>;
}

function Point({ x, y, update }: { x: number; y: number; update: (point: { x: number; y: number }) => void }) {
  return <div className="grid grid-cols-2 gap-3">
    <NumberField label="X" value={x} update={(next) => update({ x: next, y })} />
    <NumberField label="Y" value={y} update={(next) => update({ x, y: next })} />
  </div>;
}

function Rectangle<Box extends { x: number; y: number } & CardDimensions>({ value, update }: {
  value: Box; update: (value: Box) => void;
}) {
  return <>
    <Point {...value} update={(point) => update({ ...value, ...point })} />
    <Dimensions value={value} update={(size) => update({ ...value, ...size })} />
  </>;
}

function FitOptions({ value, update }: { value: ContainedArtwork; update: (value: ContainedArtwork) => void }) {
  return <div className="grid grid-cols-2 gap-3">
    <Choice label="Horizontal alignment" value={value.align ?? "center"} options={["left", "center", "right"]}
      update={(align) => update({ ...value, align })} />
    <Choice label="Vertical alignment" value={value.verticalAlign ?? "center"} options={["top", "center", "bottom"]}
      update={(verticalAlign) => update({ ...value, verticalAlign })} />
  </div>;
}

type TextStyle = TemplateTypography["name"];
type Face = Pick<TextStyle, "fontFamily" | "fontWeight" | "fontAsset">;

export function calibrationFaces(templates: readonly CardTemplate[]): Face[] {
  const faces = new Map<string, Face>();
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
  const { layout, fontSize } = style;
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
      <NumberField label="Font size" value={fontSize.default} update={(size) => update({ ...style, fontSize: { ...fontSize, default: size } })} />
      <NumberField label="Minimum size" value={fontSize.min} update={(min) => update({ ...style, fontSize: { ...fontSize, min } })} />
      <NumberField label="Maximum size" value={fontSize.max} update={(max) => update({ ...style, fontSize: { ...fontSize, max } })} />
    </div>
    <Field label="Text color"><input className={labInput} value={style.color}
      onChange={(event) => update({ ...style, color: event.target.value })} /></Field>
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
  const updateLayout = (patch: Partial<CardTemplate["layout"]>) => update({ ...draft, layout: { ...layout, ...patch } });

  switch (target) {
    case "canvas":
      return <>
        <Dimensions value={dimensions} update={(dimensions) => update({ ...draft, dimensions })} />
        <NumberField label="Corner radius" value={draft.cornerRadius} optional update={(cornerRadius) => update({ ...draft, cornerRadius })} />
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
    case "team":
      return <>
        <Rectangle value={layout.teamMark} update={(teamMark) => updateLayout({ teamMark })} />
        <FitOptions value={layout.teamMark} update={(teamMark) => updateLayout({ teamMark: { ...layout.teamMark, ...teamMark } })} />
        <NumberField label="Rotation (degrees)" value={layout.teamMark.rotation ?? 0}
          update={(rotation) => updateLayout({ teamMark: { ...layout.teamMark, rotation } })} />
      </>;
    case "stars":
      return stars.mode === "fixed" && <Rectangle value={stars.layout} update={(layout) => update({ ...draft, stars: { ...stars, layout } })} />;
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
