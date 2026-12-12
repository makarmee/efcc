import type { TemplateCatalog } from "./catalog.mts";
import { developmentCatalog } from "./fixtures/development-catalog.mts";
import type { CardFrame, CardTemplate, RenderingLayer, TemplateTypography, TextLayout } from "./template.mts";

const series = {
  epic: { id: "supplied-epic", name: "Epic supplied artwork", cardType: "epic" },
  bigTime: { id: "supplied-big-time", name: "Big Time supplied artwork", cardType: "big-time" },
  bigTimeWorldCup: { id: "supplied-big-time-world-cup", name: "Big Time World Cup 26 (file label)", cardType: "big-time" },
  showTime: { id: "supplied-show-time", name: "Show Time supplied artwork", cardType: "show-time" },
  showTimeWorldCup: { id: "supplied-show-time-world-cup", name: "Show Time World Cup 26 (file label)", cardType: "show-time" },
  highlight: { id: "supplied-highlight", name: "Highlight supplied artwork", cardType: "highlight" },
} as const satisfies Record<string, TemplateCatalog["series"][number]>;

const frames = [
  { id: "supplied-frame-blue", name: "Blue", asset: { kind: "frame", id: "frame-art-blue", path: "/backgrounds/frameblue.webp" }, embeddedStars: 5 },
  { id: "supplied-frame-blue-blue", name: "Blue / Blue", asset: { kind: "frame", id: "frame-art-blue-blue", path: "/backgrounds/frameblueblue.webp" }, embeddedStars: 5 },
  { id: "supplied-frame-blue-gold", name: "Blue / Gold", asset: { kind: "frame", id: "frame-art-blue-gold", path: "/backgrounds/framebluegold.webp" }, embeddedStars: 5 },
  { id: "supplied-frame-blue-orange", name: "Blue / Orange", asset: { kind: "frame", id: "frame-art-blue-orange", path: "/backgrounds/frameblueorange.webp" }, embeddedStars: 5 },
] as const satisfies readonly CardFrame[];

const provisionalFrameIds = frames.map(({ id }) => id);

// Shared cmap coverage measured from each of the supplied faces.
const unicodeRange = "U+0, U+D, U+20-7E, U+A0-17F, U+18F, U+192, U+1CD-1DC, U+1F4-1F5, U+1FA-1FF, U+218-21B, U+237, U+259, U+2BC, U+2C6-2C7, U+2C9, U+2D8-2DD, U+300-304, U+306-308, U+30A-30C, U+312-313, U+323-328, U+32E, U+331, U+374-375, U+37E, U+384-38A, U+38C, U+38E-3A1, U+3A3-3CE, U+400-45F, U+490-493, U+496-497, U+49A-49D, U+4A2-4A3, U+4AE-4AF, U+4B2-4B3, U+4B8-4BB, U+4C0, U+4CF, U+4D8-4D9, U+4E8-4E9, U+E3F, U+1E80-1E85, U+1E9E, U+1EF2-1EF3, U+2010-2011, U+2013-2015, U+2017-201E, U+2020-2022, U+2026, U+2030, U+2032-2033, U+2039-203A, U+203C-203E, U+2044, U+2070, U+2074-208E, U+2099, U+20A0-20BF, U+2105, U+2113, U+2116-2117, U+2122, U+2126, U+212E, U+2153-2154, U+215B-215E, U+2166, U+2190-2199, U+2202, U+2206, U+220F, U+2211-2212, U+2215, U+2219-221A, U+221E, U+222B, U+2248, U+2260, U+2264-2265, U+2460-2473, U+25A0-25A1, U+25CA-25CB, U+25CF, U+FB00-FB04, U+FEFF";

function localFace(family: "eFootball Sans" | "eFootball Stencil", stem: string, fontWeight: number) {
  return {
    fontFamily: family, fontWeight,
    fontAsset: {
      kind: "font" as const, path: `/${stem}.woff2`,
      fallbackPaths: [`/${stem}.woff`, `/${stem}.ttf`],
      unicodeRange,
    },
  };
}

const sansRegular = localFace("eFootball Sans", "eFootballSans-Regular", 400);
const sansBold = localFace("eFootball Sans", "eFootballSans-Bold", 700);
const sansLight = localFace("eFootball Sans", "eFootballSans-Light", 300);
const stencilRegular = localFace("eFootball Stencil", "eFootballStencil-Regular", 400);
export const suppliedFontFaces = [sansRegular, sansBold, sansLight, stencilRegular];

