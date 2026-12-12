import type { TemplateCatalog } from "../catalog.mts";
import type { CardTemplate, RenderingLayer, TemplateTypography } from "../template.mts";

const FIXTURE_ASSETS = "/assets/template-fixtures";
const plainFrame = "fixture-frame-plain";
const accentFrame = "fixture-frame-accent";
const embeddedFrame = "fixture-frame-stars";

const typography = {
  name: {
    fontFamily: "system-ui", fontWeight: 700, color: "#fff6df",
    fontSize: { min: 16, default: 42, max: 52 },
    layout: { x: 29, y: 555, align: "center", orientation: "horizontal", rotation: 0, width: 422 },
  },
  rating: {
    fontFamily: "system-ui", fontWeight: 700, color: "#fff6df",
    fontSize: { min: 24, default: 66, max: 80 },
    layout: { x: 33, y: 34, align: "left", orientation: "horizontal", rotation: 0 },
  },
  position: {
    fontFamily: "system-ui", fontWeight: 700, color: "#f0cc81",
    fontSize: { min: 12, default: 28, max: 40 },
    layout: { x: 41, y: 123, align: "left", orientation: "horizontal", rotation: 0 },
  },
} satisfies TemplateTypography;

const fixedOrder = [
  "background", "player-images", "frame", "stars", "team", "rating", "position", "name",
] as const satisfies readonly RenderingLayer[];

const shared = {
  dimensions: { width: 480, height: 678 },
  cornerRadius: 12,
  background: { kind: "background", path: `${FIXTURE_ASSETS}/background.svg` },
  layout: {
    teamMark: { x: 383, y: 44, width: 56, height: 56 },
    imageFit: { width: 280, height: 380 },
  },
  stars: {
    mode: "fixed", count: 5,
    asset: { kind: "decoration", path: `${FIXTURE_ASSETS}/five-stars.svg` },
    layout: { x: 184, y: 620, width: 112, height: 20 },
  },
  typography,
  renderOrder: fixedOrder,
} satisfies Pick<CardTemplate, "dimensions" | "cornerRadius" | "background" | "layout" | "stars" | "typography" | "renderOrder">;

export const developmentCatalog = {
  series: [
    { id: "fixture-epic-series", name: "Epic fixture series", cardType: "epic" },
    { id: "fixture-big-time-series", name: "Big Time fixture series", cardType: "big-time" },
    { id: "fixture-show-time-series", name: "Show Time fixture series", cardType: "show-time" },
    { id: "fixture-highlight-series", name: "Highlight fixture series", cardType: "highlight" },
    { id: "fixture-epic-studies", name: "Epic frame studies", cardType: "epic" },
  ],
  frames: [
    { id: plainFrame, name: "Plain fixture frame", asset: { kind: "frame", path: `${FIXTURE_ASSETS}/frame-plain.svg` }, embeddedStars: 0 },
    { id: accentFrame, name: "Accent fixture frame", asset: { kind: "frame", path: `${FIXTURE_ASSETS}/frame-accent.svg` }, embeddedStars: 0 },
    { id: embeddedFrame, name: "Fixture frame with stars", asset: { kind: "frame", path: `${FIXTURE_ASSETS}/frame-stars.svg` }, embeddedStars: 5 },
  ],
  templates: [
    {
      ...shared,
      id: "fixture-epic",
      name: "Epic fixture",
      seriesId: "fixture-epic-series",
      frameIds: [plainFrame, accentFrame],
      defaultFrameId: plainFrame,
      imageConstraints: { max: 3 },
    },
    {
      ...shared,
      id: "fixture-big-time",
      name: "Big Time fixture",
      seriesId: "fixture-big-time-series",
      frameIds: [plainFrame, accentFrame],
      defaultFrameId: plainFrame,
      imageConstraints: { max: 4 },
      typography: {
        ...typography,
        date: {
          fontFamily: "system-ui", fontWeight: 400, color: "#fff6df",
          fontSize: { min: 12, default: 22, max: 32 },
          layout: { x: 413, y: 465, align: "center", orientation: "rotated", rotation: -90, width: 158 },
        },
      },
      renderOrder: [...fixedOrder, "date"],
    },
    {
      ...shared,
      id: "fixture-show-time",
      name: "Show Time fixture",
      seriesId: "fixture-show-time-series",
      frameIds: [accentFrame],
      defaultFrameId: accentFrame,
      imageConstraints: {},
      typography: {
        ...typography,
        name: {
          ...typography.name,
          fontSize: { min: 16, default: 32, max: 40 },
          layout: { x: 418, y: 528, align: "center", orientation: "rotated", rotation: -90, width: 320 },
        },
      },
      renderOrder: ["background", "frame", "player-images", "stars", "team", "rating", "position", "name"],
    },
    {
      ...shared,
      id: "fixture-highlight",
      name: "Highlight fixture",
      seriesId: "fixture-highlight-series",
      frameIds: [embeddedFrame],
      defaultFrameId: embeddedFrame,
      imageConstraints: {},
      stars: { mode: "embedded" },
      renderOrder: ["background", "player-images", "frame", "team", "rating", "position", "name"],
    },
    {
      ...shared,
      id: "fixture-study-plain",
      name: "Plain frame study",
      seriesId: "fixture-epic-studies",
      frameIds: [plainFrame],
      defaultFrameId: plainFrame,
      imageConstraints: { max: 3 },
    },
    {
      ...shared,
      id: "fixture-study-accent",
      name: "Accent frame study",
      seriesId: "fixture-epic-studies",
      frameIds: [accentFrame],
      defaultFrameId: accentFrame,
      imageConstraints: { max: 3 },
    },
    {
      ...shared,
      id: "fixture-study-warm",
      name: "Warm canvas study",
      seriesId: "fixture-epic-studies",
      dimensions: { width: 640, height: 904 },
      cornerRadius: 16,
      background: { kind: "background", path: `${FIXTURE_ASSETS}/background-warm-study.svg` },
      thumbnail: { kind: "template-thumbnail", path: `${FIXTURE_ASSETS}/thumbnail-warm-study.svg` },
      frameIds: [accentFrame],
      defaultFrameId: accentFrame,
      imageConstraints: { max: 3 },
      layout: {
        teamMark: { x: 511, y: 59, width: 75, height: 75, align: "right", verticalAlign: "bottom", rotation: 8 },
        imageFit: { width: 373, height: 507 },
      },
      stars: { ...shared.stars, layout: { x: 245, y: 826, width: 150, height: 27 } },
      typography: {
        name: {
          ...typography.name,
          fontSize: { min: 20, default: 54, max: 68 },
          layout: { ...typography.name.layout, x: 39, y: 740, width: 562 },
        },
        rating: {
          ...typography.rating,
          layout: { ...typography.rating.layout, x: 44, y: 46 },
        },
        position: {
          ...typography.position,
          layout: { ...typography.position.layout, x: 55, y: 164 },
        },
      },
      renderOrder: ["background", "player-images", "stars", "frame", "team", "rating", "position", "name"],
    },
  ],
} satisfies TemplateCatalog;
