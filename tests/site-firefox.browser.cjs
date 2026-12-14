const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const { setTimeout: delay } = require("node:timers/promises");

const origin = process.env.EFCC_QA_SITE_ORIGIN ?? "http://localhost:3355";
const port = Number(process.env.EFCC_QA_FIREFOX_PORT ?? 9346);
const output = process.env.EFCC_QA_FIREFOX_OUTPUT ?? "build/phase-13.5/firefox-results.json";
const pages = { "/": "eFootball Card Creator", "/about": "About", "/credits": "Credits & Licenses",
  "/privacy": "Privacy Policy", "/terms": "Terms of Use", "/help": "Help & Guide", "/editor": "Card Editor" };

async function main() {
  const socket = new WebSocket(`ws://127.0.0.1:${port}/session`);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  let id = 0;
  let sessionStarted = false;
  const pending = new Map();
  socket.addEventListener("message", ({ data }) => {
    const reply = JSON.parse(data);
    const callback = pending.get(reply.id);
    if (callback) callback(reply);
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const sequence = ++id;
    const timer = setTimeout(() => reject(Error("BiDi timeout " + method)), 30000);
    pending.set(sequence, reply => {
      pending.delete(sequence);
      clearTimeout(timer);
      if (reply.type === "success") resolve(reply.result);
      else reject(Error(JSON.stringify(reply)));
    });
    socket.send(JSON.stringify({ id: sequence, method, params }));
  });
  try {
    const { capabilities } = await send("session.new", { capabilities: { alwaysMatch: {} } });
    sessionStarted = true;
    const { context } = await send("browsingContext.create", { type: "tab" });
    const run = async (fn, ...args) => {
      const response = await send("script.evaluate", {
        expression: `(${fn})(...${JSON.stringify(args)})`, target: { context }, awaitPromise: true,
      });
      assert.equal(response.type, "success", JSON.stringify(response));
      return response.result.value;
    };
    const waitFor = async (fn, ...args) => {
      for (let attempt = 0; attempt < 100; attempt++) {
        if (await run(fn, ...args)) return;
        await delay(120);
      }
      throw Error("Timed out: " + fn);
    };
    const go = route => send("browsingContext.navigate", { context, url: origin + route, wait: "complete" });
    const press = value => send("input.performActions", { context, actions: [{
      type: "key", id: "keyboard", actions: [{ type: "keyDown", value }, { type: "keyUp", value }],
    }] });
    const resize = (width, height) => send("browsingContext.setViewport", {
      context, viewport: { width, height }, devicePixelRatio: 1,
    });
    const ready = () => waitFor(() => document.querySelector("main")?.getAttribute("aria-busy") === "false" &&
      Boolean(document.querySelector("canvas")));
    const report = { version: capabilities.browserVersion, pages: {} };
    for (const [width, height] of [[1440, 900], [390, 844], [320, 760]]) {
      await resize(width, height);
      for (const [route, name] of Object.entries(pages)) {
        await go(route);
        if (route === "/editor") await ready();
        const page = JSON.parse(await run(() => JSON.stringify({
          title: document.title,
          robots: document.querySelector('meta[name="robots"]')?.content,
          width: innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
          headings: document.querySelectorAll("h1").length,
          overflows: [...document.querySelectorAll("body *")].filter(item => item.getBoundingClientRect().right > innerWidth)
            .slice(0, 6).map(item => [item.tagName, item.className, item.getBoundingClientRect().right]),
        })));
        const label = `${route} at ${width}px: ${JSON.stringify(page)}`;
        assert.equal(page.title, name + " | EFCC", label);
        assert.match(page.robots, /noindex/, label);
        assert.equal(page.headings, 1, label);
        assert.ok(page.scrollWidth <= width, label);
      }
      report.pages[width] = Object.keys(pages);
    }
    for (const route of ["/prototype", "/template-lab"]) {
      await go(route);
      assert.equal(await run(() => Number(document.querySelector("h1")?.textContent)), 404);
    }

    await resize(390, 844);
    await go("/");
    await waitFor(() => document.querySelector(".site-mobile-menu .theme-trigger")?.disabled === false);
    await run(() => document.querySelector(".site-mobile-menu summary").focus());
    await press("\uE007");
    await waitFor(() => document.querySelector(".site-mobile-menu").open);
    await press("\uE00C");
    assert.ok(await run(() => !document.querySelector(".site-mobile-menu").open &&
      document.activeElement.matches(".site-mobile-menu summary")));
    await press("\uE007");
    await run(() => {
      document.querySelector(".site-mobile-menu .theme-trigger").click();
    });
    await waitFor(() => Boolean(document.querySelector('.site-mobile-menu [role="menuitemradio"]')));
    await run(() => {
      [...document.querySelectorAll('.site-mobile-menu [role="menuitemradio"]')]
        .find(option => option.textContent.trim() === "Dark").click();
    });
    await waitFor(() => document.documentElement.dataset.theme === "dark");
    await run(() => {
      document.querySelector('.site-mobile-menu a[href="/help"]').focus();
    });
    await press("\uE007");
    await waitFor(() => location.pathname === "/help" && !document.querySelector(".site-mobile-menu").open &&
      document.documentElement.dataset.theme === "dark");
    await run(() => document.querySelector("#faq summary").focus());
    await press("\uE007");
    assert.ok(await run(() => document.querySelector("#faq details").open));

    await run(() => document.querySelector('header a[href="/editor"]').click());
    await waitFor(() => location.pathname === "/editor");
    await ready();
    assert.equal(await run(() => document.querySelector("header .theme-trigger").getAttribute("aria-label")), "Theme: Dark");
    await run(() => {
      document.querySelectorAll('[role="tab"]')[1].click();
    });
    await waitFor(() => [...document.querySelectorAll("main input[type=text]")].some(input =>
      [...input.labels].some(label => label.textContent.includes("Player name"))));
    const field = await run(() => {
      const input = [...document.querySelectorAll("main input[type=text]")].find(node =>
        [...node.labels].some(label => label.textContent.includes("Player name")));
      input.focus();
      input.select();
      return input.id;
    });
    for (const key of "Firefox card") await press(key);
    assert.equal(await run(id => document.getElementById(id).value, field), "Firefox card");
    await run(() => document.querySelector('header a[aria-label="EFCC home"]').click());
    await waitFor(() => location.pathname === "/" && Boolean(document.querySelector(".site-hero")));
    await go("/editor");
    await ready();
    await run(() => document.querySelectorAll('[role="tab"]')[1].click());
    await waitFor(() => [...document.querySelectorAll("main input[type=text]")].some(input => input.value === "Firefox card"));
    report.behavior = ["Keyboard menu and Escape", "FAQ disclosure", "Dark preference shared by public pages and editor",
      "Editor home navigation and local project restoration"];
    await fs.writeFile(output, JSON.stringify(report, null, 2) + "\n");
    console.log("Firefox " + report.version + " passed route, layout, keyboard, theme and persistence checks.");
  } finally {
    if (sessionStarted) await send("session.end").catch(() => {});
    socket.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
