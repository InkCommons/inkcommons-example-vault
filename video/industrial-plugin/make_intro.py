#!/usr/bin/env python3
"""Draw an illustrative cursive title progressively, with deterministic variation."""
from __future__ import annotations

import argparse
import math
import os
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
FONT = ROOT / 'assets' / 'Marelle2-Regular.ttf'
FRAME_SIZE = (1280, 720)


def text_mask(text: str, max_width: int = 1050) -> Image.Image:
    """Shape arbitrary text with contextual cursive ligatures and join disconnected capitals."""
    from scipy import ndimage
    size = 140
    while size > 24:
        face = ImageFont.truetype(str(FONT), size, layout_engine=ImageFont.Layout.RAQM)
        if face.getlength(text, features=['liga', 'calt']) <= max_width:
            break
        size -= 2
    if face.getlength(text, features=['liga', 'calt']) > max_width:
        raise ValueError('Text is too long to fit the title card')
    mask = Image.new('L', FRAME_SIZE)
    draw = ImageDraw.Draw(mask)
    width = draw.textlength(text, font=face, features=['liga', 'calt'])
    bbox = draw.textbbox((0, 0), text, font=face, features=['liga', 'calt'])
    x = int((FRAME_SIZE[0] - width) / 2)
    y = int(360 - (bbox[1] + bbox[3]) / 2)
    draw.text((x, y), text, font=face, fill=255, features=['liga', 'calt'])

    # Find disconnected large letter groups within each word. Join close groups
    # with a thin curve; dots and accents are intentionally left separate.
    words = []
    index = 0
    for part in text.split(' '):
        if part:
            start = x + draw.textlength(text[:index], font=face, features=['liga', 'calt'])
            end = x + draw.textlength(text[:index + len(part)], font=face, features=['liga', 'calt'])
            words.append((start, end))
        index += len(part) + 1
    binary = np.asarray(mask) > 60
    labels, _ = ndimage.label(binary, structure=np.ones((3, 3), dtype=np.uint8))
    groups = []
    for number, area in enumerate(ndimage.find_objects(labels), 1):
        if area is None:
            continue
        ys, xs = area
        if ys.stop - ys.start < max(14, size * 0.3) or xs.stop - xs.start < 3:
            continue
        groups.append((xs.start, xs.stop, ys.start, ys.stop, number))
    groups.sort()
    for a, b in zip(groups, groups[1:]):
        if not any(start <= (a[0] + a[1]) / 2 <= end and start <= (b[0] + b[1]) / 2 <= end for start, end in words):
            continue
        if b[0] - a[1] > size * 0.36:
            continue
        floor = int(min(a[2], b[2]) + max(a[3] - a[2], b[3] - b[2]) * 0.52)
        ay, ax = np.where((labels == a[4]) & (np.indices(labels.shape)[0] >= floor))
        by, bx = np.where((labels == b[4]) & (np.indices(labels.shape)[0] >= floor))
        if not len(ax) or not len(bx):
            continue
        # Crop candidates near the opposing edges to keep the nearest-point
        # calculation bounded even for long connected cursive words.
        take_a = ax >= ax.max() - size * 0.38
        take_b = bx <= bx.min() + size * 0.38
        ax, ay, bx, by = ax[take_a], ay[take_a], bx[take_b], by[take_b]
        if not len(ax) or not len(bx):
            continue
        dist, nearest = ndimage.distance_transform_edt(labels != a[4], return_indices=True)
        best = int(np.argmin(dist[by, bx]))
        x1, y1 = int(nearest[1, by[best], bx[best]]), int(nearest[0, by[best], bx[best]])
        x2, y2 = int(bx[best]), int(by[best])
        if math.hypot(x2 - x1, y2 - y1) > size * 0.42:
            continue
        path = []
        for step in range(25):
            t = step / 24
            path.append((x1 + (x2-x1)*t, y1 + (y2-y1)*t + 3*math.sin(math.pi*t)))
        draw.line(path, fill=255, width=max(2, round(size / 48)), joint='curve')
    return mask


def organic_ink(mask: Image.Image, seed: int = 17) -> np.ndarray:
    """Vary the baseline and slant smoothly; widen vertical strokes for contrast."""
    from scipy import ndimage
    pixels = np.asarray(mask, dtype=np.uint8)
    # Vary stroke weight smoothly rather than retaining the font's constant width.
    thin = ndimage.minimum_filter(pixels, size=(3, 3))
    thick = ndimage.maximum_filter(pixels, size=(3, 7))
    yy, xx = np.indices(pixels.shape, dtype=np.float32)
    pressure = np.clip(0.52 + 0.30*np.sin(xx/31 + 0.8*np.sin(yy/43)) + 0.16*np.sin(xx/13), 0.12, 0.92)
    expanded = (thin*(1-pressure) + thick*pressure).astype(np.uint8)
    rng = np.random.default_rng(seed)
    noise = ndimage.gaussian_filter(rng.standard_normal(pixels.shape).astype(np.float32), sigma=28)
    scale = max(float(noise.std()), 1e-6)
    noise /= scale
    source_x = xx - 0.065 * (360 - yy) + 2.4 * noise
    source_y = yy - 5.2 * np.sin(xx / 83) - 2.3 * np.sin(xx / 29) + 1.8 * noise
    return ndimage.map_coordinates(expanded, [source_y, source_x], order=1, mode='constant').astype(np.uint8)


