#!/bin/bash
# Package BetterView.app into a drag-to-Applications disk image with a custom Finder window.
# Usage: scripts/make-dmg.sh path/to/BetterView.app path/to/BetterView.dmg
set -euo pipefail
# Third-party Python runs below: it must never see the Sparkle signing key.
unset SPARKLE_PRIVATE_KEY
cd "$(dirname "$0")/.."

app="${1:?Usage: scripts/make-dmg.sh BetterView.app output.dmg}"
dmg="${2:?Usage: scripts/make-dmg.sh BetterView.app output.dmg}"
assets="Resources/DMG"
work="build/dmg"
mkdir -p "$work"

# dmgbuild writes the Finder layout (.DS_Store) itself, without scripting Finder,
# so the same window comes out on a headless CI runner. Installed in a private venv
# from wheels pinned by hash; rebuilt whenever the requirements change.
venv="$work/venv"
requirements="$assets/requirements.txt"
if ! cmp -s "$requirements" "$venv/requirements.txt"; then
    rm -f "$venv/requirements.txt"
    python3 -m venv --clear "$venv"
    "$venv/bin/pip" install --quiet --disable-pip-version-check \
        --require-hashes --only-binary=:all: -r "$requirements"
    cp "$requirements" "$venv/requirements.txt"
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
