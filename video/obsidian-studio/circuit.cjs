const run = require("./connect.cjs"),
  { layout } = require("./engine.cjs"),
  camera = require("./camera.cjs"),
  assert = require("node:assert/strict");
run(async (ctx) => {
  const { p, pause } = ctx,
    {
      caption,
      start,
      tools,
      tool,
      editor,
      stage,
      button,
      drag,
      handwriting,
      written,
      highlight,
      ink,
      line,
      bitmap,
      save,
      grab,
      hold,
      pointer,
      done,
      shot,
    } = camera(ctx, "circuit");
  caption(3);
  await start(2);
  await tools();
  await grab(12);
  async function top() {
    // The host can centre the canvas on focus. Frame the top of the sheet again.
    await stage.evaluate((el) =>
      el
        .closest(".draw-scroll")
        .scrollTo({ left: 0, top: 12, behavior: "instant" }),
    );
    await pause(80);
  }
  const symbols = button("Symbols");
  async function part(name, dest, value) {
    await symbols.click();
    const panel = editor.locator(".draw-library");
    const search = panel.getByRole("searchbox");
    await search.fill(name);
    await pause(170);
    await grab(22);
    await panel.getByRole("listitem", { name, exact: true }).click();
    await symbols.click();
    await pause(300);
    await top();
    const position = () =>
      stage
        .locator("g.symbol")
        .last()
        .evaluate((el) => {
          const m = el.transform.baseVal.getItem(0).matrix;
          return [m.e, m.f];
        });
    await drag(await position(), dest, 11);
    const xy = await position();
    console.log(name, xy);
    assert.ok(Math.hypot(xy[0] - dest[0], xy[1] - dest[1]) < 2);
    if (value) {
      const field = editor.getByRole("textbox", { name: "Value", exact: true });
      await field.fill(value);
      await field.press("Tab");
      await pause(160);
    }
    await grab(10);
  }
  await part("Voltage source (DC)", [115, 260], "5");
  await part("Resistor", [270, 230], "330");
  await part("Light-emitting diode (LED)", [430, 230]);
  await tool("wire");
  await grab(9);
  for (const [a, b] of [
    [
      [115, 230],
      [240, 230],
    ],
    [
      [300, 230],
      [400, 230],
    ],
    [
      [115, 290],
      [460, 230],
    ],
  ]) {
    await drag(a, b, 13);
    await grab(8);
  }
  await tool("select");
  await top();
  await shot("wires");
  await grab(20);
  caption(4);
  const panel = p.getByRole("dialog", { name: "Mermaid diagram", exact: true });
  await button("Mermaid diagram").click();
  const source = panel.getByRole("textbox", { name: "Mermaid source" });
  await source.fill(
    "flowchart LR\n  V[5 V supply] --> R[Limit current] --> D[LED lights]",
  );
  await grab(45);
  await panel.getByRole("button", { name: "Render Mermaid" }).click();
  await panel.waitFor({ state: "detached", timeout: 8500 });
  await pointer();
  await top();
  await grab(32);
  caption(5);
  const box = await bitmap(__dirname + "/indicator-board.png");
  const [x, y, w, h] = await box();
  console.log("image", x, y, w, h);
  await grab(6);
  const transfer = [Math.min(w / 2, 115), Math.min(h / 2, 65)];
  await drag(
    [x + transfer[0], y + transfer[1]],
    [650 + transfer[0], 153 + transfer[1]],
    12,
  );
  const [x1, y1, w1, h1] = await box();
  console.log("moved", x1, y1, w1, h1);
  await drag([x1 + w1, y1 + h1], [x1 + 427, y1 + 228], 11);
  const [l, t, bw, bh] = await box();
  console.log("final", l, t, bw, bh);
  await top();
  await shot("board");
  assert.ok(
    Math.abs(l - 650) < 3 && Math.abs(t - 153) < 3 && Math.abs(bw - 427) < 4,
  );
  await tool("free");
  await button("Thickness 2").click();
  await button("Blue").click();
  await handwriting("Status LED", 700, 86, 320, 54, 53);
  await button("Yellow").click();
  const tx = l + (147 * bw) / 240,
    ty = t + (82 * bh) / 128;
  await line(
    Array.from({ length: 45 }, (_, i) => {
      const a = (i / 44) * 2 * Math.PI;
      return [tx + 21 * Math.cos(a), ty + 19 * Math.sin(a)];
    }),
    17,
  );
  // Lead from the ring to the middle of the label's digits, from its ink box.
  const label = layout("TP1", tx + 57, ty - 12, 66, 29),
    [lx] = label.box(),
    ly = (label.level(0) + label.level(label.DIGIT_HEIGHT)) / 2;
  await line(
    [
      [tx + 21, ty],
      [(tx + 21 + lx - 5) / 2, (ty + ly) / 2 - 3],
      [lx - 5, ly],
    ],
    8,
  );
  await ink(label.strokes, 23);
  hold(15);
  caption(6);
  await button("Blue").click();
  await button("Thickness 2").click();
  const step = await written("Check the test point", 646, 393, 445, 62, 76);
  await highlight(step, "test point", 14);
  assert.equal(await stage.getAttribute("viewBox"), "0 0 1200 800");
  await tool("free");
  await button("More tools").click();
  await pointer();
  await pause(220);
  await top();
  await grab(57);
  await shot("circuit-end");
  await save();
  await shot("circuit-note");
  await grab(28);
  done();
});
