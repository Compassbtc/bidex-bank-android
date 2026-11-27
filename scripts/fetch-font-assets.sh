#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
FONT_DIR="$ROOT/app/src/main/res/font"
LICENSE_DIR="$ROOT/app/src/main/assets/licenses"

mkdir -p "$FONT_DIR" "$LICENSE_DIR"

fetch() {
  local url="$1"
  local destination="$2"
  curl --fail --location --retry 4 --retry-all-errors --connect-timeout 20 "$url" --output "$destination"
  test -s "$destination"
}

# Official Google Fonts variable TTFs. These are bundled into the APK at build time.
fetch "https://raw.githubusercontent.com/google/fonts/main/ofl/inter/Inter%5Bopsz%2Cwght%5D.ttf" "$FONT_DIR/inter_variable.ttf"
fetch "https://raw.githubusercontent.com/google/fonts/main/ofl/jetbrainsmono/JetBrainsMono%5Bwght%5D.ttf" "$FONT_DIR/jetbrains_mono_variable.ttf"
fetch "https://raw.githubusercontent.com/google/fonts/main/ofl/inter/OFL.txt" "$LICENSE_DIR/Inter-OFL.txt"
fetch "https://raw.githubusercontent.com/google/fonts/main/ofl/jetbrainsmono/OFL.txt" "$LICENSE_DIR/JetBrains-Mono-OFL.txt"

# Verify these are real TrueType/OpenType font files, not HTML error pages.
python3 - "$FONT_DIR/inter_variable.ttf" "$FONT_DIR/jetbrains_mono_variable.ttf" <<'PY'
import pathlib
import sys

for raw_path in sys.argv[1:]:
    path = pathlib.Path(raw_path)
    data = path.read_bytes()
    if len(data) < 100_000 or data[:4] not in (b"\x00\x01\x00\x00", b"OTTO", b"true"):
        raise SystemExit(f"Invalid or incomplete font file: {path}")
    print(f"Verified {path.name}: {len(data)} bytes")
PY
