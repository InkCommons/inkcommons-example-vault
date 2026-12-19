"""Combine real 1600 x 800 captures and English editorial captions at 25 fps."""

import json
import os
from pathlib import Path
import subprocess
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parent
W = Path(os.environ["W"])
assets = Path(
    os.environ.get("INK_ASSETS", HERE.parents[2] / "inkcommons-site-size/assets")
)
font_root = Path(os.environ.get("INTER", "/usr/share/fonts/opentype/inter"))
scenes = ["opening", "greetings", "circuit", "widgets", "reactor"]
chapters = ["Handwriting", "Electronics", "Industrial notes"]
captions = [
    (
        0,
        "InkCommons Cursive",
        "The engine moves a simulated pen in the Obsidian drawing editor.",
    ),
    (
        0,
        "Ten greetings in one InkML file",
        "Replay the pen strokes with their original timing and pressure.",
    ),
    (
        0,
        "Follow the writing direction",
        "Arabic and Persian run right to left. Chinese and Japanese columns run top to bottom.",
    ),
    (
        1,
        "Build an LED indicator",
        "Choose a 5 V source, a 330 Ω resistor and an LED. Connect their pins.",
    ),
    (
        1,
        "Add a Mermaid flowchart",
        "Keep the diagram source editable alongside the circuit.",
    ),
    (1, "Mark the test point", "Import the board layout and circle TP1 with the pen."),
    (
        1,
        "Highlight the next step",
        "The handwriting, highlighter and board share one editable SVG.",
    ),
    (
        2,
        "AnyWidget Instruments Industrial",
        "Simulated batch heating in a separate dashboard. Watch the red temperature trace.",
    ),
    (
        2,
        "Bring the snapshot into Obsidian",
        "Insert the panel as a PNG and make space for the handover notes.",
    ),
    (
        2,
        "Annotate the temperature rise",
        "Circle the reading, point to the trend and highlight the target.",
    ),
    (
        2,
        "Reopen the saved drawing",
        "The snapshot and each pen stroke are still separate objects.",
    ),
]
navy = "#161e2b"
white = "#fffdf8"
mint = "#8ae3cd"
gray = "#bdc8d6"


def face(size, style="Medium"):
    return ImageFont.truetype(str(font_root / ("Inter-" + style + ".otf")), size)


def put(draw, x, y, text, size, color, weight="Medium", anchor="lm"):
    draw.text((x, y), text, font=face(size, weight), fill=color, anchor=anchor)


logo = Image.open(assets / "inkcommons-avatar.png").convert("RGB")


def band(chapter, title, subtitle):
    a = Image.new("RGB", (1600, 100), navy)
    d = ImageDraw.Draw(a)
    mask = Image.new("L", (62, 62))
    ImageDraw.Draw(mask).ellipse((0, 0, 61, 61), 255)
    a.paste(logo.resize((62, 62), Image.Resampling.LANCZOS), (32, 19), mask)
    put(d, 110, 35, "InkCommons", 27, white, "Bold")
    put(d, 111, 68, "OBSIDIAN   /   DEV PREVIEW", 13, mint, "SemiBold")
    d.line((338, 18, 338, 82), fill="#405061", width=2)
    put(d, 374, 34, title, 27, white, "SemiBold")
    assert d.textlength(subtitle, font=face(20)) < 930
    put(d, 375, 70, subtitle, 20, gray)
    put(d, 1560, 37, chapters[chapter], 21, white, "SemiBold", "rm")
    for j in range(3):
        x = 1390 + 60 * j
        d.rounded_rectangle(
            (x, 65, x + 50, 70), radius=2, fill=mint if j == chapter else "#4b5c6e"
        )
    return a


