import { useLayoutEffect, useMemo, useRef } from "react";
import { Group, Image as KonvaImage, Layer, Rect, Shape, Transformer } from "react-konva";
import type { Context } from "konva/lib/Context";
import type { Group as KonvaGroup } from "konva/lib/Group";
import type { Shape as KonvaShape } from "konva/lib/Shape";
import type { Transformer as KonvaTransformer } from "konva/lib/shapes/Transformer";
import type { CardDimensions } from "../../domain/cards/card-rules.mts";
import type { EditorState } from "../../domain/cards/editor-state.mts";
import type { ImageTransform, PlayerImage } from "../../domain/cards/player-image.mts";
import type { ImageResource } from "../../domain/images/browser-png.mts";
import { fitPlayerImage, getPlayerImageGeometry, getVisibleHitRects } from "../../domain/images/image-geometry.mts";
import type { EditorStore } from "../../stores/editor-store.mts";

const noSceneDrawing = () => {};

function applyNodeTransform(node: KonvaGroup, { x, y, scale, rotation }: ImageTransform) {
  // Transformer matrix decomposition can leave a skew that the domain does not store.
  node.setAttrs({ x, y, scaleX: scale, scaleY: scale, rotation, skewX: 0, skewY: 0 });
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
  const { x, y, scale, rotation, crop } = layer.transform;
  const base = useMemo(() => fitPlayerImage(dimensions, fit), [dimensions, fit]);
  const geometry = getPlayerImageGeometry(dimensions, base, layer.transform);
  const hitRects = useMemo(() => getVisibleHitRects(resource.mask, crop, base), [resource.mask, crop, base]);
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
    if (current) applyNodeTransform(node, current.transform);
  }), [store]);

  function start() {
    const state = store.getState();
    gesture.current = { layer, selection: state.project.selection, epoch: store.getProjectEpoch(), scale: previewScale };
    state.actions.selectImage(layer.id);
  }

  function commit(resizing: boolean, event?: Event) {
    const node = imageNode.current;
    if (!node) return;
    const initial = gesture.current;
    gesture.current = null;
    const state = store.getState();
    const current = state.project.images.find(({ id }) => id === layer.id);
    if (event && !event.type.endsWith("cancel") && initial && initial.layer === current && initial.selection === state.project.selection
      && initial.epoch === store.getProjectEpoch() && initial.scale === previewScale
      && state.ui.selectedImageId === layer.id && !state.ui.pendingTransition) {
      const previous = initial.layer.transform;
      const position = {
        x: unchangedWithinPrecision(node.x(), previous.x),
        y: unchangedWithinPrecision(node.y(), previous.y),
      };
      const next = resizing ? {
        ...position,
        scale: unchangedWithinPrecision(node.scaleX(), previous.scale),
        rotation: unchangedWithinPrecision(node.rotation(), previous.rotation),
      } : position;
      state.actions.updateImageTransform(layer.id, next);
    }
    const committed = store.getState().project.images.find(({ id }) => id === layer.id);
    if (committed) applyNodeTransform(node, committed.transform);
  }

  function hit(context: Context, shape: KonvaShape) {
    context.beginPath();
    for (const rect of hitRects) context.rect(rect.x, rect.y, rect.width, rect.height);
    context.fillStrokeShape(shape);
  }

  if (![x, y, base.width * scale, base.height * scale, rotation].every(Number.isFinite)) return null;

  return (
    <Group ref={imageNode} id={layer.id} x={x} y={y} scaleX={scale} scaleY={scale} rotation={rotation} draggable
      onPointerDown={() => store.getState().actions.selectImage(layer.id)}
      onDragStart={start} onDragEnd={(event) => commit(false, event.evt)}
      onTransformStart={start} onTransformEnd={(event) => commit(true, event.evt)}>
      <Rect x={-base.width / 2} y={-base.height / 2} {...base} opacity={0} listening={false} />
      <KonvaImage image={resource.image} {...geometry} listening={false} />
      <Shape x={geometry.x} y={geometry.y} width={geometry.width} height={geometry.height} scaleX={geometry.scaleX}
        fill="#000" sceneFunc={noSceneDrawing} hitFunc={hit} />
    </Group>
  );
}

export function PlayerImageTransformer({ active, resource, previewScale, templateId }: {
  active?: PlayerImage;
  resource?: ImageResource;
  previewScale: number;
  templateId: string;
}) {
  const transform = useRef<KonvaTransformer>(null);
  useLayoutEffect(() => {
    const transformer = transform.current;
    if (!transformer) return;
    const image = active && resource && transformer.getStage()?.findOne(`#${active.id}`);
    transformer.nodes(image ? [image] : []);
    transformer.forceUpdate();
  }, [active, resource, previewScale, templateId]);

  return (
    <Layer id="image-editor-controls">
      <Transformer ref={transform} visible={Boolean(active && resource)}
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
