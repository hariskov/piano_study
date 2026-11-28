#!/usr/bin/env bash
# Builds one self-extracting shell executable from what Maven built: the UI (frontend/dist/renderer),
# the window shell (frontend/shell) and the jlink runtime (backend/pp-app/target/runtime).
# Run through ./mvnw -Pbundle package.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
frontend="$root/frontend"
runtime="$root/backend/pp-app/target/runtime"
out="$frontend/target/bundle"
app="$out/piano-player"
version="$(sed -n 's/^  "version": "\(.*\)",$/\1/p' "$frontend/package.json")"

fail() {
    echo "build-bundle: $*" >&2
    exit 1
}

[[ -f "$frontend/dist/renderer/index.html" ]] || fail "the UI isn't built; run ./mvnw package first"
[[ -x "$runtime/bin/pp" ]] || fail "the Java runtime isn't linked; run ./mvnw -Pbundle package"

rm -rf "$out"
mkdir -p "$app"
cp "$frontend/shell/piano-player" "$frontend/shell/piano-player.js" "$frontend/shell/backendCare.js" \
    "$root/packaging/piano-player.svg" "$app/"
cp -a "$frontend/dist/renderer" "$app/renderer"
cp -a "$runtime" "$app/backend"

payload="$out/payload.tar.xz"
tar -C "$out" -c piano-player | xz -T0 -6 > "$payload"
id="$version-$(sha256sum "$payload" | cut -c1-12)"

# The payload is unpacked once per build into the user's cache; older unpacked builds are removed.
header="$(cat <<'RUN'
#!/bin/sh
set -eu
cache="${XDG_CACHE_HOME:-$HOME/.cache}/piano-player/app"
dir="$cache/@ID@"
if [ ! -x "$dir/piano-player" ]; then
    mkdir -p "$cache"
    tmp="$(mktemp -d "$cache/.unpack.XXXXXX")"
    tail -n +@SKIP@ "$(readlink -f "$0")" | xz -d | tar -x -C "$tmp"
    find "$cache" -mindepth 1 -maxdepth 1 ! -path "$tmp" -exec rm -rf {} +
    mv "$tmp/piano-player" "$dir"
    rmdir "$tmp"
fi
self="$(readlink -f "$0")"
data="${XDG_DATA_HOME:-$HOME/.local/share}"
entry="$data/applications/bg.petarh.piano.Player.desktop"
icon="$data/icons/hicolor/scalable/apps/bg.petarh.piano.Player.svg"
case "${1:-}" in
--install)
    mkdir -p "${entry%/*}" "${icon%/*}"
    cp "$dir/piano-player.svg" "$icon"
    printf '%s\n' "[Desktop Entry]" "Type=Application" "Name=Piano Player" \
        "Comment=Practise the piano with a MIDI keyboard" "Exec=\"$self\"" "Icon=bg.petarh.piano.Player" \
        "Categories=Education;Music;" "Keywords=piano;midi;music;practice;" "Terminal=false" > "$entry"
    echo "Piano Player is in your applications menu now (run with --uninstall to remove it)."
    exit 0 ;;
--uninstall)
    rm -f "$entry" "$icon"
    rm -rf "$cache"
    echo "Removed Piano Player's menu entry, icon and unpacked copy. Your songs and settings are kept."
    exit 0 ;;
esac
exec "$dir/piano-player" "$@"
RUN
)"
skip=$(($(printf '%s\n' "$header" | wc -l) + 1))
bundle="$out/piano-player-$version-x86_64.sh"
{
    printf '%s\n' "$header" | sed -e "s/@ID@/$id/" -e "s/@SKIP@/$skip/"
    cat "$payload"
} > "$bundle"
chmod +x "$bundle"
rm -rf "$app" "$payload"
echo "Built $bundle"
