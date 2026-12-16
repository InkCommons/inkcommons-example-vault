# InkCommons industrial video preview

This folder builds the local, silent English-language concept preview. It starts with an illustrative cursive animation, shows a synthetic InkCommons editor session and pressure replay, then places an industrial simulation in context. The industrial section uses a static documentation image; it does not claim a live connection between applications. The default animation uses a typeface. The optional vector mode follows synthetic pen trajectories from InkCommons Cursive.

## Build

Install Python 3, the packages in `requirements.txt`, FFmpeg with libx264, and DejaVu Sans. Pillow must have Raqm enabled for contextual ligatures. Then run:

```sh
python3 -m venv /tmp/inkcommons-video-venv
/tmp/inkcommons-video-venv/bin/pip install -r video/industrial-plugin/requirements.txt
PYTHON=/tmp/inkcommons-video-venv/bin/python video/industrial-plugin/render.sh
```

The output is `video/industrial-plugin/build/inkcommons-plugin-preview.mp4`. Set `INK_VIDEO_TEXT` to change the opening text, `INK_VIDEO_WORKDIR` to choose another working directory, and `PYTHON` to select the interpreter. Pass an output path as the first argument. On systems where DejaVu is installed elsewhere, set `INK_VIDEO_FONT` and `INK_VIDEO_FONT_BOLD` to the regular and bold font files.

For example:

```sh
INK_VIDEO_TEXT='Industrial notes' video/industrial-plugin/render.sh /tmp/industrial-notes.mp4
```

The default opening uses the unmodified Marelle 2 typeface, distributed under the SIL Open Font License 1.1; the license is included in `assets/Marelle-LICENSE.txt`. Its forms are rendered and transformed for the illustrative animation. The stored editor video and reactor image are synthetic demonstration material. No file in this folder publishes anything.

## French cursive title

To use pressure and timing from the vector model, build the sibling checkout and run from the example vault root.

```sh
cargo build --release --manifest-path ../inkcommons-cursive/Cargo.toml
PYTHONPATH="$PWD/../inkcommons-cursive/python" INK_CURSIVE_BACKEND=vector \
  INK_VIDEO_TEXT=InkCommons INK_VIDEO_HAND=anglaise INK_VIDEO_SEED=7 \
  video/industrial-plugin/render.sh /tmp/plugin-preview.mp4
```

Choose `everyday`, `connected` (default), `anglaise`, `ronde` or `manuscript` with `INK_VIDEO_HAND`. This mode needs the v2 French layout API and Pillow renderer. It fits the generated pen motion into the existing title timeline, including pen-up pauses. It accepts the character set listed in the InkCommons Cursive README and fails explicitly for unsupported titles. The two raster modes below are still available.

## Optional Rust tracing backend

An experimental sibling checkout of `inkcommons-cursive` can compute the skeleton traversal in Rust. Build it with `cargo build --release`, then set `PYTHONPATH` to its `python` directory and `INK_CURSIVE_BACKEND=rust` when running the script. The default Python implementation remains available while the two prototypes are compared. Both operate on a shaped raster and neither recreates a recorded pen gesture.