def skeletonize(mask: np.ndarray) -> np.ndarray:
    """Zhang–Suen thinning, implemented with array operations."""
    image = np.pad(mask > 80, 1)
    for _ in range(64):
        changed = False
        for phase in (0, 1):
            p2=image[:-2,1:-1]; p3=image[:-2,2:]; p4=image[1:-1,2:]; p5=image[2:,2:]
            p6=image[2:,1:-1]; p7=image[2:,:-2]; p8=image[1:-1,:-2]; p9=image[:-2,:-2]
            neighbors=[p2,p3,p4,p5,p6,p7,p8,p9]
            count=sum(p.astype(np.uint8) for p in neighbors)
            transitions=sum((~neighbors[i]) & neighbors[(i+1)%8] for i in range(8))
            if phase == 0:
                gates=~(p2 & p4 & p6) & ~(p4 & p6 & p8)
            else:
                gates=~(p2 & p4 & p8) & ~(p2 & p6 & p8)
            remove=image[1:-1,1:-1] & (count>=2) & (count<=6) & (transitions==1) & gates
            if np.any(remove):
                image[1:-1,1:-1][remove]=False
                changed=True
        if not changed:
            break
    return image[1:-1,1:-1]


def python_skeleton_order(mask: np.ndarray) -> np.ndarray:
    """Assign an illustrative visit order to the skeleton in Python."""
    skeleton=skeletonize(mask)
    coordinates=np.argwhere(skeleton)
    if not len(coordinates):
        raise ValueError('Text produced no visible ink')
    # Trace successive narrow writing regions in reading order. Within each
    # region, follow connected strokes instead of revealing a vertical wipe.
    minimum_x=int(coordinates[:, 1].min())
    bands={}
    for y,x in coordinates:
        bands.setdefault((int(x)-minimum_x)//65, set()).add((int(y),int(x)))
    order=np.full(mask.shape, -1, dtype=np.int32)
    tick=0
    previous=None
    for band in sorted(bands):
        remaining=bands[band]
        while remaining:
            if previous is None:
                start=min(remaining, key=lambda p:(p[1],p[0]))
            else:
                start=min(remaining, key=lambda p:((p[1]-previous[1])**2+(p[0]-previous[0])**2,p[1]))
            stack=[start]
            while stack:
                point=stack.pop()
                if point not in remaining:
                    continue
                remaining.remove(point)
                order[point]=tick
                tick+=1
                previous=point
                y,x=point
                neighbors=[(y+dy,x+dx) for dy in (-1,0,1) for dx in (-1,0,1) if (dy or dx) and (y+dy,x+dx) in remaining]
                neighbors.sort(key=lambda p:(p[1],-abs(p[0]-y),p[0]))
                stack.extend(neighbors)
    return order


def reveal_order(mask: np.ndarray, backend: str = 'python') -> np.ndarray:
    """Assign a progressive time to ink pixels by walking their thinned paths."""
    from scipy import ndimage
    if backend == 'rust':
        from inkcommons_cursive import trace_skeleton
        order = trace_skeleton(mask)
    else:
        order = python_skeleton_order(mask)
    skeleton = order >= 0
    _, nearest = ndimage.distance_transform_edt(~skeleton, return_indices=True)
    mapped = order[nearest[0], nearest[1]]
    mapped[mask == 0] = -1
    return mapped



def make_frames(text: str, destination: Path, frame_count: int = 150, backend: str = 'python') -> None:
    destination.mkdir(parents=True, exist_ok=True)
    regular=os.environ.get('INK_VIDEO_FONT', '/usr/share/fonts/ttf-dejavu/DejaVuSans.ttf')
    bold=os.environ.get('INK_VIDEO_FONT_BOLD', '/usr/share/fonts/ttf-dejavu/DejaVuSans-Bold.ttf')
    base=Image.new('RGB', FRAME_SIZE, '#f4f0e7')
    draw=ImageDraw.Draw(base)
    draw.rounded_rectangle((38,34,1242,686), radius=22, outline='#d7d0c4', width=2)
    draw.text((76,74), 'INKCOMMONS  /  THE DRAWING PLUGIN', font=ImageFont.truetype(bold,18), fill='#687778')
    draw.line((78,650,1202,650), fill='#c9c1b6')
    draw.text((80,665), 'ILLUSTRATED HANDWRITING  •  CONCEPT PREVIEW', font=ImageFont.truetype(regular,13), fill='#6d7774')
    ink=Image.new('RGB', FRAME_SIZE, '#111715')
    if backend == 'vector':
        from inkcommons_cursive import layout_text
        from inkcommons_cursive.render import masks
        points = layout_text(text, seed=int(os.environ.get('INK_VIDEO_SEED', '7')),
                             hand=os.environ.get('INK_VIDEO_HAND', 'connected'))
        times = (points[-1].time_ms * min(1., max(0., (i-5)/(frame_count-30)))
                 for i in range(frame_count))
        for frame, mask in enumerate(masks(points, times)):
            picture = base.copy()
            picture.paste('#111715', (80, 210, 1200, 510), mask)
            picture.save(destination / f'{frame:04}.png')
        return
    mask=organic_ink(text_mask(text))
    order=reveal_order(mask, backend)
    last=int(order.max())
    for frame in range(frame_count):
        progress=min(1.0, max(0.0, (frame-5)/(frame_count-30)))
        visible=np.where((order >= 0) & (order <= last*progress), mask, 0).astype(np.uint8)
        picture=Image.composite(ink, base, Image.fromarray(visible, mode='L'))
        picture.save(destination / f'{frame:04}.png')


def main() -> None:
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--text', default='InkCommons', help='Text to animate in the opening')
    parser.add_argument('--output', type=Path, default=ROOT / 'build' / 'frames')
    parser.add_argument('--backend', choices=['python', 'rust', 'vector'], default=os.environ.get('INK_CURSIVE_BACKEND', 'python'))
    args=parser.parse_args()
    if not args.text.strip():
        parser.error('Text cannot be empty')
    make_frames(args.text, args.output, backend=args.backend)


if __name__ == '__main__':
    main()
