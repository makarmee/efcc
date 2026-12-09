import assert from "node:assert/strict";
import { test } from "node:test";
import { currentFieldDraft, parseNumericInput } from "../src/components/editor/field-input-model.mts";
import { getPreviewTextPlacement } from "../src/components/preview/preview-model.mts";
import { templateCatalogSchema } from "../src/domain/cards/catalog.mts";
import { developmentCatalog } from "../src/domain/cards/fixtures/development-catalog.mts";
import { countPlayerNameCharacters, PLAYER_NAME_LIMIT, playerInfoSchema } from "../src/domain/cards/player.mts";
import type { TextLayout } from "../src/domain/cards/template.mts";
import { createEditorStore } from "../src/stores/editor-store.mts";

const catalog = templateCatalogSchema.parse(developmentCatalog);

test("the player name counter uses the domain code point limit for blank and Unicode names", () => {
  const name = "𠀀".repeat(PLAYER_NAME_LIMIT);
  assert.equal(countPlayerNameCharacters(""), 0);
  assert.equal(countPlayerNameCharacters(name), PLAYER_NAME_LIMIT);
  assert.equal(countPlayerNameCharacters("é e\u0301"), 4);
  assert.equal(playerInfoSchema.shape.name.parse(name), name);
  assert.equal(playerInfoSchema.shape.name.safeParse(name + "é").success, false);
});

test("the numeric editor parses whole rating text and leaves intermediate text uncommitted", () => {
  for (const value of ["", "9.0", "90e0", "-", "+", "99abc", "9 ".repeat(3)]) {
    assert.equal(parseNumericInput(value, false), undefined);
  }
  assert.equal(parseNumericInput("90", false), 90);
  assert.equal(parseNumericInput("112", false), 112);
  const store = createEditorStore(catalog);
  const { actions } = store.getState();
  assert.equal(actions.setOverallRating(90).status, "applied");
  const before = store.getState().project;
  assert.equal(actions.setOverallRating(parseNumericInput("113", false)!).status, "invalid-input");
  assert.equal(store.getState().project, before);
});

test("exact font size input supports fractional values without accepting partial numbers", () => {
  assert.equal(parseNumericInput(".5", true), 0.5);
  assert.equal(parseNumericInput("40.25", true), 40.25);
  for (const value of ["", ".", "50.", "4,5", "Infinity", "1".repeat(350)]) {
    assert.equal(parseNumericInput(value, true), undefined);
  }
  const store = createEditorStore(catalog);
  const { actions } = store.getState();
  assert.equal(actions.setFontSize("name", 40.25).status, "applied");
  assert.equal(actions.setFontSize("rating", 75).status, "applied");
  assert.equal(actions.resetFontSize("name").status, "applied");
  assert.deepEqual(store.getState().project.typography, { name: 42, rating: 75, position: 28 });
});

test("temporary input follows project snapshots across transitions, resets and replacements", () => {
  const store = createEditorStore(catalog);
  const { actions } = store.getState();
  const initial = store.getState().project;
  const draft = { snapshot: initial, value: "9", error: "Choose a whole rating." };
  actions.setPreviewZoom(1.5);
  assert.equal(currentFieldDraft(draft, store.getState().project), draft);
  actions.requestSelection({ kind: "card-type", cardType: "big-time" });
  assert.equal(currentFieldDraft(draft, store.getState().project), null);
  const dateDraft = { snapshot: store.getState().project, value: "", error: "Enter a calendar date." };
  assert.equal(actions.replaceProject({ ...dateDraft.snapshot, player: { ...dateDraft.snapshot.player, name: "New player" } }).status, "applied");
  assert.equal(store.getState().project.player.date, undefined);
  assert.equal(currentFieldDraft(dateDraft, store.getState().project), null);
  const replacementDraft = { snapshot: store.getState().project, value: "114" };
  actions.resetProject();
  assert.equal(currentFieldDraft(replacementDraft, store.getState().project), null);
});

const canvas = { width: 480, height: 678 };
const horizontal = { x: 29, y: 550, align: "center", orientation: "horizontal", rotation: 0, width: 422 } satisfies TextLayout;

test("text placement keeps the full glyph run for clipping and preserves template alignment", () => {
  assert.deepEqual(getPreviewTextPlacement(horizontal, { width: 150, height: 40 }, canvas), {
    textWidth: 422, offset: 0, overflow: false,
  });
  assert.deepEqual(getPreviewTextPlacement(horizontal, { width: 530, height: 48 }, canvas), {
    textWidth: 530, offset: -54, overflow: true,
  });
  assert.deepEqual(getPreviewTextPlacement({ ...horizontal, align: "right" }, { width: 530, height: 48 }, canvas), {
    textWidth: 530, offset: -108, overflow: true,
  });
  assert.equal(getPreviewTextPlacement({ ...horizontal, height: 25 }, { width: 120, height: 48 }, canvas).overflow, true);
});

test("rotated and unconstrained text checks use card coordinates", () => {
  const rotated = { x: 418, y: 528, align: "center", orientation: "rotated", rotation: -90, width: 320 } satisfies TextLayout;
  assert.equal(getPreviewTextPlacement(rotated, { width: 160, height: 40 }, canvas).overflow, false);
  assert.equal(getPreviewTextPlacement(rotated, { width: 160, height: 64 }, canvas).overflow, true);
  assert.equal(getPreviewTextPlacement({ ...horizontal, x: 450, width: undefined }, { width: 45, height: 30 }, canvas).overflow, true);
});
