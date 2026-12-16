#!/usr/bin/env bash
# Use a dedicated test profile, never a user's vault.
set -euo pipefail
cd "$(dirname "$0")"
: "${W:?Point W at a new working directory}"
ROOT=$(realpath ../../..)
bin=${OBSIDIAN_BIN:-"$HOME/.local/opt/obsidian-1.15.1/squashfs-root/obsidian"}
session=$(mktemp -d /tmp/ics-XXXXXX)
printf '%s\n' "$session" > "$W/current"
export HOME=$session/home XDG_CONFIG_HOME=$session/config XDG_CACHE_HOME=$session/cache XDG_DATA_HOME=$session/data TMPDIR=$session/tmp
profile=$session/config/obsidian
vault="$session/Field notebook"
plugin=$vault/.obsidian/plugins/inkcommons
mkdir -p "$profile" "$plugin" "$HOME" "$TMPDIR" "$vault/Ink"
cp "$ROOT"/inkcommons-obsidian/{main.js,styles.css,manifest.json} "$plugin"
echo '{"gridVisible":false,"folderMode":"fixed","fixedFolder":"Ink","cropPadding":32}' > "$plugin/data.json"
echo '["inkcommons"]' > "$vault/.obsidian/community-plugins.json"
echo '{"theme":"moonstone","baseFontSize":18,"accentColor":"#7353bd"}' > "$vault/.obsidian/appearance.json"
echo '{"spellcheck":false,"readableLineLength":false,"showInlineTitle":true,"livePreview":true,"alwaysUpdateLinks":true}' > "$vault/.obsidian/app.json"
printf '{"vaults":{"ff0b0123456789ab":{"path":"%s","ts":1234567890123,"open":true}},"updateDisabled":true,"disableGpu":true}' "$vault" > "$profile/obsidian.json"
if [ -d "$W/seed" ]; then cp -r "$W/seed/." "$vault"; fi
printf '# InkCommons\n' > "$vault/Welcome.md"
export XDG_RUNTIME_DIR="$session/runtime"
mkdir -m 700 "$XDG_RUNTIME_DIR"
exec xvfb-run -e "$session/xlog" -a -s '-screen 0 1600x900x24 -nolisten tcp' sh -c 'echo "$DISPLAY"; "$1" --remote-debugging-port=0 --disable-gpu; exit $?' _ "$bin"
