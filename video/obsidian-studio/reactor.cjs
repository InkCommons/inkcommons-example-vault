const run = require("./connect.cjs"),
  fs = require("node:fs"),
  camera = require("./camera.cjs"),
  assert = require("node:assert/strict");
run(async (ctx) => {
  const { p, pause, W } = ctx,
    {
      caption,
      start,
      tools,
      tool,
      stage,
      button,
      drag,
      handwriting,
      written,
      highlight,
      arrow,
      line,
      bitmap,
      save,
      grab,
      pointer,
      done,
      shot,
    } = camera(ctx, "reactor");
  caption(8);
  await start(3);
  await tools();
  await grab(14);
  const box = await bitmap(W + "/reactor.png");
  const [x, y, w, h] = await box();
  console.log("instrument panel", x, y, w, h);
  await grab(10);
  await drag([x + 138, y + 72], [234, 170], 17);
  let [l, t, bw, bh] = await box();
  console.log("moved", l, t, bw, bh);
  await drag([l + bw, t + bh], [l + 700, t + 281], 14);
  [l, t, bw, bh] = await box();
  console.log("final", l, t, bw, bh);
  assert.ok(
    Math.abs(l - 96) < 3 && Math.abs(t - 98) < 3 && Math.abs(bw - 700) < 3,
  );
  const at = (x, y) => [l + (bw * x) / 1120, t + (bh * y) / 449];
  await tool("free");
  await button("More tools").click();
  await button("Red").click();
  await button("Thickness 2").click();
  await pointer();
  await pause(250);
  await grab(20);
  caption(9);
  await line(
    Array.from({ length: 54 }, (_, i) => {
      const a = (i / 53) * 2 * Math.PI;
      return at(347 + 41 * Math.cos(a), 283 + 16 * Math.sin(a));
    }),
    25,
  );
  // Point from the reading to the newest sample of the red trace. Both ends
  // come from the ink box of the text and the plotted point.
  const reading = await written("64.2 °C", 839, 167, 240, 64, 43),
    [rx] = reading.box(),
    ry = (reading.level(0) + reading.level(reading.DIGIT_HEIGHT)) / 2;
  const trace = JSON.parse(fs.readFileSync(W + "/reactor-tip.json", "utf8"));
  await arrow([rx - 12, ry], at(trace.x, trace.y), 14, 9, -0.12);
  await button("Blue").click();
  await handwriting("Heating up", 819, 93, 298, 58, 50);
  await button("Black").click();
  const target = await written("Target 70 °C", 813, 277, 296, 62, 56);
  await highlight(target, "70 °C", 14);
  await pointer();
  assert.equal(await stage.getAttribute("viewBox"), "0 0 1200 800");
  await grab(48);
  await shot("reactor-end");
  caption(10);
  await save();
  await shot("reactor-note");
  await grab(33);
  const edit = p
    .locator('.markdown-reading-view button[aria-label="Edit drawing"]:visible')
    .first();
  await edit.click();
  await stage.waitFor();
  await pointer();
  await pause(350);
  assert.ok(await stage.locator("image[data-id]").count());
  assert.ok(
    (await stage.locator(".draw-content > path[data-id]").count()) >= 7,
  );
  await shot("reopened");
  await grab(50);
  done();
});
