const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");
const { connect } = require("./card-gallery.browser.cjs");

const origin = process.env.EFCC_QA_URL ?? "http://localhost:3000/editor";
const output = path.resolve(process.env.EFCC_QA_OUTPUT ?? "build/phase-13.4");
const nationalInput = 'aside input[type="search"]';
const modeLabel = 'aside fieldset label:has(input[name$="-mode"])';
const option = 'aside [role="option"]';
const fixturesOnly = process.env.EFCC_QA_FIXTURES_ONLY === "1";
const defaultClubs = fixturesOnly
  ? ["Alder Rovers", "Atlético de Bruma", "Bruma Athletic", "Cedar Vale FC", "Harbor United"]
  : ["Real Madrid", "Barcelona", "Manchester United", "Bayern Munich", "AC Milan"];
const defaultNations = ["Argentina", "Brazil", "France", "Portugal", "Germany"];
const representative = [
  ["epic", [["Afghanistan","af",3/2], ["IRN","ir",7/4,true], ["Brazil","br",10/7], ["Argentina","ar",8/5]]],
  ["highlight", [["Japan","jp",3/2], ["CHE","ch",1], ["Nepal","np",71.571/87.246,true], ["Qatar","qa",28/11]]],
  ["show-time", [["USA","us",19/10], ["UK","gb",2,true], ["England","gb-eng",5/3], ["Scotland","gb-sct",5/3]]],
  ["big-time", [["Wales","gb-wls",5/3], ["Northern Ireland","gb-nir",2], ["Palestine","ps",2], ["Holy See","va",1,true]]],
];

