const fs = require("node:fs"),
  path = require("node:path");
const { notebook, write } = require("./engine.cjs");
const W = process.env.W;
function camera({ p, client, pause, shot }, scene) {
  const base = path.join(W, scene);
  fs.mkdirSync(base, { recursive: true });
  let count = 0,
    current = 0;
  const frames = [];
  function caption(n) {
    current = n;
  }
  function hold(n) {
    frames.at(-1).length += n;
  }
  async function grab(length = 1) {
    const filename = String(++count).padStart(4, "0") + ".jpg";
    const { data } = await client.send("Page.captureScreenshot", {
      format: "jpeg",
      quality: 95,
      optimizeForSpeed: true,
    });
    fs.writeFileSync(path.join(base, filename), Buffer.from(data, "base64"));
    frames.push({ filename, length, caption: current });
  }
  function done() {
    fs.writeFileSync(path.join(base, "frames.json"), JSON.stringify(frames));
    console.log(
      scene,
      frames.length,
      "captures",
      frames.reduce((n, f) => n + f.length, 0) / 25,
      "seconds",
    );
  }
  const editor = p.locator("dialog.draw-dialog"),
    stage = editor.locator("svg.draw-stage");
  const button = (name) =>
    editor.getByRole("button", { name, exact: true }).first();
  const tool = async (name) =>
    editor
      .locator('button[data-tool="' + name + '"]:visible')
      .first()
      .click();
  async function pointer(x = 1460, y = 719) {
    await p.mouse.move(x, y);
  }
  async function note(index, mode = "source") {
    const title = notebook[index][0];
    await p.evaluate(
      async ({ title, mode }) => {
        const leaf = app.workspace.getLeaf();
        await leaf.openFile(app.vault.getFileByPath(title + ".md"));
        await leaf.setViewState({
          type: "markdown",
          state: { ...leaf.view.getState(), mode },
        });
        if (mode === "source") {
          const e = leaf.view.editor;
          e.focus();
          e.setCursor({ line: e.lastLine(), ch: 0 });
        }
      },
      { title, mode },
    );
    await pointer();
    await pause(450);
  }
  async function start(index) {
    await note(index);
    const icon = p
      .locator(
        '.side-dock-ribbon-action[aria-label*="handwritten sketch"],.workspace-ribbon [aria-label*="handwritten sketch"]',
      )
      .first();
    if (await icon.count()) {
      await icon.hover();
      await pause(550);
      await grab(22);
      await icon.click();
    } else {
      await grab(18);
      await p.evaluate(() =>
        app.commands.executeCommandById("inkcommons:new-sketch"),
      );
    }
    await stage.waitFor();
    await pointer();
    await pause(350);
  }
  async function tools() {
    await button("More tools").click();
    await pause(250);
    const snap = button("Snap to the grid");
    if ((await snap.getAttribute("aria-pressed")) === "true")
      await snap.click();
    await pointer();
    await pause(220);
  }
  async function save() {
    await button("Done").click();
    await editor.waitFor({ state: "detached" });
    await pointer();
    await pause(500);
    await p.evaluate(async () => {
      const leaf = app.workspace.getLeaf();
      await leaf.view.save();
      await leaf.setViewState({
        type: "markdown",
        state: { ...leaf.view.getState(), mode: "preview" },
      });
    });
    await pause(650);
    const result = await p.evaluate(() => [
      app.workspace.getActiveFile()?.path,
      document.body.innerText.slice(-210),
      document.querySelector(".markdown-reading-view .inkcommons-preview")
        ?.innerText,
    ]);
    console.log(result);
  }
  async function coords(pts) {
    return stage.evaluate((s, pts) => {
      const r = s.getBoundingClientRect(),
        v = s.viewBox.baseVal;
      return pts.map(([x, y]) => [
        r.x + ((x - v.x) * r.width) / v.width,
        r.y + ((y - v.y) * r.height) / v.height,
      ]);
    }, pts);
  }
  async function drag(a, b, n = 8) {
    const [u, v] = await coords([a, b]);
    await p.mouse.move(...u);
    await p.mouse.down();
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      await p.mouse.move(u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t);
      if (n > 1) await grab();
    }
    await p.mouse.up();
    await pointer();
    await pause(100);
  }
  async function ink(paths, n) {
    const batches = Array.from({ length: n }, () => []);
    for (const s of paths) {
      for (let i = 0; i < s.length; i++) {
        const [x, y, pressure, t] = s[i];
        batches[Math.min(n - 1, Math.floor(t * n))].push([
          i === 0
            ? "pointerdown"
            : i + 1 === s.length
              ? "pointerup"
              : "pointermove",
          x,
          y,
          pressure,
          t * n * 40,
        ]);
      }
    }
    await pointer();
    const t0 = await p.evaluate(() =>
      Math.max(performance.now(), window.nextPenTime || 0),
    );
    for (const batch of batches) {
      if (!batch.length && frames.length) {
        hold(1);
        continue;
      }
      await stage.evaluate(
        (s, { batch, t0 }) => {
          const v = s.viewBox.baseVal,
            r = s.getBoundingClientRect();
          for (const [type, x, y, pressure, t] of batch) {
            const event = new PointerEvent(type, {
              bubbles: true,
              cancelable: true,
              pointerType: "pen",
              pointerId: 68,
              isPrimary: true,
              button: type === "pointermove" ? -1 : 0,
              buttons: type === "pointerup" ? 0 : 1,
              pressure,
              clientX: r.left + ((x - v.x) * r.width) / v.width,
              clientY: r.top + ((y - v.y) * r.height) / v.height,
            });
            Object.defineProperty(event, "timeStamp", { value: t0 + t });
            s.dispatchEvent(event);
            window.nextPenTime = t0 + t + 220;
          }
        },
        { batch, t0 },
      );
      await grab();
    }
  }
  const handwriting = (text, x, y, w, h, n) => ink(write(text, x, y, w, h), n);
  async function line(pts, n) {
    const steps = [];
    for (let i = 1; i < pts.length; i++) {
      const [x, y] = pts[i - 1],
        [u, v] = pts[i];
      for (let j = 0; j < 12; j++)
        steps.push([
          x + ((u - x) * j) / 12,
          y + ((v - y) * j) / 12,
          0.55,
          (i - 1 + j / 12) / (pts.length - 1),
        ]);
    }
    steps.push([...pts.at(-1), 0.6, 1]);
    await ink([steps], n);
  }
  async function bitmap(file) {
    await tool("select");
    const chooser = p.waitForEvent("filechooser");
    await button("Insert image").click();
    await (await chooser).setFiles(file);
    const img = stage.locator(".draw-content image[data-id]").last();
    await img.waitFor();
    await pointer();
    const box = () =>
      img.evaluate((el) =>
        ["x", "y", "width", "height"].map((k) => Number(el.getAttribute(k))),
      );
    return box;
  }
  return {
    grab,
    hold,
    done,
    caption,
    note,
    start,
    save,
    tools,
    editor,
    stage,
    button,
    tool,
    drag,
    handwriting,
    line,
    pointer,
    bitmap,
    shot,
  };
}
module.exports = camera;
