import { useLayoutEffect, useMemo, useRef, type RefObject } from "react";
import { Group, Layer, Shape, Transformer } from "react-konva";
import type { Context } from "konva/lib/Context";
import type { Group as KonvaGroup } from "konva/lib/Group";
import type { Shape as KonvaShape } from "konva/lib/Shape";
import type { Transformer as KonvaTransformer } from "konva/lib/shapes/Transformer";
import type { CardDimensions } from "../../domain/cards/card-rules.mts";
import type { EditorState } from "../../domain/cards/editor-state.mts";
import type { ImageTransform, PlayerImage } from "../../domain/cards/player-image.mts";
import type { ImageResource } from "../../domain/images/browser-image.mts";
import { fitPlayerImage, getImageBoundsOffset, getOriginalImagePosition, getVisibleHitRects } from "../../domain/images/image-geometry.mts";
import { getImageVisibleBounds } from "../../domain/images/image-visible-bounds.mts";
import type { EditorStore } from "../../stores/editor-store.mts";
import { getPlayerPlacement, PlayerImageArt } from "./player-image-art";

const noSceneDrawing = () => {};

function applyNodeTransform(node: KonvaGroup, { x, y, scaleX, scaleY, rotation }: NonNullable<ReturnType<typeof getPlayerPlacement>>) {
  // Transformer matrix decomposition can leave a skew that the domain does not store.
  node.setAttrs({ x, y, scaleX, scaleY, rotation, skewX: 0, skewY: 0 });
  node.getLayer()?.batchDraw();
}

function unchangedWithinPrecision(value: number, previous: number) {
  return Math.abs(value - previous) < 1e-9 ? previous : value;
}

export function PlayerImageNode({ layer, dimensions, resource, fit, previewScale, store }: {
  layer: PlayerImage;
  dimensions: CardDimensions;
  resource: ImageResource;
  fit: CardDimensions;
  previewScale: number;
  store: EditorStore;
}) {
  const base = useMemo(() => fitPlayerImage(dimensions, fit), [dimensions, fit]);
  const bounds = getImageVisibleBounds(resource.image, dimensions, layer);
  const hitRects = useMemo(() => bounds ? getVisibleHitRects(resource.mask, bounds, base) : [], [resource.mask, bounds, base]);
  const imageNode = useRef<KonvaGroup>(null);
  const gesture = useRef<{ layer: PlayerImage; selection: EditorState["selection"]; epoch: number; scale: number } | null>(null);

  useLayoutEffect(() => store.subscribe(({ project }) => {
    if (!gesture.current || gesture.current.epoch === store.getProjectEpoch()) return;
    gesture.current = null;
    const node = imageNode.current;
    if (!node) return;
    if (node.isDragging()) node.stopDrag();
    const transformer = node.getStage()?.findOne<KonvaTransformer>("Transformer");
    if (transformer?.isTransforming() && transformer.nodes().includes(node)) transformer.stopTransform();
    const current = project.images.find(({ id }) => id === node.id());
    const placement = current && bounds && getPlayerPlacement(current, base, bounds);
    if (placement) applyNodeTransform(node, placement);
  }), [store, base, bounds]);

  function start() {
    const state = store.getState();
    gesture.current = { layer, selection: state.project.selection, epoch: store.getProjectEpoch(), scale: previewScale };
    state.actions.selectImage(layer.id);
  }

  function commit(resizing: boolean, event?: Event) {
    const node = imageNode.current;
    if (!node || !bounds) return;
    const initial = gesture.current;
    gesture.current = null;
    const state = store.getState();
    const current = state.project.images.find(({ id }) => id === layer.id);
    if (event && !event.type.endsWith("cancel") && initial && initial.layer === current && initial.selection === state.project.selection
      && initial.epoch === store.getProjectEpoch() && initial.scale === previewScale
      && state.ui.selectedImageId === layer.id && !state.ui.pendingTransition) {
      const previous = initial.layer.transform;
      const scale = resizing ? unchangedWithinPrecision(node.scaleX(), previous.scale) : previous.scale;
      const rotation = resizing ? unchangedWithinPrecision(node.rotation(), previous.rotation) : previous.rotation;
      const position = getOriginalImagePosition({ x: node.x(), y: node.y(), scale, rotation },
        getImageBoundsOffset(bounds, base, previous.flipped));
      const next: Partial<ImageTransform> = {
        x: unchangedWithinPrecision(position.x, previous.x),
        y: unchangedWithinPrecision(position.y, previous.y),
        scale, rotation,
      };
      state.actions.updateImageTransform(layer.id, next);
    }
    const committed = store.getState().project.images.find(({ id }) => id === layer.id);
    const placement = committed && getPlayerPlacement(committed, base, bounds);
    if (placement) applyNodeTransform(node, placement);
  }

  function hit(context: Context, shape: KonvaShape) {
    context.beginPath();
    if (hitRects.length) for (const rect of hitRects) context.rect(rect.x, rect.y, rect.width, rect.height);
    else context.rect(0, 0, shape.width(), shape.height());
    context.fillStrokeShape(shape);
  }

  if (!bounds) return null;
  const placement = getPlayerPlacement(layer, base, bounds);
  if (!placement) return null;

  return (
    <Group ref={imageNode} {...placement} draggable
      onPointerDown={() => store.getState().actions.selectImage(layer.id)}
      onDragStart={start} onDragEnd={(event) => commit(false, event.evt)}
      onTransformStart={start} onTransformEnd={(event) => commit(true, event.evt)}>
      <PlayerImageArt image={resource.image} dimensions={dimensions} layer={layer} base={base} bounds={bounds}>
        <Shape width={bounds.width * base.width} height={bounds.height * base.height} fill="#000" sceneFunc={noSceneDrawing} hitFunc={hit} />
      </PlayerImageArt>
    </Group>
  );
}

