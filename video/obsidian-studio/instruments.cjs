// Feed a deterministic virtual batch to the project's own browser test host.
const { chromium } = require("playwright");
const path = require("node:path"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const root =
  process.env.AWI_DIR ||
  path.resolve(
    __dirname,
    "../../../../AnywidgetInstruments-dev/anywidget-instruments-industrial",
  );
const W = process.env.W,
  out = path.join(W, "widgets");
fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch();
  try {
    const p = await browser.newPage({
      viewport: { width: 1600, height: 800 },
      timezoneId: "UTC",
    });
    const prefix = "/src/anywidget_instruments/static/";
    const assets = [
      "/e2e/host/reactor.html",
      ...["index.js", "index.css", "contract.json"].map((f) => prefix + f),
    ];
    await p.route("**/*", (r) => {
      const u = new URL(r.request().url());
      if (u.origin !== "http://localhost" || !assets.includes(u.pathname))
        return r.abort();
      return r.fulfill({ path: path.join(root, u.pathname) });
    });
    p.on("pageerror", console.error);
    await p.goto("http://localhost/e2e/host/reactor.html");
    await p.waitForSelector("body[data-ready]", { timeout: 8000 });
    await p.evaluate(() => {
      const widgets = Object.fromEntries(
        Object.keys(models).map((id, i) => [
          id,
          document.querySelectorAll("body > div")[i],
        ]),
      );
      const card = document.createElement("main");
      card.innerHTML =
        "<header><b>R-101 &nbsp; / &nbsp; Batch reactor</b><span>SIMULATION &nbsp; · &nbsp; HEATING</span></header>";
      const grid = document.createElement("div");
      card.append(grid);
      grid.className = "rack";
      for (const k of ["level", "temp", "tic", "trend"]) {
        const w = widgets[k];
        w.id = k;
        grid.append(w);
      }
      const title = document.createElement("div");
      title.className = "name";
      title.innerHTML = "<span>AnyWidget Instruments</span> Industrial";
      document.body.replaceChildren(title, card);
      models.trend.setw({ size: [556, 250], span: 180 });
      models.tic.setw({ sp: 70 });
      window.sample = (i) => {
        const sec = 1704096000 + i,
          v = Math.min(3, 0.65 + (Math.max(0, i) * 2.35) / 56);
        const ratio = Math.max(0, i - 56) / 124;
        const temp = 20 + 44.2 * (1 - Math.pow(1 - Math.min(1, ratio), 1.48));
        const heater = i <= 56 ? 0 : 85 - 46.5 * ratio;
        const val = [v, temp, heater];
        models.level.setw({ value: v });
        models.temp.setw({ value: temp });
        models.tic.setw({ pv: temp, op: heater });
        models.trend.emit(
          {
            type: "append",
            pens: [
              [0, 1, 1],
              [1, 1, 1],
              [2, 1, 1],
            ],
          },
          val.flatMap((z) => [
            new Float64Array([sec]).buffer,
            new Float32Array([z]).buffer,
          ]),
        );
        models.trend.setw({
          value: { Level: v, Temperature: temp, Heater: heater },
        });
      };
      for (let i = 0; i < 60; i++) window.sample(i);
    });
    await p.addStyleTag({
      content: `
 body{margin:0;padding:0;gap:0;display:grid;align-content:center;justify-items:center;min-height:800px;background:#edf2f4;color:#142d40;font-family:Inter,sans-serif}
 .name{font-size:32px;font-weight:450;letter-spacing:-.8px;margin-bottom:32px}.name span{font-weight:770}
 main{box-sizing:border-box;width:1120px;padding:24px 24px 30px;background:white;border:2px solid #bbcbd3;border-radius:16px;box-shadow:0 12px 32px #223a4214}
 header{display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid #d6e0e5;padding:0 0 16px 3px;margin-bottom:22px}
 header b{font-size:24px;font-weight:650}header span{font-size:13px;font-weight:bold;letter-spacing:1px;color:#0f695d;border-radius:6px;padding:8px 14px;background:#d9f4ed}
 .rack{display:flex;align-items:start;justify-content:space-between}
 #trend{margin-left:5px}
 `,
    });
    await p.waitForTimeout(380);
    const frames = [];
    for (let i = 60; i <= 180; i++) {
      await p.evaluate((i) => window.sample(i), i);
      await p.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
          ),
      );
      const filename = String(i).padStart(4, "0") + ".jpg";
      await p.screenshot({ path: path.join(out, filename), quality: 95 });
      frames.push({
        filename,
        length: i === 180 ? 35 : i === 60 ? 13 : 1,
        caption: 7,
      });
    }
    console.log(
      await p.locator("main").boundingBox(),
      await p.locator("#tic").innerText(),
    );
    assert.match(await p.locator("#tic").innerText(), /64.2/);
    await p.locator("main").screenshot({ path: W + "/reactor.png" });
    fs.writeFileSync(out + "/frames.json", JSON.stringify(frames));
  } finally {
    await browser.close();
  }
})();
