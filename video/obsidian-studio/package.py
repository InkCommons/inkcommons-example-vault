"""Validate the four saved notes and export only their linked attachments."""

import base64
import json
import os
import re
from pathlib import Path
import xml.etree.ElementTree as ET
from zipfile import ZipFile, ZIP_DEFLATED

HERE = Path(__file__).resolve().parent
W = Path(os.environ["W"])
session = Path((W / "current").read_text().strip())
archive = W / "InkCommons-Field-Notebook.zip"


def check_drawing(data, index):
    root = ET.fromstring(data)
    if index < 3:
        channels = {c.get("name") for c in root.findall(".//{*}channel")}
        assert {"X", "Y", "F", "T"} <= channels
        assert len(root.findall(".//{*}trace")) == (2 if index == 1 else 120)
        return
    shapes = json.loads(root.find("{*}metadata[@id='pwo-drawing']").text)["shapes"]
    (image,) = [s for s in shapes if s["kind"] == "image"]
    png = HERE / "indicator-board.png" if index == 3 else W / "reactor.png"
    assert (
        base64.b64decode(image["href"].split(",")[1], validate=True) == png.read_bytes()
    )
    ink = [s for s in shapes if s["kind"] == "free"]
    assert len(ink) > 8 and any(s.get("highlight") for s in ink)
    if index == 3:
        symbols = [s for s in shapes if s["kind"] == "symbol"]
        assert {s["sym"] for s in symbols} == {"vdc", "resistor", "led"}
        wires = [s for s in shapes if s.get("wire")]
        pins = {(s["id"], pin) for s in symbols for pin in (0, 1)}
        assert len(wires) == 3 and pins == {
            (w[end]["shape"], w[end]["pin"]) for w in wires for end in ("from", "to")
        }
        (diagram,) = [s for s in shapes if s["kind"] == "mermaid"]
        assert "Limit current" in diagram["source"] and diagram["preview"]


files = {}
for i, stem in enumerate(
    ("InkCommons", "Greetings", "LED indicator", "Batch reactor"), 1
):
    # A single scene may be reshot in a fresh vault.
    vault = Path(os.environ.get(f"SESSION_{i}", session)) / "Field notebook"
    note = (vault / f"{i:02}  {stem}.md").read_text()
    (link,) = re.findall(r"\[\[(?:Ink/)?([^/\]]+\.(?:inkml|svg))\]\]", note)
    content = (vault / "Ink" / link).read_bytes()
    check_drawing(content, i)
    attachment = "Ink/" + stem + Path(link).suffix
    files[attachment] = content
    files[f"{i:02} {stem}.md"] = note.split("[[")[0] + f"[[{attachment}]]\n"

files[
    "Start here.md"
] = """# InkCommons Field Notebook

Open this folder as a vault and enable InkCommons to replay the first two notes.
The pen input was generated with InkCommons Cursive.

- [[01 InkCommons]] — the opening title
- [[02 Greetings]] — ten greetings, horizontal and vertical, with pressure and timing
- [[03 LED indicator]] — circuit, Mermaid source and annotated board
- [[04 Batch reactor]] — an annotated snapshot from AnyWidget Instruments Industrial

The dashboard uses simulated data. The two SVG files can be viewed in a browser.
Editing every object requires the preview build used in the video. This vault
contains no plugins. Keep an original copy before editing with a different build.
"""
files["AnyWidget-LICENSE.txt"] = (HERE / "AnyWidget-LICENSE.txt").read_bytes()
# Two greetings derive from KanjiVG and AnimCJK, under their own licences.
for name in ("CREDITS.md", "ARPHICPL.TXT"):
    files["Ink/Greetings-" + name] = (HERE / "greetings-data" / name).read_bytes()
with ZipFile(archive, "w", ZIP_DEFLATED) as z:
    for name, data in files.items():
        z.writestr("InkCommons Field Notebook/" + name, data)
with ZipFile(archive) as z:
    assert z.testzip() is None
print(archive, archive.stat().st_size, "bytes")
