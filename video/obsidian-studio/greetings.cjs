const run = require("./connect.cjs"),
  camera = require("./camera.cjs");
run(async (ctx) => {
  const { p } = ctx,
    { note, grab, hold, caption, done, shot } = camera(ctx, "greetings");
  await note(1, "preview");
  const slider = p
    .locator(
      '.markdown-reading-view input[aria-label="Replay position"]:visible',
    )
    .first();
  await slider.waitFor();
  const end = Number(await slider.getAttribute("max"));
  if (Math.abs(end - 15280) > 10)
    throw Error("Missing recorded timings " + end);
  for (let i = 0; i <= 382; i++) {
    await slider.evaluate((el, v) => {
      el.value = v;
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, i * 40);
    if (i === 210) caption(2);
    if (!i) caption(1);
    await grab(i ? 1 : 10);
  }
  hold(36);
  await shot("greetings-end");
  done();
});
