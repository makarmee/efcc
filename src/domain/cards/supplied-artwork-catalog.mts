import type { TemplateCatalog } from "./catalog.mts";
import type { CardType } from "./card-rules.mts";
import { developmentCatalog } from "./fixtures/development-catalog.mts";
import type { CardFrame, CardTemplate, RenderingLayer, TemplateTypography, TextLayout } from "./template.mts";

const series = {
  epic: { id: "supplied-epic", name: "Epic supplied artwork", cardType: "epic" },
  bigTime: { id: "supplied-big-time", name: "Big Time supplied artwork", cardType: "big-time" },
  bigTimeBallonDor: { id: "supplied-big-time-ballon-dor", name: "Big Time Ballon d’Or", cardType: "big-time" },
  bigTimeWorldCup: { id: "supplied-big-time-world-cup", name: "Big Time World Cup 26 (file label)", cardType: "big-time" },
  showTime: { id: "supplied-show-time", name: "Show Time supplied artwork", cardType: "show-time" },
  showTimeWorldCup: { id: "supplied-show-time-world-cup", name: "Show Time World Cup 26 (file label)", cardType: "show-time" },
  highlight: { id: "supplied-highlight", name: "Highlight supplied artwork", cardType: "highlight" },
} as const satisfies Record<string, TemplateCatalog["series"][number]>;

const legacyFrames = [
  { id: "supplied-frame-blue", name: "Blue", asset: { kind: "frame", id: "frame-art-blue", path: "/assets/legacy-card-art/frameblue.webp" }, embeddedStars: 5 },
  { id: "supplied-frame-blue-blue", name: "Blue / Blue", asset: { kind: "frame", id: "frame-art-blue-blue", path: "/assets/legacy-card-art/frameblueblue.webp" }, embeddedStars: 5 },
  { id: "supplied-frame-blue-gold", name: "Blue / Gold", asset: { kind: "frame", id: "frame-art-blue-gold", path: "/assets/legacy-card-art/framebluegold.webp" }, embeddedStars: 5 },
  { id: "supplied-frame-blue-orange", name: "Blue / Orange", asset: { kind: "frame", id: "frame-art-blue-orange", path: "/assets/legacy-card-art/frameblueorange.webp" }, embeddedStars: 5 },
] as const satisfies readonly CardFrame[];

function suppliedFrame(id: string, name: string, file: string, embeddedStars: 0 | 5, boosterLabel: string): CardFrame {
  return { id, name, asset: { kind: "frame", id, path: `/frames/${file}` }, embeddedStars, boosterLabel };
}

const epicFrames = [
  suppliedFrame("epic-frame-single-blue", "Gold rim", "epic_single_blue.png", 5, "Single blue booster"),
  suppliedFrame("epic-frame-blue-blue", "Gold rim · Blue / Blue", "epic_lime_blue_blue.png", 5, "Two blue boosters"),
  suppliedFrame("epic-frame-blue-orange", "Gold rim · Blue / Orange", "epic_lime_blue_orange.png", 5, "Blue and orange boosters"),
  suppliedFrame("epic-frame-blue-yellow", "Gold rim · Blue / Yellow", "epic_lime_blue_yellow.png", 5, "Blue and yellow boosters"),
];
const showTimeFrames = [
  suppliedFrame("show-time-frame-blue-blue", "Blue / Blue", "showtime_blue_blue.png", 5, "Two blue boosters"),
  suppliedFrame("show-time-frame-blue-orange", "Blue / Orange", "showtime_blue_orange.png", 5, "Blue and orange boosters"),
  suppliedFrame("show-time-frame-blue-yellow", "Blue / Yellow", "showtime_blue_yellow.png", 5, "Blue and yellow boosters"),
];
const highlightFrames = [
  suppliedFrame("highlight-frame-plain", "Plain", "highlight.png", 0, "No booster"),
  suppliedFrame("highlight-frame-single-blue", "Blue", "highlight_single_blue.png", 5, "Single blue booster"),
];
const framesByType = {
  epic: epicFrames,
  "big-time": epicFrames,
  "show-time": showTimeFrames,
  highlight: highlightFrames,
} satisfies Record<CardType, CardFrame[]>;
const legacyFrameIds = legacyFrames.map(({ id }) => id);