const editTargetRadius = 22;
const anchorClearance = editTargetRadius + 12;
const editAnchorNames = ["top-left", "top-right", "bottom-left", "bottom-right", "rotater"];

function locateEditButton(transformer: KonvaTransformer, scale: number) {
  const stage = transformer.getStage();
  const corner = transformer.findOne(".top-right")?.getAbsolutePosition();
  if (!stage || !corner || !transformer.nodes().length) return;
  const width = stage.width() * scale, height = stage.height() * scale;
  if (Math.min(width, height) < 2 * editTargetRadius) return;
  const x = corner.x * scale, y = corner.y * scale;
  const anchors = editAnchorNames.flatMap(name => {
    const point = transformer.findOne(`.${name}`)?.getAbsolutePosition();
    return point ? [{ x: point.x * scale, y: point.y * scale }] : [];
  });
  const candidates = [0, -36, 36, -60, 60, -84, 84].flatMap(dx => [0, -36, 36, -60, 60, -84, 84].map(dy => ({
    x: Math.max(editTargetRadius, Math.min(width - editTargetRadius, x + dx)),
    y: Math.max(editTargetRadius, Math.min(height - editTargetRadius, y + dy)),
  })));
  const distance = (point: { x: number; y: number }) => Math.hypot(point.x - x, point.y - y) + (point.x < x ? 2 : 0) + (point.y > y ? 2 : 0);
  return candidates
    .filter(point => anchors.every(anchor => Math.abs(point.x - anchor.x) >= anchorClearance || Math.abs(point.y - anchor.y) >= anchorClearance))
    .sort((a, b) => distance(a) - distance(b))[0];
}

export function PlayerImageTransformer({ active, resource, previewScale, templateId, editButton }: {
  active?: PlayerImage;
  resource?: ImageResource;
  previewScale: number;
  templateId: string;
  editButton: RefObject<HTMLButtonElement | null>;
}) {
  const transform = useRef<KonvaTransformer>(null);
  useLayoutEffect(() => {
    const transformer = transform.current;
    if (!transformer) return;
    const image = active && resource && transformer.getStage()?.findOne(`#${active.id}`);
    transformer.nodes(image ? [image] : []);
    transformer.visible(Boolean(image));
    transformer.forceUpdate();
    let frame: number | undefined;
    function placeButton() {
      frame = undefined;
      const button = editButton.current;
      if (!button || !transformer) return;
      const point = locateEditButton(transformer, previewScale);
      button.style.visibility = point ? "visible" : "hidden";
      if (point) {
        button.style.left = `${point.x}px`;
        button.style.top = `${point.y}px`;
      }
    }
    frame = requestAnimationFrame(placeButton);
    image?.on("dragmove.imageEditButton dragend.imageEditButton transform.imageEditButton transformend.imageEditButton", () => {
      if (frame === undefined) frame = requestAnimationFrame(placeButton);
    });
    return () => {
      image?.off(".imageEditButton");
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, [active, resource, previewScale, templateId, editButton]);

  return (
    <Layer id="image-editor-controls">
      <Transformer ref={transform} visible={false}
        keepRatio centeredScaling shiftBehavior="none" flipEnabled={false}
        enabledAnchors={["top-left", "top-right", "bottom-left", "bottom-right"]}
        anchorSize={16 / previewScale} anchorCornerRadius={4 / previewScale}
        anchorStrokeWidth={1.5 / previewScale} borderStrokeWidth={1.5 / previewScale}
        anchorFill="#f8fbff" anchorStroke="#1658db" borderStroke="#3984ff"
        rotateAnchorOffset={28 / previewScale}
        boundBoxFunc={(previous, next) => {
          const { x, y, width, height, rotation } = next;
          if (![x, y, width, height, rotation].every(Number.isFinite) || Math.min(width, height) * previewScale < 2) return previous;
          return next;
        }} />
    </Layer>
  );
}
