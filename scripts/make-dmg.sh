#!/bin/bash
# Package BetterView.app into a drag-to-Applications disk image with a custom Finder window.
# Usage: scripts/make-dmg.sh path/to/BetterView.app path/to/BetterView.dmg
set -euo pipefail
cd "$(dirname "$0")/.."

app="${1:?Usage: scripts/make-dmg.sh BetterView.app output.dmg}"
dmg="${2:?Usage: scripts/make-dmg.sh BetterView.app output.dmg}"
assets="Resources/DMG"
work="build/dmg"
mkdir -p "$work"

# dmgbuild writes the Finder layout (.DS_Store) itself, without scripting Finder,
# so the same window comes out on a headless CI runner. Pinned in a private venv.
venv="$work/venv"
if [[ ! -x "$venv/bin/dmgbuild" ]]; then
    python3 -m venv "$venv"
    "$venv/bin/pip" install --quiet --disable-pip-version-check 'dmgbuild==2.0.0'
fi

# One TIFF carrying both resolutions gives a sharp background on Retina displays.
tiffutil -cathidpicheck "$assets/background.png" "$assets/background@2x.png" \
    -out "$work/background.tiff" >/dev/null 2>&1

rm -f "$dmg"
"$venv/bin/dmgbuild" -s "$assets/settings.py" \
    -D app="$app" -D background="$work/background.tiff" \
    BetterView "$dmg"
hdiutil verify "$dmg" >/dev/null
echo "Disk image ready: $dmg"
