const run = require("./connect.cjs"),
  camera = require("./camera.cjs");
run(async (ctx) => {
  const { p, pause } = ctx,
    { start, handwriting, save, button, grab, hold, done, shot } = camera(
      ctx,
      "opening",
    );
  await start(0);
  await button("Thickness 8").click();
  await p.mouse.move(1100, 550);
  await pause(250);
  await grab(9);
  await handwriting("InkCommons", 122, 106, 956, 256, 119);
  hold(23);
  await shot("script");
  await save();
  await shot("title-note");
  await grab(37);
  done();
});
