# TokenWise Blueprint

Turn a 16-bar loop or a blank Set into a full tech house / EDM arrangement in one click.

Blueprint is a Max for Live MIDI effect for **Ableton Live 11 and 12** (Suite, or Standard with Max for Live). It writes **structure only**:

- named, coloured **arrangement locators** (Intro, Groove, Break 1, Build 1, Drop 1A, Drop 1B, Break 2, Build 2, Drop 2, Outro)
- one coloured, named **section clip** per section on a track called `Blueprint | Sections`
- optional **Clip Mapping**: starter tracks (`BP | Kick`, `BP | Sub Bass`, `BP | Bass`, `BP | Clap`, `BP | Hats`, `BP | Perc`, `BP | Stabs`, `BP | Vox Chop`, `BP | FX / Riser`) with named, colour-coded, empty clips placed bar for bar ("Kick | HPF", "Riser", "Vox Chop | Build" ...)

It adds no audio, no samples and no MIDI notes. You fill the map in with your own sounds.

## Install

1. Drag **TokenWise_Blueprint.amxd** onto any MIDI track (for example the track your loop's MIDI is on, or a new empty MIDI track).
2. That's it. MIDI passes through the device unchanged, so it doesn't affect what's on the track.

Tip: save it in your User Library (Places > User Library) so it's one drag away in every project.

## Use

| Control | What it does |
|---|---|
| **GENRE** | Tech House, Minimal / Deep Tech, UKG, Afro House, Melodic Techno, Bass House |
| **STYLE** | Arrangement styles for the genre (19 in total). Picking one loads its BPM, key and scale. |
| **BPM / KEY / SCALE** | Edit freely. They are only written to your Set when **SET** is on. |
| **SET TEMPO · KEY · SCALE** | On: BUILD also sets the Set's tempo, root note and scale. Off: those are left alone. |
| **CLIP MAPPING** | On: builds the BP starter tracks and clips. Off: locators and section clips only. |
| **BUILD** | Builds the arrangement from bar 1. |
| **CLEAR** | Press twice within 3 seconds. Removes only what Blueprint made. |

The status line tells you what happened, for example `Built 10 locators · 81 clips` or `Nothing to add`.

### Safe by design

- **Undo:** one Cmd-Z (Ctrl-Z) undoes a whole BUILD or CLEAR.
- **Build again any time.** Blueprint only adds what's missing; it never duplicates. Build with Clip Mapping off first, then turn it on and build again to add the starter tracks.
- **Your work is never touched.** Blueprint only writes to tracks named `BP | ...` and `Blueprint | Sections`. If one of your own locators already sits where a Blueprint locator would go, Blueprint leaves yours alone and skips that one. If a clip is already where a Blueprint clip would go on a BP track, it is skipped too (the status line shows "skipped").
- If a `BP | ...` name is taken by a track Blueprint can't use (an audio or group track), it makes `BP | Kick (2)` instead.
- **CLEAR** deletes the `BP | ...` tracks, the `Blueprint | Sections` track, and the locators Blueprint placed (those that match a section clip's name and position). Your own tracks and locators stay.
- Stop playback before BUILD or CLEAR (Blueprint uses the arrangement position to place locators and asks you to stop if the Set is playing). Your playhead position is restored afterwards.

### Notes

- Everything is placed in bars from the start of the Arrangement and follows your Set's time signature.
- Setting key and scale needs a Live version that exposes them to Max for Live. If yours doesn't, tempo is still set and the status line says so.
- Your GENRE, STYLE, BPM, KEY, SCALE and toggle choices are saved with your Set.
- Style names are style references only. Blueprint contains structural metadata (section lengths and clip labels), no audio, samples, MIDI or lyrics from any artist.

## Requirements

Ableton Live 11 or 12 with Max for Live. Live 12 creates the clips directly; Live 11 uses a compatible route (a temporary clip in the track's first free Session slot, copied to the Arrangement, then removed).