const lightText = "#fff8e9";
const typography = {
  name: {
    ...sansRegular, color: lightText, fontSize: { min: 16, default: 36, max: 50 },
    layout: { x: 30, y: 525, width: 420, align: "center", orientation: "horizontal", rotation: 0 },
  },
  rating: {
    ...stencilRegular, color: lightText, fontSize: { min: 24, default: 64, max: 80 },
    layout: { x: 34, y: 34, align: "left", orientation: "horizontal", rotation: 0 },
  },
  position: {
    ...sansBold, color: lightText, fontSize: { min: 12, default: 28, max: 40 },
    layout: { x: 40, y: 112, align: "left", orientation: "horizontal", rotation: 0 },
  },
} satisfies TemplateTypography;

function calibratedText(
  style: TemplateTypography["name"],
  size: number,
  outline: number,
  layout: TextLayout,
): TemplateTypography["name"] {
  return {
    ...style, layout, color: "#ffffff", stroke: { color: "#151515", width: outline },
    shadow: { color: "#101010", opacity: 0.55, blur: 2.5, offsetX: 0, offsetY: 1.5 },
    fontSize: {
      default: size, min: Math.round(size * 0.9), max: Math.round(size * 1.1), step: 1,
      legacyRange: { min: style.fontSize.min, max: style.fontSize.max },
    },
  };
}

// The reference art is 480 × 678. Supplied frames render proportionally at 480 px wide.
function referenceY(cardHeight: number, y: number) {
  const frameHeight = 480 * 2048 / 1452;
  return Math.round(cardHeight - frameHeight + y * frameHeight / 678);
}

function referenceTypography(height: number, bigTime: boolean): TemplateTypography {
  const center = (x: number, y: number, width: number): TextLayout =>
    ({ x, y: referenceY(height, y), width, align: "center", orientation: "horizontal", rotation: 0 });
  return {
    rating: calibratedText(typography.rating, bigTime ? 95 : 92, 2.5,
      center(0, bigTime ? 4 : 6, 174)),
    position: calibratedText(typography.position, bigTime ? 51 : 50, 2,
      center(19, bigTime ? 97 : 100, 136)),
    name: calibratedText({ ...typography.name, ...sansBold }, bigTime ? 54 : 48, 1.75, bigTime
      ? center(18, 472, 444)
      : { x: 116, y: referenceY(height, 279), width: 298, align: "left", orientation: "rotated", rotation: 90 }),
    ...(bigTime && {
      date: calibratedText({ ...typography.name, ...sansBold, fontSize: { min: 12, default: 22, max: 32 } },
        35, 1.4, center(16, 435, 448)),
    }),
  };
}

const foregroundFrame = [
  "background", "player-images", "frame", "team", "rating", "position", "name",
] as const satisfies readonly RenderingLayer[];

type TemplateEntry = {
  id: string;
  backgroundId: string;
  file: string;
  name: string;
  series: keyof typeof series;
  height: 680 | 688;
  overrides?: Pick<Partial<CardTemplate>, "layout" | "typography" | "renderOrder" | "frameIds" | "defaultFrameId">;
};

function suppliedTemplate(entry: TemplateEntry): CardTemplate {
  const { height, overrides } = entry;
  const { cardType } = series[entry.series];
  const isBigTime = cardType === "big-time";
  const isShowTime = cardType === "show-time";
  const hasOutlinedLayout = isBigTime || isShowTime;
  const width = 480;
  const teamSize = width * 88 / 480;
  return {
    id: entry.id,
    name: entry.name,
    seriesId: series[entry.series].id,
    provisional: true,
    dimensions: { width, height },
    background: { kind: "background", id: entry.backgroundId, path: `/backgrounds/${entry.file}` },
    frameIds: provisionalFrameIds,
    defaultFrameId: "supplied-frame-blue",
    imageConstraints: {},
    stars: { mode: "embedded" },
    layout: {
      frameFit: { x: 0, y: 0, width: 480, height, verticalAlign: "bottom" },
      contentClip: { mode: "frame" },
      imageFit: hasOutlinedLayout ? { width: 405, height: 490 } : { width: 332, height: 356 },
      imageAnchor: { x: 240, y: 338 },
      teamMark: {
        x: width * 87 / 480 - teamSize / 2,
        y: hasOutlinedLayout ? referenceY(height, 167) : Math.round(height * 180 / 678),
        width: teamSize,
        height: teamSize,
        flagBorder: { color: "#ffffff", width: 1.5 },
        ...(isBigTime && { crestSlot: { x: 36, y: referenceY(height, 162), width: 100, height: 100 } }),
      },
    },
    typography: hasOutlinedLayout ? referenceTypography(height, isBigTime) : typography,
    renderOrder: isBigTime ? [...foregroundFrame, "date"] : foregroundFrame,
    ...overrides,
  };
}

