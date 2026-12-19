const fs = require("node:fs"),
  path = require("node:path");
const { notebook, write, layout } = require("./engine.cjs");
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
  // Write a laid-out text (see engine.layout) and return its geometry.
  async function written(text, x, y, w, h, n) {
    const lay = layout(text, x, y, w, h);
    await ink(lay.strokes, n);
    return lay;
  }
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
  // A highlighter pass over part of a laid-out text, computed from its ink.
  // The band spans the lowercase body (x-height) of words with lowercase
  // letters, or the digit height otherwise, centred between baseline and
  // body top. It starts and ends a few units outside the ink, rises slightly
  // from left to right and is then sent behind the ink.
  async function highlight(text, part, n, overhang = 3) {
    // Round caps reach half the marker width past each end point.
    const cap = 8;
    const [from, to] = text.range(part),
      [x0, , x1] = text.box(from, to),
      body = /\p{Ll}/u.test(part) ? text.X_HEIGHT : text.DIGIT_HEIGHT,
      mid = (text.level(0) + text.level(body)) / 2,
      a = x0 - overhang + cap,
      b = x1 + overhang - cap;
    await button("Thickness 16").click();
    await tool("highlight");
    await button("Yellow").click();
    await line(
      Array.from({ length: 7 }, (_, i) => {
        const t = i / 6;
        return [a + (b - a) * t, mid + 1.2 - 2.4 * t + 0.7 * Math.sin(Math.PI * t)];
      }),
      n,
    );
    // Send the new stroke behind the ink: select it, Ctrl+[, deselect.
    const marks = stage.locator(".draw-content > path[data-id]");
    const id = await marks.last().getAttribute("data-id");
    const more = !(await editor
      .locator('button[data-tool="select"]:visible')
      .count());
    if (more) await button("More tools").click();
    await tool("select");
    const [[cx, cy], [ex, ey]] = await coords([
      [(a + b) / 2, mid],
      [Math.min(1190, b + 30), mid + 30],
    ]);
    await p.mouse.click(cx, cy);
    await p.keyboard.press("Control+BracketLeft");
    await p.mouse.click(ex, ey);
    const order = await marks.evaluateAll((els) =>
      els.map((el) => el.getAttribute("data-id")),
    );
    if (order[0] !== id) throw Error("Highlight not behind the ink " + order);
    await tool("free");
    if (more) await button("More tools").click();
    await button("Thickness 2").click();
    await pointer();
    await pause(120);
  }
  // A slightly curved shaft from a to b that stops short of b, then a
  // one-stroke head (wing, tip, wing) along the shaft's final direction.
  async function arrow(a, b, n, short = 9, bow = 0.12, head = 15) {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]],
      d = Math.hypot(dx, dy),
      tip = [b[0] - (dx * short) / d, b[1] - (dy * short) / d],
      c = [
        (a[0] + tip[0]) / 2 + (dy / d) * bow * d,
        (a[1] + tip[1]) / 2 - (dx / d) * bow * d,
      ],
      at = (t) => [
        (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * tip[0],
        (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * tip[1],
      ];
    await line(
      Array.from({ length: 11 }, (_, i) => at(i / 10)),
      n,
    );
    const [ux, uy] = [tip[0] - c[0], tip[1] - c[1]],
      u = Math.hypot(ux, uy),
      wing = (s) => {
        const r = (s * 27 * Math.PI) / 180,
          [vx, vy] = [-ux / u, -uy / u];
        return [
          tip[0] + head * (vx * Math.cos(r) - vy * Math.sin(r)),
          tip[1] + head * (vx * Math.sin(r) + vy * Math.cos(r)),
        ];
      };
    await line([wing(1), tip, wing(-1)], Math.max(4, Math.round(n / 3)));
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
    written,
    highlight,
    arrow,
    coords,
    ink,
    line,
    pointer,
    bitmap,
    shot,
  };
}
module.exports = camera;
