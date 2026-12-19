# InkCommons in Obsidian

This silent, English-language preview follows four real notes in a disposable Obsidian vault. The Rust writing engine supplies pressure and timing. A recording driver sends synthetic pen events to the drawing editor. The ten greetings are saved in one InkML attachment and played back by seeking the plugin's replay slider at 40 ms intervals. The camera records the resulting frames, so the video does not measure application latency.

| Start | Scene |
| --- | --- |
| 00:00 | Use the ribbon button, write InkCommons and save the title. |
| 00:08 | Replay French, English, Spanish, Greek, Arabic, Japanese, Korean and Persian greetings, then Traditional Chinese and Japanese in vertical columns. |
| 00:46 | Connect a source, resistor and LED. Add a Mermaid flowchart, import a synthetic board layout and mark TP1. |
| 01:12 | Run the AnyWidget Instruments Industrial dashboard with simulated data. |
| 01:18 | Insert a static snapshot into Obsidian, annotate the temperature and target, then reopen the saved SVG. |

The dashboard runs separately in Chromium. Its instruments receive deterministic samples through the project's own browser test host. The imported PNG stays fixed. The handwritten marks and highlight remain individually editable in the development build.

The annotations are placed from the ink, not from fixed coordinates. engine.cjs returns the ink box, baseline and body height of each written text. Each highlight spans the lowercase body of its words, or the digit height for numbers and units, and ends 3 units outside the first and last letter, round caps included. The marker uses the widest pen (16 units). It is then sent behind the ink with the editor's Send to back command (Ctrl+[), between two captured frames. The TP1 lead ends at the middle of the label's digits. The temperature arrow runs from the left of the 64.2 °C reading to the newest sample of the red trace, which instruments.cjs finds in the snapshot and saves as reactor-tip.json. The arrow stops 9 units short of that point and ends in a one-stroke head along the shaft.

## Greetings

engine.cjs writes Ink/Greetings.inkml in the canonical form that the plugin can edit. It also writes greetings-data/Greetings.annotated.inkml with the same traces. In that copy each greeting is a `traceGroup` with `truth`, a BCP 47 `language` tag with its script subtag, a `direction` (`ltr`, `rtl` or `vertical-rl`) and a `source` annotation. The plugin shows such a file as preview only, because saving would drop the annotations. `direction` is a proposed annotation, outside InkML profile v1.

| Greeting | Language | Direction | Strokes from |
| --- | --- | --- | --- |
| Bonjour le monde ! | fr-Latn | ltr | InkCommons Cursive |
| Hello, world! | en-Latn | ltr | InkCommons Cursive |
| ¡Hola, mundo! | es-Latn | ltr | InkCommons Cursive |
| Καλημέρα | el-Grek | ltr | InkCommons Cursive |
| مرحبا | ar-Arab | rtl | InkCommons Cursive, dots after the letter group |
| こんにちは | ja-Hira | ltr | InkCommons Cursive |
| 환영합니다 | ko-Hang | ltr | InkCommons Cursive, jamo top to bottom and left to right |
| خوش آمدید | fa-Arab | rtl | InkCommons Cursive, dots and madda after the letter group |
| 歡迎 | zh-Hant-TW | vertical-rl | AnimCJK, Taiwan standard order |
| ようこそ | ja-Hira | vertical-rl | KanjiVG |

The vertical cells stay upright and run top to bottom. The Chinese column on the right is written before the Japanese column on its left. The Chinese and Japanese stroke data are pinned in greetings-data. Run `python3 -I greetings-data/extract.py --check` to download the pinned files, check their SHA-256 and compare the extract. See [greetings-data/CREDITS.md](greetings-data/CREDITS.md) for the sources, licences and order checks.

## Recording environment

Use local development builds. A stock installation with the same version number may lack the image and Mermaid controls. This directory contains no plugin bundle or renderer.

- Obsidian 1.15.1 for Linux, Xvfb, English UI, 1600 × 800 content area.
- Node 24.7.0, Playwright 1.63.0 with Chromium and jsdom 26.1.0.
- Python 3 with Pillow, Inter OTF fonts and FFmpeg with libx264.
- Sibling checkout of inkcommons-obsidian at 14e4165 with the local Mermaid renderer enabled. The recorded main.js has SHA-256 `2b769753c4e09ecaad00c2f6ba2b6cc23c6f3ae87b24794d53a8c2fc90625b65`.
- Sibling checkout of inkcommons-core at 8f54eb2 with dist/index.js built.
- InkCommons Cursive 4a22591 via its writing systems WebAssembly module, built from the engine checkout with `cargo build --release --example writing_systems --target wasm32-unknown-unknown` and passed with INK_WASM. The recorded module has SHA-256 `d7fb284aae0feb383e68cb92c4a361526ccb6f6f9b12cb81a34abaf52527b22d`. This revision writes acronyms, identifiers and units (LED, TP1, °C) with plain capitals. Without INK_WASM, engine.cjs reads the module from a sibling website checkout named inkcommons-site-size.
- AnyWidget Instruments Industrial at 006e8f0 with its frontend built under src/anywidget_instruments/static. The dashboard uses e2e/host/reactor.html. See AnyWidget-LICENSE.txt.

## Record locally

Run from this directory in a Bash shell. Set OBSIDIAN_BIN to the Linux executable if it differs from the default in launch.sh. Use AWI_DIR to locate the instruments checkout, INK_WASM for engine.wasm, INK_ASSETS for the website assets directory and INTER for the font directory. Use a fresh, private output directory. The launch script loads the local plugin, and prepare.cjs enables it after checking the exact temporary vault path.

```bash
set -e
export W="$(mktemp -d "$HOME/inkcommons-video-XXXXXX")"
export NODE_PATH="$PWD/../../../inkcommons-core/node_modules:$PWD/../../../inkcommons-obsidian/node_modules"
node engine.cjs
node instruments.cjs
bash launch.sh >"$W/obsidian.log" 2>&1 &
for i in {1..60}; do
  if test -s "$W/current" && test -s "$(cat "$W/current")/config/obsidian/DevToolsActivePort"; then
    break
  fi
  sleep 1
done
node prepare.cjs
node words.cjs
node greetings.cjs
node circuit.cjs
node reactor.cjs
python3 package.py
python3 edit.py
```

On a busy machine, set STUDIO_TIMEOUT (in milliseconds, for example 30000) to give Playwright actions more time. It does not change the captured frames.

Close the disposable app after recording by running the following command in the same shell. The connection helper checks the temporary vault path before running any action.

```bash
node -e 'require("./connect.cjs")(async ({p}) => p.evaluate(() => { setTimeout(() => window.close(), 100) }))'
```

The movie is saved as InkCommons-Obsidian.mp4 in W. To inspect selected frames without encoding, use `STILLS=1 python3 edit.py`. Check the crops in frame_for after changing scene timing or the display layout.

The archive InkCommons-Field-Notebook.zip includes the linked attachments, notes and license texts, including the credits for the vertical greetings. The packager verifies the pressure and time channels, embedded PNG bytes, editable Mermaid source, highlighter marks and six connected pins before exporting. A separate take can be selected with SESSION_1 through SESSION_4, each pointing to a session directory created by launch.sh. No settings, plugins, raw frames or app profiles are included. Nothing in these scripts publishes the recordings.
