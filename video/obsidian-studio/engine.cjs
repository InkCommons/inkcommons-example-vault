const fs = require("node:fs"),
  path = require("node:path"),
  columns = require("./columns.cjs");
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
// Engine units: baseline at y = 0, y grows downwards, lowercase body
// (x-height) 0.42, digits and plain capitals beside them about 0.84.
const X_HEIGHT = 0.42,
  DIGIT_HEIGHT = 0.84;
function write(text, x, y, w, h, flow = 0) {
  return layout(text, x, y, w, h, flow).strokes;
}
// Fit text into a box like write() and keep the geometry needed to place
// marks from the ink itself: per-letter boxes, baseline and body height.
function layout(text, x, y, w, h, flow = 0) {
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
  const strokes = [],
    letters = [];
  for (let i = 0; i < buf.length; i += 6) {
    letters.push([buf[i + 5], dx + scale * buf[i], dy + scale * buf[i + 1]]);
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
  const chars = [...text];
  // Ink box of the characters [from, to), in page units.
  function box(from = 0, to = chars.length) {
    const pts = letters.filter(([k]) => k >= from && k < to);
    if (!pts.length) throw Error("No ink for " + chars.slice(from, to).join(""));
    const xs = pts.map((p) => p[1]),
      ys = pts.map((p) => p[2]);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  }
  // Character range of a word or phrase, by its first occurrence.
  function range(part) {
    const at = text.indexOf(part);
    if (at < 0) throw Error(part + " not in " + text);
    const from = [...text.slice(0, at)].length;
    return [from, from + [...part].length];
  }
  // Page y of a height in engine units above the baseline.
  const level = (units) => dy - scale * units;
  return { strokes, box, range, level, scale, X_HEIGHT, DIGIT_HEIGHT };
}
const notebook = [
  [
    "01  InkCommons",
    "**Handwriting in Obsidian**   ·   InkML with time and pressure",
  ],
  [
    "02  Greetings",
    "**Ten greetings**   ·   French, English, Spanish, Greek, Arabic, Japanese, Korean and Persian, then Chinese and Japanese in vertical columns",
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
const esc = (t) =>
  t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// One traceGroup per greeting with its text, BCP 47 language and script,
// writing direction and stroke source. Readers that ignore annotations replay
// the same traces in the same order.
function group(xml, groups) {
  const traces = xml.match(/<trace\b[^>]*>[^<]*<\/trace>/g),
    first = xml.indexOf(traces[0]),
    last = xml.lastIndexOf(traces.at(-1)) + traces.at(-1).length;
  if (xml.slice(first, last) !== traces.join(""))
    throw Error("Unexpected content between traces");
  if (traces.length !== groups.reduce((n, g) => n + g.count, 0))
    throw Error("Trace count mismatch");
  let k = 0;
  const body = groups
    .map(
      (g, i) =>
        `<traceGroup xml:id="greeting-${i + 1}">` +
        `<annotation type="truth">${esc(g.text)}</annotation>` +
        `<annotation type="language">${g.lang}</annotation>` +
        `<annotation type="direction">${g.dir}</annotation>` +
        `<annotation type="source">${esc(g.source)}</annotation>` +
        traces.slice(k, (k += g.count)).join("") +
        "</traceGroup>",
    )
    .join("");
  return xml.slice(0, first) + body + xml.slice(last);
}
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
  // Writing direction: ltr, rtl or vertical-rl (columns top to bottom, right to left).
  const engine = "InkCommons Cursive writing systems engine, seed 7";
  const groups = [];
  for (const [text, x, y, w, h, ms, stroke, lang, dir, data] of [
    ["Bonjour le monde !", 40, 24, 555, 105, 3340, "#1c3550", "fr-Latn", "ltr"],
    ["Hello, world!", 650, 24, 462, 105, 2450, "#a73727", "en-Latn", "ltr"],
    ["¡Hola, mundo!", 60, 175, 508, 103, 2630, "#a73727", "es-Latn", "ltr"],
    ["Καλημέρα", 700, 173, 375, 101, 1930, "#1c3550", "el-Grek", "ltr"],
    ["مرحبا", 105, 315, 400, 99, 1680, "#1c3550", "ar-Arab", "rtl"],
    ["こんにちは", 655, 325, 455, 85, 1950, "#a73727", "ja-Hira", "ltr"],
    ["환영합니다", 60, 478, 420, 95, 3300, "#a73727", "ko-Hang", "ltr"],
    ["خوش آمدید", 420, 612, 420, 135, 2700, "#1c3550", "fa-Arab", "rtl"],
    ["歡迎", 1060, 455, 110, 320, 0, "#a73727", "zh-Hant-TW", "vertical-rl", "zh-Hant-TW"],
    ["ようこそ", 935, 455, 90, 320, 0, "#1c3550", "ja-Hira", "vertical-rl", "ja-Hira"],
  ]) {
    const flow = { ltr: 1, rtl: 2 }[dir],
      // The first six keep the automatic direction of the original recording.
      ink = data
        ? columns.column(data, text, x, y, w, h)
        : { ms, strokes: write(text, x, y, w, h, groups.length < 6 ? 0 : flow) };
    groups.push({
      text,
      lang,
      dir,
      count: ink.strokes.length,
      source: data
        ? `${columns.source(data).home} ${columns.source(data).version} (${columns.source(data).license})`
        : engine,
    });
    for (const s of ink.strokes) {
      const t = Math.round(s[0][3] * ink.ms);
      drawing.shapes.push({
        id: "s" + (++index).toString(36),
        kind: "free",
        stroke,
        width: 3.4,
        points: s.map(([x, y]) => [x, y]),
        pressure: s.map((p) => p[2]),
        time: s.map((p) => Math.round(p[3] * ink.ms) - t),
        timeSession: 1,
        timeOffset: start + t,
      });
    }
    start += ink.ms + 260;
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
  // The plugin only edits canonical InkML, so the annotated copy stays beside it.
  const grouped = group(result, groups);
  if (serialize(read(grouped)) !== result)
    throw Error("Grouped InkML does not replay the same strokes");
  fs.writeFileSync(
    path.join(__dirname, "greetings-data/Greetings.annotated.inkml"),
    grouped,
  );
  notebook.forEach(([name, desc], i) =>
    fs.writeFileSync(
      path.join(folder, name + ".md"),
      desc + "\n\n" + (i === 1 ? "[[Ink/Greetings.inkml]]\n" : "") + "\n",
    ),
  );
  console.log("Prepared", index, "strokes", start - 260, "ms");
}
module.exports = { notebook, write, layout };
if (require.main === module) prepare();