// Shared cmap coverage measured from each of the supplied faces.
const unicodeRange = "U+0, U+D, U+20-7E, U+A0-17F, U+18F, U+192, U+1CD-1DC, U+1F4-1F5, U+1FA-1FF, U+218-21B, U+237, U+259, U+2BC, U+2C6-2C7, U+2C9, U+2D8-2DD, U+300-304, U+306-308, U+30A-30C, U+312-313, U+323-328, U+32E, U+331, U+374-375, U+37E, U+384-38A, U+38C, U+38E-3A1, U+3A3-3CE, U+400-45F, U+490-493, U+496-497, U+49A-49D, U+4A2-4A3, U+4AE-4AF, U+4B2-4B3, U+4B8-4BB, U+4C0, U+4CF, U+4D8-4D9, U+4E8-4E9, U+E3F, U+1E80-1E85, U+1E9E, U+1EF2-1EF3, U+2010-2011, U+2013-2015, U+2017-201E, U+2020-2022, U+2026, U+2030, U+2032-2033, U+2039-203A, U+203C-203E, U+2044, U+2070, U+2074-208E, U+2099, U+20A0-20BF, U+2105, U+2113, U+2116-2117, U+2122, U+2126, U+212E, U+2153-2154, U+215B-215E, U+2166, U+2190-2199, U+2202, U+2206, U+220F, U+2211-2212, U+2215, U+2219-221A, U+221E, U+222B, U+2248, U+2260, U+2264-2265, U+2460-2473, U+25A0-25A1, U+25CA-25CB, U+25CF, U+FB00-FB04, U+FEFF";

function localFace(family: "eFootball Sans" | "eFootball Stencil", stem: string, fontWeight: number) {
  return {
    fontFamily: family, fontWeight,
    fontAsset: {
      kind: "font" as const, path: `/fonts/${stem}.woff2`,
      fallbackPaths: [`/fonts/${stem}.woff`, `/fonts/${stem}.ttf`],
      unicodeRange,
    },
  };
}

const sansRegular = localFace("eFootball Sans", "eFootballSans-Regular", 400);
const sansBold = localFace("eFootball Sans", "eFootballSans-Bold", 700);
const sansLight = localFace("eFootball Sans", "eFootballSans-Light", 300);
const stencilRegular = localFace("eFootball Stencil", "eFootballStencil-Regular", 400);
export const suppliedFontFaces = [sansRegular, sansBold, sansLight, stencilRegular];

function fontBand(size: number) {
  return { min: Math.round(size * 0.9), max: Math.round(size * 1.1) };
}

function calibratedText(
  face: ReturnType<typeof localFace>,
  size: number,
  legacyRange: { min: number; max: number },
  outline: number,
  layout: TextLayout,
): TemplateTypography["name"] {
  return {
    ...face, layout, color: "#ffffff", stroke: { color: "#151515", width: outline },
    shadow: { color: "#101010", opacity: 0.55, blur: 2.5, offsetX: 0, offsetY: 1.5 },
    fontSize: { default: size, ...fontBand(size), step: 1, legacyRange },
  };
}

// The reference art is 480 × 678. Supplied frames render proportionally at 480 px wide.
function referenceY(cardHeight: number, y: number) {
  const frameHeight = 480 * 2048 / 1452;
  return Math.round(cardHeight - frameHeight + y * frameHeight / 678);
}

function bigTimeTypography(height: number) {
  const center = (x: number, y: number, width: number): TextLayout =>
    ({ x, y: referenceY(height, y), width, align: "center", orientation: "horizontal", rotation: 0 });
  return {
    rating: calibratedText(stencilRegular, 95, { min: 24, max: 80 }, 2.5, center(0, 4, 174)),
    position: calibratedText(sansBold, 51, { min: 12, max: 40 }, 2, center(19, 97, 136)),
    name: calibratedText(sansBold, 54, { min: 16, max: 50 }, 1.75, center(18, 472, 444)),
    date: calibratedText(sansBold, 35, { min: 12, max: 32 }, 1.4, center(16, 435, 448)),
  };
}

