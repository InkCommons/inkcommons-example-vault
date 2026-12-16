const fs = require("node:fs"),
  path = require("node:path");
const root = path.resolve(__dirname, "../../..");
// Public writing-systems bridge, six f64 values per pen sample.
const binary = fs.readFileSync(
  process.env.INK_WASM ||
    path.resolve(
      root,
      "inkcommons-site-size/cursive/writing-systems/engine.wasm",
    ),
);
const pen = new WebAssembly.Instance(new WebAssembly.Module(binary)).exports;
function write(text, x, y, w, h, flow = 0) {
  const payload = Buffer.from(text);
  new Uint8Array(pen.memory.buffer, pen.input(), 512).set(payload);
  const n = pen.generate(payload.length, flow);
  if (n <= 0) throw Error("Unsupported pen sample " + text + " (" + n + ")");
  const buf = new Float64Array(pen.memory.buffer, pen.points(), 6 * n);
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (let i = 0; i < buf.length; i += 6) {
    minX = Math.min(minX, buf[i]);
    maxX = Math.max(maxX, buf[i]);
    minY = Math.min(minY, buf[i + 1]);
    maxY = Math.max(maxY, buf[i + 1]);
  }
  const scale = Math.min(w / (maxX - minX), h / (maxY - minY)),
    dx = x + (w - scale * (maxX + minX)) / 2,
    dy = y + (h - scale * (maxY + minY)) / 2;
  const strokes = [];
  for (let i = 0; i < buf.length; i += 6) {
    if (!buf[i + 4]) strokes.push([]);
    strokes
      .at(-1)
      .push([
        dx + scale * buf[i],
        dy + scale * buf[i + 1],
        buf[i + 2],
        buf[i + 3] / buf.at(-3),
      ]);
  }
  return strokes;
}
const notebook = [
  [
    "01  InkCommons",
    "**Handwriting in Obsidian**   ·   InkML with time and pressure",
  ],
  [
    "02  Greetings",
    "**Six greetings**   ·   French, English, Spanish, Greek, Arabic and Japanese",
  ],
  [
    "03  LED indicator",
    "**Bench notes**   ·   Circuit, current path and board layout",
  ],
  [
    "04  Batch reactor",
    "**R-101**   ·   AnyWidget Instruments Industrial   ·   Simulated batch",
  ],
];
async function prepare() {
  const core = await import(path.join(root, "inkcommons-core/dist/index.js"));
  const { JSDOM } = require("jsdom");
  global.DOMParser = new JSDOM("").window.DOMParser;
  const folder = path.join(process.env.W, "seed");
  fs.mkdirSync(path.join(folder, "Ink"), { recursive: true });
  const drawing = core.emptyDrawing(1200, 800);
  drawing.showGrid = false;
  let start = 0,
    index = 0;
  for (const [text, x, y, w, h, ms, stroke] of [
    ["Bonjour le monde !", 40, 24, 555, 105, 3340, "#1c3550"],
    ["Hello, world!", 650, 24, 462, 105, 2450, "#a73727"],
    ["¡Hola, mundo!", 60, 175, 508, 103, 2630, "#a73727"],
    ["Καλημέρα", 700, 173, 375, 101, 1930, "#1c3550"],
    ["مرحبا", 105, 315, 400, 99, 1680, "#1c3550"],
    ["こんにちは", 655, 325, 455, 85, 1950, "#a73727"],
  ]) {
    for (const s of write(text, x, y, w, h)) {
      const t = Math.round(s[0][3] * ms);
      drawing.shapes.push({
        id: "s" + (++index).toString(36),
        kind: "free",
        stroke,
        width: 3.4,
        points: s.map(([x, y]) => [x, y]),
        pressure: s.map((p) => p[2]),
        time: s.map((p) => Math.round(p[3] * ms) - t),
        timeSession: 1,
        timeOffset: start + t,
      });
    }
    start += ms + 260;
  }
  const serialize = (d) =>
    core.toInkml(d).replace("\n", "\n<!-- InkCommons sketch v1 -->\n");
  const read = (s) =>
    core.fromInkml(s, {
      preserveCoordinates: true,
      minWidth: 1200,
      minHeight: 800,
    });
  const result = serialize(read(serialize(drawing)));
  if (serialize(read(result)) !== result)
    throw Error("InkML round trip failed");
  fs.writeFileSync(path.join(folder, "Ink/Greetings.inkml"), result);
  notebook.forEach(([name, desc], i) =>
    fs.writeFileSync(
      path.join(folder, name + ".md"),
      desc + "\n\n" + (i === 1 ? "[[Ink/Greetings.inkml]]\n" : "") + "\n",
    ),
  );
  console.log("Prepared", index, "strokes", start - 260, "ms");
}
module.exports = { notebook, write };
if (require.main === module) prepare();
