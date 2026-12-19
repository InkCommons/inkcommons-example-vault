// Vertical greetings from open stroke-order data, see greetings-data/CREDITS.md.
// Cells run top to bottom and stay upright: the pen path is never rotated.
const data = require("./greetings-data/strokes.json");

// Flatten an SVG path (M, C, S, L, absolute or relative) to a polyline.
function flatten(d) {
  const tokens = d.match(/[MmCcSsLl]|-?\d*\.?\d+(?:e-?\d+)?/g),
    out = [];
  let i = 0,
    cmd = "",
    x = 0,
    y = 0,
    cx = 0,
    cy = 0;
  const num = () => Number(tokens[i++]);
  const curve = (x1, y1, x2, y2, x3, y3) => {
    for (let k = 1; k <= 16; k++) {
      const t = k / 16,
        u = 1 - t;
      out.push([
        u * u * u * x + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3,
        u * u * u * y + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3,
      ]);
    }
    [cx, cy, x, y] = [x2, y2, x3, y3];
  };
  while (i < tokens.length) {
    if (/[A-Za-z]/.test(tokens[i])) cmd = tokens[i++];
    const rel = cmd === cmd.toLowerCase(),
      ox = rel ? x : 0,
      oy = rel ? y : 0;
    switch (cmd.toUpperCase()) {
      case "M":
        x = ox + num();
        y = oy + num();
        out.push([x, y]);
        [cx, cy] = [x, y];
        cmd = rel ? "l" : "L";
        break;
      case "L":
        x = ox + num();
        y = oy + num();
        out.push([x, y]);
        [cx, cy] = [x, y];
        break;
      case "C": {
        const a = [num(), num(), num(), num(), num(), num()];
        curve(ox + a[0], oy + a[1], ox + a[2], oy + a[3], ox + a[4], oy + a[5]);
        break;
      }
      case "S": {
        const a = [num(), num(), num(), num()];
        curve(2 * x - cx, 2 * y - cy, ox + a[0], oy + a[1], ox + a[2], oy + a[3]);
        break;
      }
      default:
        throw Error("Unsupported path command " + cmd);
    }
  }
  return out;
}

// Centripetal-free uniform Catmull-Rom through the median vertices.
function smooth(points) {
  if (points.length < 3) return points;
  const p = [points[0], ...points, points.at(-1)],
    out = [points[0]];
  for (let j = 1; j < p.length - 2; j++)
    for (let k = 1; k <= 12; k++) {
      const t = k / 12,
        t2 = t * t,
        t3 = t2 * t;
      out.push(
        [0, 1].map(
          (c) =>
            0.5 *
            (2 * p[j][c] +
              (-p[j - 1][c] + p[j + 1][c]) * t +
              (2 * p[j - 1][c] - 5 * p[j][c] + 4 * p[j + 1][c] - p[j + 2][c]) * t2 +
              (-p[j - 1][c] + 3 * p[j][c] - 3 * p[j + 1][c] + p[j + 2][c]) * t3),
        ),
      );
    }
  return out;
}

// Each character as strokes in a unit cell, y down, in writing order.
function glyph(lang, c) {
  const set = data[lang],
    strokes = set?.strokes[c];
  if (!strokes) throw Error("No stroke data for " + c + " in " + lang);
  if (lang === "ja-Hira")
    return strokes.map((d) => flatten(d).map(([x, y]) => [x / 109, y / 109]));
  return strokes.map((m) =>
    smooth(m.map(([x, y]) => [x / 1024, (900 - y) / 1024])),
  );
}

// Sample a stroke at fixed time steps along a minimum-jerk speed profile.
function timed(poly, size, t0) {
  const len = [0];
  for (let i = 1; i < poly.length; i++)
    len.push(len[i - 1] + Math.hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1]));
  const total = len.at(-1),
    ms = Math.round(110 + (total * size) / 0.42),
    n = Math.max(2, Math.round(ms / 8)),
    out = [];
  let j = 1;
  for (let k = 0; k <= n; k++) {
    const tau = k / n,
      s = total * (10 * tau ** 3 - 15 * tau ** 4 + 6 * tau ** 5);
    while (j < poly.length - 1 && len[j] < s) j++;
    const f = len[j] > len[j - 1] ? (s - len[j - 1]) / (len[j] - len[j - 1]) : 0,
      x = poly[j - 1][0] + f * (poly[j][0] - poly[j - 1][0]),
      y = poly[j - 1][1] + f * (poly[j][1] - poly[j - 1][1]),
      press = 0.3 + 0.55 * Math.sin(Math.PI * Math.min(1, 0.15 + tau * 0.85)) ** 0.6;
    out.push([x, y, Math.round(press * 100) / 100, t0 + Math.round(tau * ms)]);
  }
  return out;
}

// One upright column from the top of the box. Times as fractions of the total.
function column(lang, text, x, y, w, h) {
  const chars = [...text],
    pitch = 1.08,
    size = Math.min(w, h / (chars.length * pitch - (pitch - 1))),
    left = x + (w - size) / 2,
    top = y,
    strokes = [];
  let t = 0;
  chars.forEach((c, i) => {
    for (const poly of glyph(lang, c)) {
      const cell = poly.map(([u, v]) => [left + u * size, top + (i * pitch + v) * size]),
        s = timed(cell.map(([a, b]) => [a / size, b / size]), size, t).map(([a, b, p, ms]) => [
          a * size,
          b * size,
          p,
          ms,
        ]);
      strokes.push(s);
      t = s.at(-1)[3] + 130;
    }
    t += 120;
  });
  const end = strokes.at(-1).at(-1)[3];
  return {
    ms: end,
    strokes: strokes.map((s) => s.map(([a, b, p, ms]) => [a, b, p, ms / end])),
  };
}

module.exports = { column, source: (lang) => data[lang].source };