function preservePreviousBand(field: TemplateTypography["name"], previousDefault: number): TemplateTypography["name"] {
  return { ...field, fontSize: { ...field.fontSize, legacyWholePixelRange: fontBand(previousDefault) } };
}

function suppliedTypography(height: number, cardType: TemplateCatalog["series"][number]["cardType"]): TemplateTypography {
  const { date, ...shared } = bigTimeTypography(height);
  if (cardType === "big-time") return { ...shared, date };
  if (cardType === "epic") return shared;

  // The 54 px glyphs move one pixel right and down in the unrotated run.
  const name: TemplateTypography["name"] = {
    ...shared.name,
    layout: { x: 117, y: referenceY(height, 278), width: 336, align: "left", orientation: "rotated", rotation: 90 },
  };
  if (cardType === "show-time") {
    return {
      rating: preservePreviousBand(shared.rating, 92),
      position: preservePreviousBand(shared.position, 50),
      name: preservePreviousBand(name, 48),
    };
  }
  return { ...shared, name };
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
  previous?: true;
  archived?: true;
};

function suppliedTemplate(entry: TemplateEntry): CardTemplate {
  const { height } = entry;
  const { cardType } = series[entry.series];
  const isBigTime = cardType === "big-time";
  const isShowTime = cardType === "show-time";
  const width = 480;
  const artworkBox = { x: 0, y: 0, width, height, verticalAlign: "bottom" } as const;
  const frameIds = entry.archived ? legacyFrameIds : framesByType[cardType].map(({ id }) => id);
  const separateStars = cardType === "highlight" && !entry.archived;
  return {
    id: entry.id,
    name: entry.name,
    seriesId: series[entry.series].id,
    provisional: true,
    dimensions: { width, height },
    background: { kind: "background", id: entry.backgroundId, path: entry.file },
    frameIds,
    defaultFrameId: frameIds[0],
    ...(entry.archived ? { archived: true } : entry.previous ? { savedFrameIds: legacyFrameIds } : {}),
    imageConstraints: {},
    stars: separateStars ? {
      mode: "frame-fallback", count: 5, asset: { kind: "decoration", path: "/assets/template-fixtures/five-stars.svg" },
      layout: { x: 166, y: height - 35, width: 148, height: 26 },
    } : { mode: "embedded" },
    layout: {
      frameFit: artworkBox,
      ...(!entry.previous && { backgroundFit: artworkBox }),
      contentClip: { mode: "frame" },
      imageFit: isBigTime || isShowTime ? { width: 405, height: 490 } : { width: 332, height: 356 },
      imageAnchor: { x: 240, y: 338 },
      teamMark: {
        x: 43, y: referenceY(height, 167), width: 88, height: 88,
        flagBorder: { color: "#ffffff", width: 1.5 },
        crestSlot: { x: 36, y: referenceY(height, 162), width: 100, height: 100 },
      },
    },
    typography: suppliedTypography(height, cardType),
    renderOrder: isBigTime ? [...foregroundFrame, "date"]
      : separateStars ? ["background", "player-images", "frame", "stars", "team", "rating", "position", "name"]
      : foregroundFrame,
  };
}

