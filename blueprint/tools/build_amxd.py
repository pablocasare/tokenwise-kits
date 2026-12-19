#!/usr/bin/env python3
"""Pack TokenWise Blueprint into dist/.

Steps:
  1. Validate templates/blueprint_templates.json (fails the build on errors).
  2. Write dist/blueprint.js = src/blueprint.js with the template library inlined
     (replaces the `var BP_TEMPLATES = null; /*@@BP_TEMPLATES@@*/` line), so the device
     does not need to find the JSON at runtime.
  3. Copy the JSON to dist/ as well (runtime fallback if the inlined copy is missing).
  4. Wrap src/TokenWise_Blueprint.maxpat in Ableton's UNFROZEN device container:

        "ampf" <u32le 4> "mmmm"          device type: mmmm = MIDI effect
        "meta" <u32le 4> <u32le 0>
        "ptch" <u32le N> <N bytes: patcher JSON + "\\n\\0">

     An unfrozen .amxd references blueprint.js by name, so dist/blueprint.js must sit
     next to the .amxd (Max searches the device's folder), OR the device is frozen once
     in Max (see README / BUILD_NOTES) to get a single self-contained file.
  5. Re-read the .amxd and check the container and JSON parse back.

Usage: python3 tools/build_amxd.py
"""
import json
import os
import shutil
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, ".."))
sys.path.insert(0, HERE)
from validate_templates import validate  # noqa: E402

MARKER = "var BP_TEMPLATES = null; /*@@BP_TEMPLATES@@*/"
DEVICE_TYPE = b"mmmm"  # MIDI effect ("aaaa" audio effect, "iiii" instrument)


def pack_amxd(patcher_json_bytes):
    payload = patcher_json_bytes.rstrip(b"\x00").rstrip() + b"\n\x00"
    return (b"ampf" + struct.pack("<I", 4) + DEVICE_TYPE +
            b"meta" + struct.pack("<I", 4) + struct.pack("<I", 0) +
            b"ptch" + struct.pack("<I", len(payload)) + payload)


def unpack_amxd(data):
    chunks = {}
    pos = 0
    if data[:4] != b"ampf":
        raise ValueError("not an amxd (missing ampf)")
    while pos < len(data):
        tag = data[pos:pos + 4]
        (size,) = struct.unpack("<I", data[pos + 4:pos + 8])
        chunks[tag.decode("ascii")] = data[pos + 8:pos + 8 + size]
        pos += 8 + size
    if pos != len(data):
        raise ValueError("trailing bytes in container")
    return chunks


def main():
    src = os.path.join(ROOT, "src")
    dist = os.path.join(ROOT, "dist")
    os.makedirs(dist, exist_ok=True)

    tpath = os.path.join(ROOT, "templates", "blueprint_templates.json")
    with open(tpath, encoding="utf-8") as f:
        templates = json.load(f)
    errors = validate(templates)
    if errors:
        print("Template validation failed:")
        for e in errors:
            print("  - " + e)
        return 1

    with open(os.path.join(src, "blueprint.js"), encoding="utf-8") as f:
        js = f.read()
    if js.count(MARKER) != 1:
        print("blueprint.js: template marker not found exactly once")
        return 1
    inlined = "var BP_TEMPLATES = " + json.dumps(templates, separators=(",", ":"), ensure_ascii=True) + ";"
    js_out = js.replace(MARKER, inlined)
    with open(os.path.join(dist, "blueprint.js"), "w", encoding="utf-8", newline="\n") as f:
        f.write(js_out)
    shutil.copyfile(tpath, os.path.join(dist, "blueprint_templates.json"))

    with open(os.path.join(src, "TokenWise_Blueprint.maxpat"), "rb") as f:
        patcher_bytes = f.read()
    patcher = json.loads(patcher_bytes.decode("utf-8"))
    texts = [b["box"].get("text", "") for b in patcher["patcher"]["boxes"]]
    if "js blueprint.js" not in texts:
        print("patcher does not load blueprint.js")
        return 1

    amxd = pack_amxd(patcher_bytes)
    out = os.path.join(dist, "TokenWise_Blueprint.amxd")
    with open(out, "wb") as f:
        f.write(amxd)

    # Verify round trip
    chunks = unpack_amxd(open(out, "rb").read())
    assert chunks["ampf"] == DEVICE_TYPE, chunks["ampf"]
    assert set(chunks) == {"ampf", "meta", "ptch"}, set(chunks)
    back = json.loads(chunks["ptch"].rstrip(b"\x00").decode("utf-8"))
    assert back == patcher

    print("OK: %s (%d bytes, MIDI effect, unfrozen)" % (os.path.relpath(out, ROOT), len(amxd)))
    print("    dist/blueprint.js (%d bytes, templates inlined)" % len(js_out))
    print("    dist/blueprint_templates.json")
    return 0


if __name__ == "__main__":
    sys.exit(main())
