# TokenWise Blueprint for FL Studio: build notes

Status: **built and verified offline. Not yet imported into FL Studio.** Built in a Linux cloud container (Node 22, Python 3, headless Chromium), without FL Studio.

The Ableton build in `../blueprint/` was not modified.

## Layout

```
blueprint_fl/
  index.html                 UI (open by double-click)
  app.js                     UI logic
  lib/blueprint_fl.js        pure logic: validate templates, plan, write Type-1 MIDI, bar map (browser + Node)
  cli.js                     Node CLI export
  templates/blueprint_templates.json   byte-identical copy of ../blueprint/templates/blueprint_templates.json
  templates/blueprint_templates.js     same JSON text embedded as a string, so index.html works on file://
  tools/embed_templates.js   regenerates the .js from the .json (run if the JSON is ever replaced)
  test/test_blueprint_fl.js  offline tests with an independent SMF reader
  samples/                   one .mid + _arrangement.txt per genre (first style of each)
  ui_preview.png             headless-browser screenshot of the UI after BUILD
```

Run tests: `node --test test/test_blueprint_fl.js`

## MIDI file layout (decisions)

- Standard MIDI File, **format 1**, **PPQ 96**, 4/4, extension `.mid`. Written by hand in `lib/blueprint_fl.js` (no dependency).
- **Track 0** `Blueprint | Sections` (conductor): Track Name, Tempo (`FF 51`), Time Signature 4/4 (`FF 58 04 04 02 18 08`), Key Signature (`FF 59`, sharps/flats + minor flag, minor keys via their relative major, flats preferred for Db/Eb/Ab/Bb), one Marker (`FF 06`) per section at `(startBar - 1) x 4 x 96`. **No notes** on the conductor track (chosen option, so FL doesn't create a pointless channel for it).
- **Track 1** `BP | Sections`: one note per section, section start to section end minus **4 ticks** gap.
- **Tracks 2..10** `BP | <TrackName>` (Clip Mapping on only), template order, one note per non-null clip, same timing rule.
- Placeholder notes: pitch **60** for every track, velocity **80**, never overlapping on a track.
- A **Text event (`FF 01`)** with the clip label (e.g. `Kick | HPF`) sits at each note start on tracks 1+.
- Each track has its own MIDI channel (1-9, 11-16 in 1-based terms; channel 10 skipped). Not strictly needed, but harmless and avoids merging by channel.
- Every track ends with End of Track (`FF 2F 00`). Names are plain ASCII.
- File name `Blueprint_FL_<Genre>_<Style>`: spaces to underscores, anything outside `A-Z a-z 0-9 _ -` removed (so `Minimal / Deep Tech` becomes `Minimal_Deep_Tech`, since `/` can't go in a file name).

## Verified offline

- [x] 13/13 tests pass; **19/19 styles** export at default BPM, 60 and 200 BPM, with Clip Mapping on and off, and parse back correctly.
- [x] Template copy byte-identical to the Ableton build's file; embedded copy identical text; 6 genres, 19 styles, 10 sections in `sectionOrder`, clips length = section count.
- [x] Planner: Intro at bar 1, cumulative start bars, total bars = sum, one clip per non-null entry.
- [x] MIDI (read back with an independent reader in the test): `MThd`, format 1, track count, division 96; tempo = BPM; 4/4; key signature; marker count, ticks and text; track names exact; no `BP | <Track>` tracks when mapping is off; note starts/lengths; no overlaps; one End of Track per track, last event.
- [x] Second independent check with the Python `mido` library on all 6 samples: type 1, PPQ 96, tempo, key (e.g. Fm, Eb), 10 markers, 11 tracks, durations correct (e.g. 176 bars at 126 BPM = 335.2 s).
- [x] Bar map lists every section with its correct bar, BPM, key, scale, total bars and per-track clip labels.
- [x] UI in headless Chromium from `file://`: loads with no errors; genre change selects the first style and loads its defaults; BUILD renders the preview; EXPORT downloads both files, and the UI's `.mid` is byte-identical to the CLI's; Clip Mapping off works; BPM out of range shows an error.

## Checked in FL Studio (user test, Dom Dolla style, Mac, Dec 19 2026)

- [x] Import with Start new project + one channel per track works; tempo 126 correct.
- [x] **MIDI markers DO become Playlist time markers**, named and at the right bars (1, 33, 49, 65, 73, 89, 105, 121, 129, 161).
- [x] 10 channels, template order; no channel for the note-less conductor track.
- [x] Clips placed at the right bars; empty template sections leave gaps; leading empty bars kept.
- [ ] Not as hoped: each MIDI track becomes **one long pattern clip**, not one clip per section. The 4-tick gaps aren't visible at normal zoom, so consecutive sections look continuous inside a track.
- [ ] Clip labels (Text events) are not shown anywhere. Harmless; the bar map carries them.
- [ ] FL prefixes channel/pattern names with the file name: `Blueprint_FL_Tech_House_Dom_Dolla_style - BP | Kick`.
- [ ] Placeholder notes (all pitch 60) render as a thin line at the bottom of each clip.
- Key signature: no visible effect (as expected).

## Original open questions (before the test)

- [ ] Import works with **Start new project** + **Create one channel per track**; tempo matches.
- [ ] Channel Rack shows `BP | Sections`, `BP | Kick`, ... (does FL also make a channel for the note-less conductor track `Blueprint | Sections`?).
- [ ] **Do MIDI markers become Playlist time markers?** Image-Line doesn't document this. If not, the `BP | Sections` lane and `_arrangement.txt` still carry the structure.
- [ ] Are the patterns placed in the Playlist at the right bars, or only created as patterns? Does a clip start at bar 1 / bar 33 etc. with "Realign events" unticked?
- [ ] Do the 4-tick gaps keep adjacent clips separate, or does FL merge each track into one long pattern? (Likely one pattern per track; the notes then still show section boundaries inside it.)
- [ ] Do the Text events (clip labels) confuse the import or show up anywhere? If they cause problems, they can be removed in `writeMidi` (one line).
- [ ] Key signature: ignored or used? Harmless either way.

A MIDI controller script was not built (per spec: only if the MIDI route fails in your test).