const entries = [
  { id: "supplied-epic-art-1", backgroundId: "background-epic-art-1", file: "/backgrounds/epic1.png", name: "Epic 1", series: "epic", height: 680 },
  { id: "supplied-epic-art-2", backgroundId: "background-epic-art-2", file: "/backgrounds/epic2.png", name: "Epic 2", series: "epic", height: 680 },
  { id: "supplied-epic-art-3", backgroundId: "background-epic-art-3", file: "/backgrounds/epic3.png", name: "Epic 3", series: "epic", height: 680 },
  { id: "supplied-epic-24", backgroundId: "background-epic-24", file: "/backgrounds/epic4.webp", name: "Epic 24", series: "epic", height: 688, previous: true },
  { id: "supplied-epic-art-5", backgroundId: "background-epic-art-5", file: "/backgrounds/epic5.jpg", name: "Epic 5", series: "epic", height: 680 },
  { id: "supplied-big-time-art-1", backgroundId: "background-big-time-art-1", file: "/backgrounds/bigtime1.png", name: "Big Time 1", series: "bigTime", height: 680 },
  { id: "supplied-big-time-art-2", backgroundId: "background-big-time-art-2", file: "/backgrounds/bigtime2.png", name: "Big Time 2", series: "bigTime", height: 680 },
  { id: "supplied-big-time-art-3", backgroundId: "background-big-time-art-3", file: "/backgrounds/bigtime3.webp", name: "Big Time 3 · Ballon d’Or", series: "bigTimeBallonDor", height: 688 },
  { id: "supplied-big-time-25", backgroundId: "background-big-time-25", file: "/backgrounds/bigtime4.webp", name: "Big Time 25", series: "bigTime", height: 688, previous: true },
  { id: "supplied-big-time-art-5", backgroundId: "background-big-time-art-5", file: "/backgrounds/bigtime5.jpg", name: "Big Time 5", series: "bigTime", height: 680 },
  { id: "supplied-big-time-24", backgroundId: "background-big-time-24", file: "/backgrounds/bigtime6.webp", name: "Big Time 24", series: "bigTime", height: 688, previous: true },
  { id: "supplied-big-time-art-7", backgroundId: "background-big-time-art-7", file: "/backgrounds/bigtime7.jpg", name: "Big Time 7", series: "bigTime", height: 688 },
  { id: "supplied-big-time-art-8", backgroundId: "background-big-time-art-8", file: "/backgrounds/bigtime8.png", name: "Big Time 8", series: "bigTime", height: 680 },
  { id: "supplied-big-time-art-9", backgroundId: "background-big-time-art-9", file: "/backgrounds/bigtime9.png", name: "Big Time 9", series: "bigTime", height: 680 },
  { id: "supplied-big-time-art-10", backgroundId: "background-big-time-art-10", file: "/backgrounds/bigtime10.png", name: "Big Time 10", series: "bigTime", height: 680 },
  { id: "supplied-big-time-art-11", backgroundId: "background-big-time-art-11", file: "/backgrounds/bigtime11.png", name: "Big Time 11", series: "bigTime", height: 680 },
  { id: "supplied-show-time-25", backgroundId: "background-show-time-25", file: "/backgrounds/showtime1 (1).webp", name: "Show Time 25", series: "showTime", height: 680, previous: true },
  { id: "supplied-show-time-art-2", backgroundId: "background-show-time-art-2", file: "/backgrounds/showtime2.jpeg", name: "Show Time 2", series: "showTime", height: 680 },
  { id: "supplied-show-time-art-3", backgroundId: "background-show-time-art-3", file: "/backgrounds/showtime3.png", name: "Show Time 3", series: "showTime", height: 680 },
  { id: "supplied-show-time-art-4", backgroundId: "background-show-time-art-4", file: "/backgrounds/showtime4.png", name: "Show Time 4", series: "showTime", height: 680 },
  { id: "supplied-show-time-24", backgroundId: "background-show-time-24", file: "/backgrounds/showtime5.webp", name: "Show Time 24", series: "showTime", height: 688, previous: true },
  { id: "supplied-highlight-art-1", backgroundId: "background-highlight-art-1", file: "/backgrounds/highlight1.jpg", name: "Highlight 1 artwork", series: "highlight", height: 680 },
  { id: "supplied-highlight-3", backgroundId: "background-highlight-3", file: "/backgrounds/highlight2.png", name: "Highlight 3", series: "highlight", height: 680, previous: true },
  { id: "supplied-highlight-2", backgroundId: "background-highlight-2", file: "/backgrounds/highlight3.webp", name: "Highlight 2", series: "highlight", height: 680, previous: true },
  { id: "supplied-highlight-art-4", backgroundId: "background-highlight-art-4", file: "/backgrounds/highight4.webp", name: "Highlight 4", series: "highlight", height: 680 },
  { id: "supplied-highlight-1", backgroundId: "background-highlight-1", file: "/backgrounds/highlight5.webp", name: "Highlight 1", series: "highlight", height: 680, previous: true },
  { id: "supplied-highlight-art-7", backgroundId: "background-highlight-art-7", file: "/backgrounds/highlight7.webp", name: "Highlight 7", series: "highlight", height: 680 },
  { id: "supplied-highlight-art-8", backgroundId: "background-highlight-art-8", file: "/backgrounds/highlight8.webp", name: "Highlight 8", series: "highlight", height: 680 },
  { id: "supplied-epic-27", backgroundId: "background-epic-27", file: "/backgrounds/highlight7.webp", name: "Epic 27", series: "epic", height: 680, previous: true, archived: true },
  { id: "supplied-epic-25", backgroundId: "background-epic-25", file: "/backgrounds/epic4.webp", name: "Epic 25", series: "epic", height: 688, previous: true, archived: true },
  { id: "supplied-epic-26", backgroundId: "background-epic-26", file: "/assets/legacy-card-art/epic26.webp", name: "Epic 26", series: "epic", height: 688, previous: true, archived: true },
  { id: "supplied-big-time-26", backgroundId: "background-big-time-26", file: "/assets/legacy-card-art/bigtime26.webp", name: "Big Time 26", series: "bigTime", height: 688, previous: true, archived: true },
  { id: "supplied-big-time-27", backgroundId: "background-big-time-27", file: "/assets/legacy-card-art/bigtime27.webp", name: "Big Time 27", series: "bigTime", height: 688, previous: true, archived: true },
  { id: "supplied-big-time-world-cup-26", backgroundId: "background-big-time-world-cup-26", file: "/backgrounds/highight4.webp", name: "Big Time World Cup 26", series: "bigTimeWorldCup", height: 680, previous: true, archived: true },
  { id: "supplied-show-time-22", backgroundId: "background-show-time-22", file: "/assets/legacy-card-art/showtime22.webp", name: "Show Time 22", series: "showTime", height: 680, previous: true, archived: true },
  { id: "supplied-show-time-23", backgroundId: "background-show-time-23", file: "/assets/legacy-card-art/showtime23.webp", name: "Show Time 23", series: "showTime", height: 688, previous: true, archived: true },
  { id: "supplied-show-time-26", backgroundId: "background-show-time-26", file: "/assets/legacy-card-art/showtime26.webp", name: "Show Time 26", series: "showTime", height: 688, previous: true, archived: true },
  { id: "supplied-show-time-27", backgroundId: "background-show-time-27", file: "/backgrounds/highlight8.webp", name: "Show Time 27", series: "showTime", height: 680, previous: true, archived: true },
  { id: "supplied-show-time-world-cup-26", backgroundId: "background-show-time-world-cup-26", file: "/backgrounds/highight4.webp", name: "Show Time World Cup 26", series: "showTimeWorldCup", height: 680, previous: true, archived: true },
] satisfies readonly TemplateEntry[];

export const suppliedArtworkCatalog = {
  series: Object.values(series),
  frames: [...legacyFrames, ...epicFrames, ...showTimeFrames, ...highlightFrames],
  templates: entries.map(suppliedTemplate),
} satisfies TemplateCatalog;

// Legacy IDs stay in the same registry so saved drafts resolve without migration.
export const mainCardCatalog = {
  series: [...suppliedArtworkCatalog.series, ...developmentCatalog.series],
  frames: [...suppliedArtworkCatalog.frames, ...developmentCatalog.frames],
  templates: [...suppliedArtworkCatalog.templates, ...developmentCatalog.templates.map((template) => ({ ...template, archived: true as const }))],
} satisfies TemplateCatalog;
