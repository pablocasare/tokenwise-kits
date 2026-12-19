#!/usr/bin/env python3
"""Validate templates/blueprint_templates.json.

Checks:
  - 6 genres, each with 3-4 styles, unique names
  - every style has exactly the 10 standard sections in the standard order
    (no extra sections are used in the launch library; if extras are ever
    added they must be documented in BUILD_NOTES.md and listed in
    ALLOWED_EXTRA_SECTIONS below)
  - section bars are positive integers
  - every track's `clips` length equals the section count
  - clip entries are null or non-empty strings
  - bpm 60-200, key in the 12 names, scale Minor/Major
  - colours (tracks, sections, section track) are Live colour indexes 0-69
  - every style has the 9 standard tracks

Usage: python3 tools/validate_templates.py [path/to/blueprint_templates.json]
Exit code 0 = valid, 1 = errors (printed).
"""
import json
import os
import sys

STANDARD_SECTIONS = ["Intro", "Groove", "Break 1", "Build 1", "Drop 1A",
                     "Drop 1B", "Break 2", "Build 2", "Drop 2", "Outro"]
ALLOWED_EXTRA_SECTIONS = []  # none in v1
STANDARD_TRACKS = ["Kick", "Sub Bass", "Bass", "Clap", "Hats", "Perc",
                   "Stabs", "Vox Chop", "FX / Riser"]
KEYS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
SCALES = ["Minor", "Major"]
SECTION_TYPES = ["Intro", "Groove", "Break", "Build", "Drop", "Outro"]


def is_color(v):
    return isinstance(v, int) and not isinstance(v, bool) and 0 <= v <= 69


def validate(data):
    errors = []
    err = errors.append

    if data.get("version") != 1:
        err("version must be 1")
    if data.get("sectionOrder") != STANDARD_SECTIONS:
        err("sectionOrder must equal the standard 10 sections")

    sc = data.get("sectionColors", {})
    for t in SECTION_TYPES:
        if not is_color(sc.get(t)):
            err("sectionColors.%s must be a colour index 0-69" % t)
    if not is_color(data.get("sectionTrackColor")):
        err("sectionTrackColor must be a colour index 0-69")

    genres = data.get("genres")
    if not isinstance(genres, list) or not genres:
        err("genres must be a non-empty list")
        return errors
    if len(genres) != 6:
        err("expected 6 genres, found %d" % len(genres))

    gnames = [g.get("name") for g in genres]
    if len(set(gnames)) != len(gnames):
        err("duplicate genre names")

    for g in genres:
        gname = g.get("name")
        if not isinstance(gname, str) or not gname:
            err("genre without a name")
            continue
        styles = g.get("styles") or []
        if not 3 <= len(styles) <= 4:
            err("%s: expected 3-4 styles, found %d" % (gname, len(styles)))
        snames = [s.get("name") for s in styles]
        if len(set(snames)) != len(snames):
            err("%s: duplicate style names" % gname)

        for s in styles:
            where = "%s / %s" % (gname, s.get("name"))
            bpm = s.get("bpm")
            if not isinstance(bpm, (int, float)) or isinstance(bpm, bool) or not 60 <= bpm <= 200:
                err("%s: bpm %r out of range 60-200" % (where, bpm))
            if s.get("key") not in KEYS:
                err("%s: key %r not in %s" % (where, s.get("key"), KEYS))
            if s.get("scale") not in SCALES:
                err("%s: scale %r not Minor/Major" % (where, s.get("scale")))

            sections = s.get("sections") or []
            names = [x.get("name") for x in sections]
            core = [n for n in names if n not in ALLOWED_EXTRA_SECTIONS]
            if core != STANDARD_SECTIONS:
                err("%s: sections must be the 10 standard sections in order, got %s" % (where, names))
            for x in sections:
                b = x.get("bars")
                if not isinstance(b, int) or isinstance(b, bool) or b <= 0:
                    err("%s: section %r has invalid bars %r" % (where, x.get("name"), b))

            tracks = s.get("tracks") or []
            tnames = [t.get("name") for t in tracks]
            if tnames != STANDARD_TRACKS:
                err("%s: tracks must be %s, got %s" % (where, STANDARD_TRACKS, tnames))
            for t in tracks:
                tw = "%s / track %r" % (where, t.get("name"))
                if not is_color(t.get("color")):
                    err("%s: colour %r not 0-69" % (tw, t.get("color")))
                clips = t.get("clips")
                if not isinstance(clips, list) or len(clips) != len(sections):
                    err("%s: clips length %s != section count %d"
                        % (tw, len(clips) if isinstance(clips, list) else "n/a", len(sections)))
                    continue
                for i, c in enumerate(clips):
                    if c is not None and (not isinstance(c, str) or not c.strip()):
                        err("%s: clip %d must be null or a non-empty string" % (tw, i))
                    if isinstance(c, str) and (";" in c or "," in c):
                        err("%s: clip %d name %r must not contain ';' or ','" % (tw, i, c))
    return errors


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, "..", "templates", "blueprint_templates.json")
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    errors = validate(data)
    n_styles = sum(len(g.get("styles") or []) for g in data.get("genres") or [])
    if errors:
        print("INVALID: %d error(s)" % len(errors))
        for e in errors:
            print("  - " + e)
        return 1
    print("OK: %d genres, %d styles" % (len(data["genres"]), n_styles))
    return 0


if __name__ == "__main__":
    sys.exit(main())
