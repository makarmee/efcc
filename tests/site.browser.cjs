const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const path = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");
const { connect } = require("./card-gallery.browser.cjs");

const origin = process.env.EFCC_QA_SITE_ORIGIN ?? "http://localhost:3355";
const output = process.env.EFCC_QA_SITE_OUTPUT ?? "build/phase-13.5/screenshots";
const routes = {
  "/": "eFootball Card Creator",
  "/editor": "Card Editor",
  "/about": "About",
  "/credits": "Credits & Licenses",
  "/privacy": "Privacy Policy",
  "/terms": "Terms of Use",
  "/help": "Help & Guide",
};
const publicRoutes = Object.keys(routes).filter(route => route !== "/editor");
const restrictedAssets = /\/(?:backgrounds|frames|fonts|assets\/(?:legacy-card-art|template-fixtures|flags|clubs))\//;

async function main() {
  await fs.mkdir(output, { recursive: true });
  const { ws, send, eval: run, waitFor } = await connect(Number(process.env.EFCC_QA_EDGE_PORT ?? 9345));
  const report = { routes: {}, performance: {} };
  const browser = await send("Browser.getVersion");
  report.browser = browser.product + " / " + browser.userAgent;

  const navigate = async (route) => {
    const { errorText } = await send("Page.navigate", { url: origin + route });
    assert.equal(errorText, undefined);
    await waitFor((origin, route) => location.href === origin + route && document.readyState === "complete", origin, route);
  };
  const size = (width, height, mobile) =>
    send("Emulation.setDeviceMetricsOverride", { width, height, mobile, deviceScaleFactor: 1 });
  const press = async (key, code, windowsVirtualKeyCode) => {
    const text = key === "Enter" ? "\r" : key === " " ? " " : undefined;
    await send("Input.dispatchKeyEvent", { type: "keyDown", key, code, windowsVirtualKeyCode, text });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode });
  };
  const editorReady = () => waitFor(() =>
    document.querySelector("main")?.getAttribute("aria-busy") === "false" && Boolean(document.querySelector("canvas")));
  const chooseTheme = async (value, scope) => {
    await run(scope => document.querySelector(scope + " .theme-trigger").click(), scope);
    await waitFor(scope => Boolean(document.querySelector(scope + ' [role="menuitemradio"][aria-checked="true"]')), scope);
    await run((value, scope) => {
      const choice = [...document.querySelectorAll(scope + ' [role="menuitemradio"]')]
        .find(option => option.textContent.trim().toLowerCase() === value);
      choice.click();
    }, value, scope);
    await waitFor(value => localStorage.getItem("theme") === value, value);
  };
  const capture = async (name, full = false) => {
    const clip = await run(async full => {
      await document.fonts.ready;
      await Promise.all([...document.images].filter(image => {
        const bounds = image.getBoundingClientRect();
        return bounds.width > 0 && (full || (bounds.bottom > 0 && bounds.top < innerHeight));
      }).map(image => {
        if (full) image.loading = "eager";
        return image.decode();
      }));
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      if (full) return { x: 0, y: 0, width: innerWidth, height: document.documentElement.scrollHeight, scale: 1 };
    }, full);
    const { data } = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: full, clip });
    await fs.writeFile(path.join(output, name + ".png"), Buffer.from(data, "base64"));
  };
  const verifyLayout = (width, isEditor) => run((width, isEditor) => {
    const main = document.querySelector("main");
    if (innerWidth !== width || document.documentElement.scrollWidth > width || !main) return false;
    return isEditor ? !document.querySelector(".site-footer") : Boolean(document.querySelector(".site-footer"));
  }, width, isEditor);

  try {
    await send("Network.enable");
    await send("Network.setCacheDisabled", { cacheDisabled: true });
    await send("Emulation.setEmulatedMedia", { features: [
      { name: "prefers-color-scheme", value: "light" }, { name: "prefers-reduced-motion", value: "reduce" },
    ] });
    await size(1440, 900, false);
    await navigate("/");
    await run(() => localStorage.setItem("theme", "light"));
    for (const [route, name] of Object.entries(routes)) {
      const response = await fetch(origin + route);
      assert.equal(response.status, 200, route);
      await navigate(route);
      if (route === "/editor") await editorReady();
      else await delay(420);
      const page = await run(() => ({
        title: document.title,
        description: document.querySelector('meta[name="description"]')?.content,
        openGraph: document.querySelector('meta[property="og:title"]')?.content,
        robots: document.querySelector('meta[name="robots"]')?.content,
        heading: document.querySelectorAll("h1").length,
        footer: [...document.querySelectorAll("footer nav a")].map(link => link.getAttribute("href")),
        start: Boolean(document.querySelector('a[href="/editor"]')),
      }));
      assert.equal(page.title, name + " | EFCC");
      assert.equal(page.openGraph, name + " | EFCC");
      assert.match(page.robots, /noindex.*nofollow/);
      assert.ok(page.description);
      assert.equal(page.heading, 1);
      if (route !== "/editor") {
        assert.deepEqual(page.footer, ["/about", "/help", "/credits", "/privacy", "/terms"]);
        assert.ok(page.start);
        const resources = await run(() => [...performance.getEntriesByType("resource")].map(resource => ({
          entry: resource.name,
          kind: resource.initiatorType,
          size: resource.transferSize,
        })));
        assert.ok(!resources.some(resource => {
          const url = new URL(resource.entry);
          const asset = url.searchParams.get("url") ?? url.pathname;
          return restrictedAssets.test(asset) || url.pathname === "/editor" || /konva/i.test(asset);
        }), route + " fetched an editor resource");
        const scriptPaths = resources.map(item => item.entry).filter(url => /\.js(?:\?|$)/.test(url));
        const scripts = await Promise.all(scriptPaths.map(url => fetch(url).then(result => result.text())));
        assert.ok(scripts.every(script => !/KonvaJS|data-card-configuration|alsoKnownAs|\/assets\/clubs\/local\//.test(script)), route + " loaded the editor bundle");
        if (route === "/" || route === "/help") {
          report.performance[route] = await run(() => {
            const navigation = performance.getEntriesByType("navigation")[0];
            const resources = performance.getEntriesByType("resource");
            const total = (predicate) => resources.filter(predicate).reduce((sum, item) => sum + item.transferSize, 0);
            return {
              htmlBytes: navigation.transferSize,
              jsBytes: total(item => /\.js(?:\?|$)/.test(item.name)),
              cssBytes: total(item => /\.css(?:\?|$)/.test(item.name)),
              imageBytes: total(item => item.initiatorType === "img" || item.name.includes("/site/card-showcase.webp")),
              domContentLoadedMs: Math.round(navigation.domContentLoadedEventEnd),
              loadMs: Math.round(navigation.loadEventEnd),
              fcpMs: Math.round(performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0),
            };
          });
        }
      }
      report.routes[route] = page;
      assert.ok(await verifyLayout(1440, route === "/editor"), route);
      await capture((route.slice(1) || "home") + "-desktop-light");
      if (route === "/" || route === "/help") await capture((route.slice(1) || "home") + "-desktop-full", true);
    }
    assert.equal(new Set(Object.values(report.routes).map(page => page.description)).size, 7);
    for (const route of [
      "/prototype", "/template-lab", "/guide-capture",
    ]) {
      assert.equal((await fetch(origin + route)).status, 404, route);
    }
    const crest = await fetch(origin + "/assets/clubs/local/club-england-arsenal-582ac4ca7e52fe78.svg");
    const fixturesOnly = process.env.EFCC_QA_FIXTURES_ONLY === "1";
    assert.equal(crest.status, fixturesOnly ? 404 : 200);
    if (!fixturesOnly) {
      assert.match(crest.headers.get("content-type"), /^image\/svg\+xml/);
      assert.match(crest.headers.get("content-security-policy"), /\bsandbox\b/);
    }
    const favicon = await fetch(origin + "/favicon.ico");
    assert.equal(favicon.status, 200);
    assert.equal(Buffer.from(await favicon.arrayBuffer()).readUInt16LE(2), 1);

    await size(390, 844, true);
    for (const route of Object.keys(routes)) {
      await navigate(route);
      if (route === "/editor") await editorReady();
      assert.ok(await verifyLayout(390, route === "/editor"), route);
      await capture((route.slice(1) || "home") + "-mobile-light");
      if (route === "/" || route === "/help") await capture((route.slice(1) || "home") + "-mobile-full", true);
    }
    await size(320, 760, true);
    for (const route of Object.keys(routes)) {
      await navigate(route);
      if (route === "/editor") await editorReady();
      assert.ok(await verifyLayout(320, route === "/editor"), "320px at " + route);
    }

    await size(390, 844, true);
    await navigate("/");
    await waitFor(() => document.querySelector(".site-desktop-theme .theme-trigger")?.disabled === false);
    const menu = ".site-mobile-menu";
    await run(selector => document.querySelector(selector + " summary").focus(), menu);
    await press("Enter", "Enter", 13);
    await waitFor(selector => document.querySelector(selector).open, menu);
    await capture("home-mobile-menu-light");
    await press("Escape", "Escape", 27);
    assert.ok(await run(selector => !document.querySelector(selector).open && document.activeElement.matches(selector + " summary"), menu));
    await press("Enter", "Enter", 13);
    await chooseTheme("dark", menu);
    await waitFor(() => document.documentElement.dataset.theme === "dark");
    await run(selector => document.querySelector(selector + ' a[href="/help"]').focus(), menu);
    await press("Enter", "Enter", 13);
    await waitFor(() => location.pathname === "/help");
    assert.ok(await run(selector => !document.querySelector(selector).open &&
      document.querySelector(selector + ' a[href="/help"]').getAttribute("aria-current") === "page", menu));
    await capture("help-mobile-dark");
    await run(() => document.querySelector("#faq summary").focus());
    await press("Enter", "Enter", 13);
    assert.equal(await run(() => document.querySelector("#faq details").open), true);
    await press(" ", "Space", 32);
    assert.equal(await run(() => document.querySelector("#faq details").open), false);

    await size(1440, 900, false);
    await navigate("/");
    await capture("home-desktop-dark");
    const { mainCardCatalog } = await import("../src/domain/cards/supplied-artwork-catalog.mts");
    const { mainTeamCatalog } = await import("../src/domain/cards/production-teams.mts");
    const { createEditorStore } = await import("../src/stores/editor-store.mts");
    const previous = createEditorStore(mainCardCatalog, mainTeamCatalog);
    previous.getState().actions.setPlayerName("Saved before route move");
    await run(async (snapshot) => {
      await new Promise((resolve, reject) => {
        const request = indexedDB.open("efcc", 1);
        request.onupgradeneeded = () => {
          request.result.createObjectStore("projects");
          request.result.createObjectStore("assets");
        };
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction("projects", "readwrite");
          tx.objectStore("projects").put({
            id: "active", version: 1, revision: 1, commitId: "old-root", savedAt: Date.now(), snapshot,
          }, "active");
          tx.oncomplete = () => { db.close(); resolve(); };
          tx.onerror = () => { db.close(); reject(tx.error); };
        };
      });
    }, previous.getState().project);
    await run(() => document.querySelector('.site-hero a[href="/editor"]').click());
    await waitFor(() => location.pathname === "/editor");
    await editorReady();
    const attachStore = () => waitFor(() => {
      const main = document.querySelector("main");
      for (let fiber = main[Object.keys(main).find(key => key.startsWith("__reactFiber$"))]; fiber; fiber = fiber.return) {
        const value = fiber.memoizedProps?.value;
        if (value?.getProjectEpoch && value.selectors) {
          window.siteTestStore = value;
          return true;
        }
      }
      return false;
    });
    await attachStore();
    assert.equal(await run(() => window.siteTestStore.getState().project.player.name), "Saved before route move");
    assert.ok(await run(() => document.documentElement.dataset.theme === "dark" &&
      document.querySelector("header .theme-trigger").getAttribute("aria-label") === "Theme: Dark"));
    await capture("editor-desktop-dark");

    await run(() => {
      const summary = [...document.querySelectorAll("aside summary")].find(item => item.textContent.trim() === "Player Images");
      summary.parentElement.open = true;
    });
    const { root } = await send("DOM.getDocument", { depth: 0 });
    const { nodeId } = await send("DOM.querySelector", { nodeId: root.nodeId, selector: 'input[type="file"]' });
    await send("DOM.setFileInputFiles", { nodeId, files: [path.resolve("tests/fixtures/sample-portrait.png")] });
    await waitFor(() => window.siteTestStore.getState().project.images.length === 1);
    const edit = await run(() => {
      const { project, actions } = window.siteTestStore.getState();
      actions.updateImageTransform(project.images[0].id, { rotation: 15, scale: 1.2 });
      actions.selectNation("nation-npl");
      actions.setPlayerName("Saved while leaving");
      return window.siteTestStore.getState().project;
    });
    assert.equal(edit.images[0].transform.rotation, 15);
    assert.ok(await run(() => Boolean(document.querySelector('[data-save-status="dirty"], [data-save-status="saving"]'))));
    await run(() => document.querySelector('header a[aria-label="EFCC home"]').click());
    await waitFor(() => location.pathname === "/" && Boolean(document.querySelector(".site-hero")));
    await waitFor(() => document.querySelector(".site-desktop-theme .theme-trigger")?.disabled === false);
    await chooseTheme("system", ".site-desktop-theme");
    await waitFor(() => document.documentElement.dataset.theme === "light");
    await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "dark" }] });
    await waitFor(() => document.documentElement.dataset.theme === "dark" &&
      document.querySelector(".site-desktop-theme .theme-trigger")?.getAttribute("aria-label") === "Theme: System");
    await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }] });
    await waitFor(() => document.documentElement.dataset.theme === "light");
    await run(() => document.querySelector('.site-hero a[href="/editor"]').click());
    await waitFor(() => location.pathname === "/editor");
    await editorReady();
    await attachStore();
    assert.deepEqual(await run(() => window.siteTestStore.getState().project), edit);
    await navigate("/editor");
    await editorReady();
    await attachStore();
    assert.deepEqual(await run(() => window.siteTestStore.getState().project), edit);
    report.behavior = ["390px mobile keyboard menu, Escape and active links", "320px and desktop layout",
      "Keyboard FAQ", "Light, Dark and System preference across routes", "v1 IndexedDB editor migration",
      "Pending autosave, editor return and hard reload with original PNG and transformations"];
    await fs.writeFile(path.join(output, "..", "edge-results.json"), JSON.stringify(report, null, 2) + "\n");
    console.log("Seven routes, obsolete route 404s, public assets, metadata, navigation, themes, layout, FAQ, and editor migration passed.");
    console.log(report.performance);
  } finally {
    ws.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