async function main() {
  fs.mkdirSync(output, { recursive: true });
  const edge = await connect(Number(process.env.EFCC_QA_EDGE_PORT ?? 9336));
  const { send, eval: run, waitFor } = edge;
  const results = { scroll: [], performance: {}, previews: [], exports: [] };
  const failures = [];
  edge.events["Runtime.exceptionThrown"] = ({ exceptionDetails }) => failures.push(exceptionDetails.text);

  async function click(selector, text) {
    const { x, y } = await run((selector, text) => {
      const node = [...document.querySelectorAll(selector)].find(item =>
        item.getClientRects().length && (!text || item.textContent.trim() === text));
      if (!node) throw Error("Missing control " + (text ?? selector));
      node.scrollIntoView({ block: "center" });
      const bounds = node.getBoundingClientRect();
      return { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
    }, selector, text);
    await send("Input.dispatchMouseEvent", { type: "mousePressed", button: "left", clickCount: 1, x, y });
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", button: "left", clickCount: 1, x, y });
  }

  function key(key, code) {
    const event = { key, code: key, windowsVirtualKeyCode: code };
    return send("Input.dispatchKeyEvent", { ...event, type: "keyDown" })
      .then(() => send("Input.dispatchKeyEvent", { ...event, type: "keyUp" }));
  }

  async function capture(name) {
    const { data } = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    fs.writeFileSync(path.join(output, name + ".png"), Buffer.from(data, "base64"));
  }

  const ready = () => waitFor(() => document.querySelector("main")?.getAttribute("aria-busy") === "false"
    && Boolean(document.querySelector("main canvas")));
  const browse = () => click("aside button", "Browse teams");

  async function updateQuery(query) {
    await run((selector, text) => {
      const input = document.querySelector(selector);
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, text);
      window.qaQueryStart = performance.now();
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }, nationalInput, query);
  }

  async function search(query) {
    await updateQuery(query);
    return waitFor(() => {
      const item = document.querySelector('aside [role="option"]');
      return item && {
        name: item.querySelector(".font-semibold").textContent,
        time: Math.round((performance.now() - window.qaQueryStart) * 10) / 10,
      };
    });
  }

  function resultNames() {
    return run(selector => [...document.querySelectorAll(selector)].map(item => item.querySelector(".font-semibold").textContent), option);
  }

  async function verifyDefaults(expected, assetPrefix) {
    assert.deepEqual(await resultNames(), expected);
    await waitFor((selector, assetPrefix) => {
      const rows = [...document.querySelectorAll(selector)];
      return rows.length === 5 && rows.every(row => {
        const image = row.querySelector("img");
        return image?.naturalWidth > 0 && new URL(image.currentSrc).pathname.startsWith(assetPrefix);
      });
    }, option, assetPrefix);
    assert.ok(await run(selector => {
      const list = document.querySelector(selector)?.parentElement;
      return list.scrollWidth === list.clientWidth && document.documentElement.scrollWidth === innerWidth
        && ![...document.querySelectorAll("aside button")].some(button => /^(Show more|Next results|Previous results)$/.test(button.innerText));
    }, option));
  }

  function measureScroll() {
    return run(() => {
      const active = document.querySelector('aside input[name$="-mode"]:checked');
      const sidebar = document.querySelector('aside [role="region"]');
      const preview = document.querySelector("main canvas");
      const selection = document.querySelector('[aria-label="Current team"]');
      return {
        page: scrollY, extent: document.documentElement.scrollHeight,
        sidebar: sidebar?.scrollTop ?? null,
        preview: preview?.getBoundingClientRect().top,
        mode: active.parentElement.innerText,
        focusInsideTile: document.activeElement.offsetParent === active.parentElement,
        selection: selection.innerText,
      };
    });
  }

  async function switchMode(target, scenario, keyboard = false) {
    await run((selector, target) => [...document.querySelectorAll(selector)]
      .find(item => item.textContent.trim() === target).scrollIntoView({ block: "center" }), modeLabel, target);
    const before = await measureScroll();
    if (keyboard) await key(target === "Club" ? "ArrowLeft" : "ArrowRight", target === "Club" ? 37 : 39);
    else await click(modeLabel, target);
    await waitFor(target => document.querySelector('aside input[name$="-mode"]:checked')?.parentElement.innerText === target, target);
    await delay(200);
    const after = await measureScroll();
    assert.equal(after.page, before.page, scenario);
    assert.equal(after.sidebar, before.sidebar, scenario);
    assert.equal(after.preview, before.preview, scenario);
    assert.equal(after.selection, before.selection, scenario);
    assert.ok(after.focusInsideTile, scenario);
    if (scenario.startsWith("desktop")) assert.equal(after.extent, 900, scenario);
    else if (scenario.includes("no-selection")) assert.equal(after.extent, before.extent, scenario);
    results.scroll.push({ scenario, before, after });
  }

  async function choose(query, expected) {
    const first = await search(query);
    assert.equal(first.name, expected);
    await click(option);
    await waitFor(() => !document.querySelector('aside input[type="search"]'));
    return first;
  }

  async function openTeamPanel(mobile) {
    await click(mobile ? 'aside [role="tab"]' : "aside summary", mobile ? "Team" : "Club / National Team");
  }

  async function verifySwitches(mobile) {
    const viewport = mobile ? "mobile" : "desktop";
    await send("Emulation.setDeviceMetricsOverride", {
      width: mobile ? 390 : 1440, height: mobile ? 844 : 900, deviceScaleFactor: 1, mobile,
    });
    await send("Page.navigate", { url: origin });
    await ready();
    if (!mobile) {
      results.performance.startup = await run(() => ({
        readyObservedMs: Math.round(performance.now()),
        flagRequests: performance.getEntriesByType("resource").filter(entry => entry.name.includes("/assets/flags/")).length,
        navigationTransferBytes: performance.getEntriesByType("navigation")[0]?.transferSize,
      }));
      assert.equal(results.performance.startup.flagRequests, 0);
    }
    await openTeamPanel(mobile);
    if (await run(() => [...document.querySelectorAll("aside button")].some(button => button.textContent.trim() === "Clear selection"))) {
      await click("aside button", "Clear selection");
    }
    await browse();
    const clubPath = fixturesOnly ? "/assets/clubs/fixtures/" : "/assets/clubs/local/";
    await verifyDefaults(defaultClubs, clubPath);
    await search(fixturesOnly ? "a" : "england");
    assert.equal((await resultNames()).length, 5);
    await updateQuery("");
    await verifyDefaults(defaultClubs, clubPath);
    await capture("club-defaults-" + viewport);
    await switchMode("National team", viewport + "-no-selection-club-to-national");
    await verifyDefaults(defaultNations, "/assets/flags/");
    if (!mobile) {
      results.performance.nationalOpen = await run(() => {
        const assets = performance.getEntriesByType("resource").filter(entry => entry.name.includes("/assets/flags/"));
        return { renderedRows: document.querySelectorAll('aside [role="option"]').length,
          flagRequests: assets.length, flagTransferBytes: assets.reduce((sum, entry) => sum + entry.transferSize, 0),
          allLocal: assets.every(entry => new URL(entry.name).origin === location.origin) };
      });
      assert.equal(results.performance.nationalOpen.renderedRows, 5);
      assert.ok(results.performance.nationalOpen.flagRequests <= 5 && results.performance.nationalOpen.allLocal);
    }
    await switchMode("Club", viewport + "-no-selection-national-to-club", true);
    await choose(fixturesOnly ? "Quayside Harbor" : "Arsenal", fixturesOnly ? "Harbor United" : "Arsenal");
    if (!mobile && !fixturesOnly) {
      await waitFor(() => document.querySelector("[data-save-status]")?.dataset.saveStatus === "saved");
      await send("Page.reload");
      await ready();
      await openTeamPanel(false);
      await waitFor(() => {
        const team = document.querySelector('[aria-label="Current team"]');
        const crest = team?.querySelector("img");
        return team?.textContent.includes("Arsenal") && crest?.naturalWidth > 0
          && crest.currentSrc.endsWith("/club-england-arsenal-582ac4ca7e52fe78.svg");
      });
    }
    await browse();
    await switchMode("National team", viewport + "-club-selected");
    await choose("Brazil", "Brazil");
    await browse();
    await switchMode("Club", viewport + "-national-selected");
    await switchMode("National team", viewport + "-national-selected-keyboard", true);
    assert.deepEqual(await run(selector => [...document.querySelectorAll(`${selector}[aria-selected="true"]`)]
      .map(item => item.querySelector(".font-semibold").textContent), option), ["Brazil"]);
    await search("a");
    assert.equal((await resultNames()).length, 5);
    await updateQuery("zzzzzz");
    await waitFor(() => [...document.querySelectorAll('aside [role="status"]')]
      .some(item => item.textContent.trim() === "No national teams match your search."));
    assert.deepEqual(await resultNames(), []);
    await updateQuery("");
    await verifyDefaults(defaultNations, "/assets/flags/");
    await run(selector => document.querySelector(selector).focus(), nationalInput);
    await key("ArrowUp", 38);
    assert.match(await run(selector => document.querySelector(selector).getAttribute("aria-activedescendant"), nationalInput), /-nation-ger$/);
    await key("ArrowDown", 40);
    assert.match(await run(selector => document.querySelector(selector).getAttribute("aria-activedescendant"), nationalInput), /-nation-arg$/);
    await capture("national-defaults-" + viewport);
    const sample = await search("QAT");
    assert.equal(sample.name, "Qatar");
    assert.deepEqual(await resultNames(), ["Qatar"]);
    results.performance[viewport + "QueryMs"] = sample.time;
    await run(selector => document.querySelector(selector).scrollIntoView({ block: "center" }), nationalInput);
    await waitFor(() => Boolean(document.querySelector('aside [role="option"] img')?.naturalWidth));
    await capture("national-selector-" + viewport);
    await key("Escape", 27);
    await waitFor(() => document.activeElement?.textContent.trim() === "Browse teams");
  }

  async function applyAction(action, ...args) {
    return run((action, args) => window.efccTeamQa.getState().actions[action](...args), action, args);
  }

  async function preview(urlCode, ratio) {
    const details = await waitFor(code => {
      const stage = window.Konva?.stages.find(stage => stage.findOne("#team-mark"));
      const mark = stage?.findOne("#team-mark");
      const border = stage?.findOne("#team-border");
      if (!mark?.image()?.src.endsWith("/" + code + ".svg") || !border) return;
      const rect = [mark.x(), mark.y(), mark.width(), mark.height()];
      const context = mark.getLayer().toCanvas({ x: mark.getParent().x(), y: mark.getParent().y(), width: 88, height: 88, pixelRatio: 2 })
        .getContext("2d");
      const edge = context.getImageData(Math.ceil(mark.x() * 2), Math.round((mark.y() + mark.height() / 2) * 2), 1, 1).data;
      return { rect, border: border.getClassName(), stroke: border.strokeWidth(), edge: [...edge],
        x: border.x(), y: border.y(), w: border.width(), h: border.height() };
    }, urlCode);
    const [x, y, width, height] = details.rect;
    assert.ok(Math.abs(width / height - ratio) < 1e-8, urlCode);
    assert.ok(Math.abs(2 * x + width - 88) < 1e-8 && Math.abs(2 * y + height - 88) < 1e-8, urlCode);
    assert.ok(details.edge.slice(0,3).every(channel => channel >= 245), JSON.stringify(details));
    if (urlCode === "np") {
      assert.equal(details.border, "Line");
      assert.equal(details.stroke, 3);
    } else {
      assert.equal(details.border, "Rect");
      assert.equal(details.stroke, 1.5);
      assert.ok(Math.abs(details.x - 0.75 - x) < 1e-8);
      assert.ok(Math.abs(details.y - 0.75 - y) < 1e-8);
      assert.ok(Math.abs(details.w + 1.5 - width) < 1e-8);
      assert.ok(Math.abs(details.h + 1.5 - height) < 1e-8);
    }
    results.previews.push({ flag: urlCode, ...details });
  }

  async function download(urlCode, scale) {
    await run(() => {
      window.phasePng = undefined;
      [...document.querySelectorAll("header button")].find(button => button.innerText === "Export").click();
    });
    await waitFor(() => Boolean(document.querySelector("dialog[open] input[type=radio]")));
    await run(scale => {
      document.querySelector(`dialog input[value="${scale}"]`).click();
    }, scale);
    await run(() => {
      [...document.querySelectorAll("dialog button")].find(button => button.innerText === "Download PNG").click();
    });
    const data = await waitFor(async scale => {
      if (!window.phasePng) return;
      const bitmap = await createImageBitmap(window.phasePng);
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(bitmap, 0, 0);
      bitmap.close();
      const stage = window.Konva.stages.find(item => item.findOne("#team-mark"));
      const layer = stage.findOne("#card-composition");
      const preview = layer.toCanvas({ x: 0, y: 0, width: stage.width(), height: stage.height(), pixelRatio: scale });
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      const expected = preview.getContext("2d").getImageData(0, 0, preview.width, preview.height).data;
      return { width: canvas.width, height: canvas.height, same: pixels.length === expected.length && pixels.every((byte, i) => byte === expected[i]),
        png: await new Promise(resolve => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.readAsDataURL(window.phasePng); }) };
    }, scale);
    assert.ok(data.same, `${urlCode} ${scale}× must match the preview`);
    const { png, ...metrics } = data;
    fs.mkdirSync(path.join(output, "exports"), { recursive: true });
    fs.writeFileSync(path.join(output, "exports", `${urlCode}-${scale}x.png`), Buffer.from(png.split(",")[1], "base64"));
    results.exports.push({ flag: urlCode, scale, ...metrics });
    await run(() => [...document.querySelectorAll("dialog button")].find(button => button.innerText === "Close").click());
    await waitFor(() => !document.querySelector("dialog[open]"));
  }

  try {
    await send("Runtime.enable");
    const theme = process.env.EFCC_QA_THEME;
    if (theme) {
      assert.ok(["light", "dark"].includes(theme), "EFCC_QA_THEME must be light or dark");
      await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: theme }] });
    }
    await verifySwitches(false);
    if (theme) assert.equal(await run(() => document.documentElement.dataset.theme), theme);
    await verifySwitches(true);
    if (theme) assert.equal(await run(() => document.documentElement.dataset.theme), theme);
    const crestStatus = await run(async () => (await fetch("/assets/clubs/local/club-spain-real-madrid-e7c1d729b4466811.svg")).status);
    assert.equal(crestStatus, fixturesOnly ? 404 : 200);
    await send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1050, deviceScaleFactor: 1, mobile: false });
    await waitFor(() => Boolean(document.querySelector("aside details")));
    await run(async () => {
      const main = document.querySelector("main");
      for (let fiber = main[Object.keys(main).find(key => key.startsWith("__reactFiber$"))]; fiber; fiber = fiber.return) {
        const value = fiber.memoizedProps?.value;
        if (value?.getProjectEpoch && value.selectors) { window.efccTeamQa = value; break; }
      }
      const input = document.querySelector("aside input[type=file]");
      const canvas = document.createElement("canvas");
      canvas.width = 120;
      canvas.height = 160;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#5d258f";
      ctx.fillRect(22, 18, 76, 133);
      const transfer = new DataTransfer();
      transfer.items.add(new File([await new Promise(resolve => canvas.toBlob(resolve))], "sample.png", { type: "image/png" }));
      input.files = transfer.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
      const create = URL.createObjectURL;
      URL.createObjectURL = function(blob) { if (blob.type === "image/png") window.phasePng = blob; return create.call(URL, blob); };
      const click = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function() { if (!this.download) click.call(this); };
    });
    await waitFor(() => window.efccTeamQa.getState().project.images.length === 1);
    await applyAction("setPlayerName", "World Flag");
    await applyAction("setOverallRating", 105);
    await applyAction("setPlayerPosition", "CF");
    await openTeamPanel(false);
    for (const [type, flags] of representative) {
      await applyAction("requestSelection", { kind: "card-type", cardType: type });
      if (type === "big-time") await applyAction("setCardDate", "2026-06-23");
      for (const [query, code, ratio, multiScale] of flags) {
        await browse();
        const match = await search(query);
        assert.ok(match.name.length > 0);
        await click(option);
        await waitFor(() => !document.querySelector('aside input[type="search"]'));
        await preview(code, ratio);
        for (const scale of multiScale ? [1, 2, 3] : [1]) await download(code, scale);
        console.log(`${type}: ${code} matched preview at ${multiScale ? "1x, 2x, 3x" : "1x"}`);
      }
    }
    await waitFor(() => document.querySelector("[data-save-status]")?.dataset.saveStatus === "saved");
    const saved = await run(() => window.efccTeamQa.getState().project);
    await send("Page.reload");
    await ready();
    await preview("va", 1);
    assert.deepEqual(await run(() => {
      const main = document.querySelector("main");
      for (let fiber = main[Object.keys(main).find(key => key.startsWith("__reactFiber$"))]; fiber; fiber = fiber.return) {
        const value = fiber.memoizedProps?.value;
        if (value?.getProjectEpoch && value.selectors) return value.getState().project;
      }
    }), saved);
    assert.deepEqual(failures, []);
    results.restored = true;
    console.log("Scroll, lazy requests, flag geometry, exports and IndexedDB restoration passed.");
  } finally {
    fs.writeFileSync(path.join(output, "edge-results.json"), JSON.stringify(results, null, 2) + "\n");
    edge.ws.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
