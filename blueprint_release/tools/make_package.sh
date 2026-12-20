#!/bin/sh
# Builds out/TokenWise_Blueprint.zip from ../blueprint/dist + package/README.txt.
# The zip is the PAID file: it goes to the private R2 bucket, never into git or public/.
set -eu
HERE=$(cd "$(dirname "$0")/.." && pwd)
DIST="$HERE/../blueprint/dist"
OUT="$HERE/out"
STAGE="$OUT/stage/TokenWise_Blueprint"
rm -rf "$OUT/stage" "$OUT/TokenWise_Blueprint.zip"
mkdir -p "$STAGE"
cp "$DIST/TokenWise_Blueprint.amxd" "$STAGE/"
# blueprint.js is only needed while the device is unfrozen. Once a frozen .amxd is in
# ../blueprint/dist, set FROZEN=1 to leave it out (and drop its line from README.txt).
if [ "${FROZEN:-0}" != "1" ]; then cp "$DIST/blueprint.js" "$STAGE/"; fi
cp "$HERE/package/README.txt" "$STAGE/"
(cd "$OUT/stage" && python3 -m zipfile -c "$OUT/TokenWise_Blueprint.zip" TokenWise_Blueprint)
rm -rf "$OUT/stage"
python3 -m zipfile -l "$OUT/TokenWise_Blueprint.zip"