const entries = [
  { id: "supplied-epic-27", backgroundId: "background-epic-27", file: "epic27.webp", name: "Epic 27", series: "epic", height: 680 },
  { id: "supplied-epic-24", backgroundId: "background-epic-24", file: "epic24.webp", name: "Epic 24", series: "epic", height: 688 },
  { id: "supplied-epic-25", backgroundId: "background-epic-25", file: "epic25.webp", name: "Epic 25", series: "epic", height: 688 },
  { id: "supplied-epic-26", backgroundId: "background-epic-26", file: "epic26.webp", name: "Epic 26", series: "epic", height: 688 },
  { id: "supplied-big-time-24", backgroundId: "background-big-time-24", file: "bigtime24.webp", name: "Big Time 24", series: "bigTime", height: 688 },
  { id: "supplied-big-time-25", backgroundId: "background-big-time-25", file: "bigtime25.webp", name: "Big Time 25", series: "bigTime", height: 688 },
  { id: "supplied-big-time-26", backgroundId: "background-big-time-26", file: "bigtime26.webp", name: "Big Time 26", series: "bigTime", height: 688 },
  { id: "supplied-big-time-27", backgroundId: "background-big-time-27", file: "bigtime27.webp", name: "Big Time 27", series: "bigTime", height: 688 },
  { id: "supplied-big-time-world-cup-26", backgroundId: "background-big-time-world-cup-26", file: "bigtimeworldcup26.webp", name: "Big Time World Cup 26", series: "bigTimeWorldCup", height: 680 },
  { id: "supplied-show-time-22", backgroundId: "background-show-time-22", file: "showtime22.webp", name: "Show Time 22", series: "showTime", height: 680 },
  { id: "supplied-show-time-23", backgroundId: "background-show-time-23", file: "showtime23.webp", name: "Show Time 23", series: "showTime", height: 688 },
  { id: "supplied-show-time-24", backgroundId: "background-show-time-24", file: "showtime24.webp", name: "Show Time 24", series: "showTime", height: 688 },
  { id: "supplied-show-time-25", backgroundId: "background-show-time-25", file: "showtime25.webp", name: "Show Time 25", series: "showTime", height: 680 },
  { id: "supplied-show-time-26", backgroundId: "background-show-time-26", file: "showtime26.webp", name: "Show Time 26", series: "showTime", height: 688 },
  { id: "supplied-show-time-27", backgroundId: "background-show-time-27", file: "showtime27.webp", name: "Show Time 27", series: "showTime", height: 680 },
  { id: "supplied-show-time-world-cup-26", backgroundId: "background-show-time-world-cup-26", file: "showtimeworldcup26.webp", name: "Show Time World Cup 26", series: "showTimeWorldCup", height: 680 },
  { id: "supplied-highlight-1", backgroundId: "background-highlight-1", file: "highlight1.webp", name: "Highlight 1", series: "highlight", height: 680 },
  { id: "supplied-highlight-2", backgroundId: "background-highlight-2", file: "hightlight2.webp", name: "Highlight 2", series: "highlight", height: 680 },
  { id: "supplied-highlight-3", backgroundId: "background-highlight-3", file: "highlight3.png", name: "Highlight 3", series: "highlight", height: 680 },
] satisfies readonly TemplateEntry[];

export const suppliedArtworkCatalog = {
  series: Object.values(series),
  frames,
  templates: entries.map(suppliedTemplate),
} satisfies TemplateCatalog;

// Legacy IDs stay in the same registry so saved drafts resolve without migration.
export const mainCardCatalog = {
  series: [...suppliedArtworkCatalog.series, ...developmentCatalog.series],
  frames: [...suppliedArtworkCatalog.frames, ...developmentCatalog.frames],
  templates: [...suppliedArtworkCatalog.templates, ...developmentCatalog.templates],
} satisfies TemplateCatalog;