def closing():
    page = Image.new("RGB", (1600, 900), "#f8f5ed")
    mark = Image.open(assets / "inkcommons-mark-transparent.png").convert("RGBA")
    mark.thumbnail((560, 560), Image.Resampling.LANCZOS)
    page.paste(mark, (936, 166), mark)
    d = ImageDraw.Draw(page)
    put(d, 110, 225, "OBSIDIAN   /   PLUGIN PREVIEW", 23, "#a53927", "Bold")
    put(d, 102, 355, "InkCommons", 114, "#191919", "Bold")
    put(d, 110, 468, "Write, sketch and annotate in your vault.", 35, "#383d42")
    d.line((110, 551, 842, 551), fill="#bcb6af", width=2)
    put(d, 110, 620, "inkcommons.github.io/obsidian/", 33, "#992f1e", "SemiBold")
    put(
        d,
        110,
        806,
        "Development build  ·  Simulated pen input and process data",
        20,
        "#5e646b",
    )
    return page


def frame_for(im, scene, no, caption):
    # Cut closer to small controls and pins. Hold a steady crop throughout each action.
    rect = None
    if scene == "circuit":
        if 42 <= no <= 85:
            rect = (48, 300, 856, 704)
        if no == 86:
            rect = (352, 176, 1248, 624)
        # Board close-up from the TP1 ring to the end of the highlight. The
        # final hold (57 frames) shows the whole sheet again.
        if 166 <= no < 295:
            rect = (764, 355, 1592, 769)
    if scene == "reactor" and 36 <= no < 235:
        rect = (95, 144, 1505, 849)
    if rect:
        x, y, r, b = rect
        if b > 800:
            y -= b - 800
            b = 800
        im = im.crop((x, y, r, b)).resize((1600, 800), Image.Resampling.LANCZOS)
    base = Image.new("RGB", (1600, 900))
    base.paste(im)
    base.paste(bands[caption], (0, 800))
    return base


bands = [band(*entry) for entry in captions]
outro = closing()
frames = []
for scene in scenes:
    block = json.loads((W / scene / "frames.json").read_text())
    for item in block:
        frames.append((scene, item["filename"], item["length"], item["caption"]))
duration = sum(n for _, _, n, _ in frames) + 100
(W / "duration").write_text(str(duration))
print(duration, "frames", duration / 25, "seconds", flush=True)
if os.environ.get("STILLS"):
    for scene, filename, n, c in frames:
        no = int(filename[:4])
        if n > 15 or (scene, no) in [
            ("circuit", 70),
            ("circuit", 204),
            ("widgets", 110),
            ("reactor", 225),
        ]:
            frame_for(Image.open(W / scene / filename), scene, no, c).save(
                W / f"{scene}-{no}.png"
            )
    outro.save(W / "outro.png")
    raise SystemExit
enc = subprocess.Popen(
    [
        "ffmpeg",
        "-nostdin",
        "-y",
        "-loglevel",
        "error",
        "-filter_threads",
        "1",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgb24",
        "-s",
        "1600x900",
        "-r",
        "25",
        "-i",
        "-",
        "-an",
        "-vf",
        "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
        "-colorspace",
        "bt709",
        "-color_primaries",
        "bt709",
        "-color_trc",
        "bt709",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "16",
        "-threads",
        "2",
        "-movflags",
        "+faststart",
        str(W / "InkCommons-Obsidian.mp4"),
    ],
    stdin=subprocess.PIPE,
)


def push(img, n):
    buf = img.tobytes()
    for _ in range(n):
        enc.stdin.write(buf)


try:
    last = None
    for scene, filename, n, c in frames:
        img = Image.open(W / scene / filename)
        assert img.size == (1600, 800)
        frame = frame_for(img, scene, int(filename[:4]), c)
        if last != scene:
            print(scene, flush=True)
            last = scene
        push(frame, n)
    for i in range(1, 13):
        push(Image.blend(frame, outro, i / 12), 1)
    push(outro, 88)
finally:
    enc.stdin.close()
if enc.wait() != 0:
    raise SystemExit("Video encoding failed")
