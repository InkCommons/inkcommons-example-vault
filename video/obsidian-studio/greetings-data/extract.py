"""Extract the stroke order of the vertical greetings from pinned open data.

Downloads two pinned files, checks their SHA-256 and writes strokes.json.
Run with --check to verify that the committed strokes.json is reproduced.

- Japanese hiragana よ う こ そ: KanjiVG r20260714, CC BY-SA 3.0.
  Each path is a stroke centre line in writing order and direction.
- Traditional Chinese 歡 迎 (Taiwan standard): AnimCJK graphicsZhHant.txt,
  Arphic Public License. Each median is a stroke centre line in writing
  order and direction, y pointing up, baseline at 900.
"""

import hashlib
import io
import json
import re
import sys
import urllib.request
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
KANJIVG = {
    "url": "https://github.com/KanjiVG/kanjivg/releases/download/r20260714/kanjivg-20260714-main.zip",
    "sha256": "b5df6cd2bc249dd49b8041eb99e38ba9f8dc6b9ea57962a80084b4a315d1a7fc",
    "version": "r20260714",
    "license": "CC BY-SA 3.0",
    "home": "https://kanjivg.tagaini.net",
}
ANIMCJK = {
    "url": "https://raw.githubusercontent.com/parsimonhi/animCJK/5bcfadee2ecdea8f87bea22fef6985017b116191/graphicsZhHant.txt",
    "sha256": "0ef2ff93d3b9724b6bb12d2d8c805bf075e911bd0c11e69b774339808e02c7c8",
    "version": "5bcfadee2ecdea8f87bea22fef6985017b116191",
    "license": "Arphic Public License",
    "home": "https://github.com/parsimonhi/animCJK",
}


def fetch(source):
    with urllib.request.urlopen(source["url"], timeout=120) as r:
        data = r.read()
    digest = hashlib.sha256(data).hexdigest()
    if digest != source["sha256"]:
        sys.exit(f"SHA-256 mismatch for {source['url']}: {digest}")
    return data


def kana(chars):
    archive = zipfile.ZipFile(io.BytesIO(fetch(KANJIVG)))
    out = {}
    for c in chars:
        svg = archive.read(f"kanji/{ord(c):05x}.svg").decode("utf-8")
        ids = re.findall(r'<path id="kvg:[0-9a-f]+-s(\d+)" d="([^"]+)"', svg)
        assert [int(n) for n, _ in ids] == list(range(1, len(ids) + 1)), c
        out[c] = [d for _, d in ids]
    return out


def hanzi(chars):
    out = {}
    for line in fetch(ANIMCJK).decode("utf-8").splitlines():
        entry = json.loads(line)
        if entry["character"] in chars:
            out[entry["character"]] = entry["medians"]
    assert set(out) == set(chars), out.keys()
    return out


def build():
    meta = lambda s: {k: s[k] for k in ("url", "sha256", "version", "license", "home")}
    data = {
        "ja-Hira": {
            "source": meta(KANJIVG),
            "units": "KanjiVG SVG path, 109 x 109, y down",
            "strokes": kana("ようこそ"),
        },
        "zh-Hant-TW": {
            "source": meta(ANIMCJK),
            "units": "AnimCJK median polyline, 1024 x 1024, y up, baseline 900",
            "strokes": hanzi("歡迎"),
        },
    }
    return json.dumps(data, ensure_ascii=False, indent=1) + "\n"


if __name__ == "__main__":
    text = build()
    target = HERE / "strokes.json"
    if "--check" in sys.argv:
        if target.read_text(encoding="utf-8") != text:
            sys.exit("strokes.json differs from the pinned sources")
        print("strokes.json matches the pinned sources")
    else:
        target.write_text(text, encoding="utf-8")
        print("Wrote", target)
