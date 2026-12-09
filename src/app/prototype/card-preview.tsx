import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Circle, Group, Image as KonvaImage, Layer, Line, Rect, Stage, Star, Text, Transformer } from "react-konva";
import type { Group as KonvaGroup } from "konva/lib/Group";
import type { Transformer as KonvaTransformer } from "konva/lib/shapes/Transformer";
import {
  CARD_HEIGHT, CARD_RADIUS, CARD_TEXT, CARD_WIDTH, FONT_FAMILY, MAX_SCALE, MIN_SCALE,
  getImageGeometry, type ImageLayer, type ImageTransform, type TextSizes,
} from "./card-model";

type CardPreviewProps = {
  sceneRef: RefObject<KonvaGroup | null>;
  layers: ImageLayer[];
  activeLayer: ImageLayer | undefined;
  frameOnTop: boolean;
  sizes: TextSizes;
  onSelect: (id: string) => void;
  onTransform: (id: string, transform: Partial<ImageTransform>) => void;
};

export function CardPreview({
  sceneRef, layers, activeLayer, frameOnTop, sizes, onSelect, onTransform,
}: CardPreviewProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const transformerRef = useRef<KonvaTransformer>(null);
  const [previewScale, setPreviewScale] = useState(0);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const measure = () => setPreviewScale(viewport.getBoundingClientRect().width / CARD_WIDTH);
    const observer = new ResizeObserver(measure);
    measure();
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const transformer = transformerRef.current;
    const image = activeLayer && sceneRef.current?.findOne(`#${activeLayer.id}`);
    if (!transformer) return;
    transformer.nodes(image ? [image] : []);
    transformer.forceUpdate();
  }, [activeLayer, sceneRef]);

  const activeGeometry = activeLayer && getImageGeometry(activeLayer);
  const frame = (
    <Group listening={false}>
      <CardFrame />
    </Group>
  );

  return (
    <div
      ref={viewportRef}
      role="img"
      aria-label="Sample card preview. Use the image layer and typography controls to edit it."
      className="relative mx-auto aspect-[480/678] w-full max-w-[480px] overflow-hidden"
    >
      <div
        className="absolute left-0 top-0 origin-top-left touch-none"
        style={{ transform: `scale(${previewScale})` }}
      >
        <Stage
          width={CARD_WIDTH}
          height={CARD_HEIGHT}
          onPointerDown={(event) => {
            if (event.target === event.target.getStage()) onSelect("");
          }}
        >
          <Layer>
            <Group
              ref={sceneRef}
              clipFunc={(context) => context.roundRect(0, 0, CARD_WIDTH, CARD_HEIGHT, CARD_RADIUS)}
            >
              <CardBackground />
              {!frameOnTop && frame}
              {layers.map((layer) => {
                const { x, y, scale, rotation } = layer.transform;
                return (
                  <Group
                    key={layer.id}
                    id={layer.id}
                    x={x}
                    y={y}
                    scaleX={scale}
                    scaleY={scale}
                    rotation={rotation}
                    draggable
                    onPointerDown={() => onSelect(layer.id)}
                    onDragStart={() => onSelect(layer.id)}
                    onDragEnd={({ currentTarget }) => onTransform(layer.id, currentTarget.position())}
                    onTransformEnd={({ currentTarget }) => {
                      const scale = currentTarget.scaleX();
                      const rotation = ((currentTarget.rotation() % 360 + 540) % 360) - 180;
                      currentTarget.scaleY(scale);
                      currentTarget.rotation(rotation);
                      onTransform(layer.id, {
                        ...currentTarget.position(),
                        scale,
                        rotation,
                      });
                    }}
                  >
                    <KonvaImage image={layer.image} {...getImageGeometry(layer)} />
                  </Group>
                );
              })}
              {frameOnTop && frame}
              <CardDetails sizes={sizes} />
            </Group>
          </Layer>
          <Layer>
            <Transformer
              ref={transformerRef}
              enabledAnchors={["top-left", "top-right", "bottom-left", "bottom-right"]}
              keepRatio
              shiftBehavior="none"
              flipEnabled={false}
              anchorSize={14}
              anchorStroke="#05487e"
              borderStroke="#54c9ff"
              rotateAnchorOffset={28}
              boundBoxFunc={(previous, next) => {
                if (!activeGeometry) return previous;
                const scale = next.width / activeGeometry.width;
                return scale < MIN_SCALE || scale > MAX_SCALE ? previous : next;
              }}
            />
          </Layer>
        </Stage>
      </div>
    </div>
  );
}

function CardBackground() {
  return (
    <Group listening={false}>
      <Rect
        width={CARD_WIDTH}
        height={CARD_HEIGHT}
        fillLinearGradientStartPoint={{ x: 0, y: 0 }}
        fillLinearGradientEndPoint={{ x: CARD_WIDTH, y: CARD_HEIGHT }}
        fillLinearGradientColorStops={[0, "#16384c", 0.53, "#102842", 1, "#081623"]}
      />
      <Circle x={333} y={272} radius={172} fill="#234b60" opacity={0.6} />
      <Line points={[0, 490, 480, 160]} stroke="#4da59d" opacity={0.34} strokeWidth={2} />
      <Line points={[0, 528, 480, 198]} stroke="#4da59d" opacity={0.24} strokeWidth={2} />
    </Group>
  );
}

function CardFrame() {
  return (
    <>
      <Rect x={13} y={13} width={454} height={652} cornerRadius={19} stroke="#e7ce95" strokeWidth={2} />
      <Rect
        y={492}
        width={CARD_WIDTH}
        height={186}
        fillLinearGradientStartPoint={{ x: 0, y: 0 }}
        fillLinearGradientEndPoint={{ x: 0, y: 150 }}
        fillLinearGradientColorStops={[0, "rgba(8, 22, 35, 0)", 1, "#081623"]}
      />
    </>
  );
}

function CardDetails({ sizes }: { sizes: TextSizes }) {
  return (
    <Group listening={false}>
      {Array.from({ length: 5 }, (_, index) => (
        <Star key={index} x={196 + index * 22} y={630} numPoints={5} innerRadius={4} outerRadius={9} fill="#f0cc81" />
      ))}
      <Group x={383} y={44}>
        <Line points={[0, 0, 56, 0, 56, 41, 28, 59, 0, 41]} closed fill="#213b48" stroke="#e7ce95" strokeWidth={2} />
        <Line points={[15, 29, 28, 15, 41, 29, 28, 42]} closed fill="#f0cc81" />
      </Group>
      <Text
        x={33} y={34} width={164} text={CARD_TEXT.rating.text} fontFamily={FONT_FAMILY}
        fontSize={sizes.rating} fontStyle={CARD_TEXT.rating.weight} fill="#fff6df"
      />
      <Text
        x={41} y={123} width={100} text={CARD_TEXT.position.text} fontFamily={FONT_FAMILY}
        fontSize={sizes.position} fontStyle={CARD_TEXT.position.weight} fill="#f0cc81"
      />
      <Text
        x={29} y={555} width={422} height={58} align="center" verticalAlign="middle" wrap="none"
        text={CARD_TEXT.name.text} fontFamily={FONT_FAMILY} fontSize={sizes.name}
        fontStyle={CARD_TEXT.name.weight} fill="#fff6df"
      />
      <Text
        x={413} y={465} width={158} align="center" rotation={-90}
        text={CARD_TEXT.date.text} fontFamily={FONT_FAMILY} fontSize={sizes.date}
        fontStyle={CARD_TEXT.date.weight} fill="#fff6df"
      />
    </Group>
  );
}
