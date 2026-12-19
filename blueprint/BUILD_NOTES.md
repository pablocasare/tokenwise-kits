# TokenWise Blueprint: build notes

Status: **code complete and tested offline. Not yet run in Ableton Live.**

This was built in a Linux cloud container with Node 22 and Python 3, without Max or Live. Everything that can be checked without Live has been checked (see "Verified"). Everything that depends on Live's or Max's real behaviour is listed under "Needs checking in Live", with the assumption made and the fallback in place.

## Layout

```
blueprint/
  src/
    TokenWise_Blueprint.maxpat   UI + wiring (presentation mode, 520 x 169), loads blueprint.js
    blueprint.js                 planner, diff, LOM executor, UI controller (ES5 for Max 8's js)
    ui_theme.json                colours and fonts used by the patcher
  templates/blueprint_templates.json   6 genres, 19 styles
  tools/
    validate_templates.py        template checks
    build_amxd.py                validate -> inline templates -> pack unfrozen .amxd -> verify
  dist/
    TokenWise_Blueprint.amxd     unfrozen MIDI effect
    blueprint.js                 src/blueprint.js with the template library inlined
    blueprint_templates.json     runtime fallback copy
  test/
    mock_lom.js                  fake LiveAPI over an in-memory Set (with undo, Live 11/12 modes)
    test_blueprint.js            28 tests
  layout_preview.png             approximate render of the presentation view (not a Live screenshot)
```

Commands:

```
python3 tools/validate_templates.py
node --test test/test_blueprint.js
python3 tools/build_amxd.py
```

## Design decisions

- **Planner / executor split.** `planBuild(style, options) -> {locators, tracks, clips}` is pure. `diffBuild(plan, state)` compares it with a snapshot of the Set and returns only what is missing. `executeBuild` / `executeClear` do the LOM calls. `Controller` holds the UI state (genre/style reset, two-press CLEAR) and talks to the patcher through injected I/O, so it is tested in Node too.
- **Templates are inlined** into `dist/blueprint.js` by `build_amxd.py` (the more robust option: no runtime file lookup). If the inlined copy were missing, `blueprint.js` falls back to reading `blueprint_templates.json` from the Max search path.
- **Template schema additions** (beyond the spec example): top-level `sectionOrder`, `sectionColors` (per section type: Intro, Groove, Break, Build, Drop, Outro) and `sectionTrackColor`. No style uses extra sections; the validator enforces the 10 standard sections in order.
- **Colours** (Live colour index, approximate muted row of Live's 70-colour palette): Kick 43, Clap 44, Hats 45, Perc 42 (warm), Sub Bass 52, Bass 51 (purple), Stabs 49 (blue), Vox Chop 48 (teal), FX / Riser 55 (grey). Sections: Intro/Outro 50, Groove 46, Break 53, Build 44, Drop 42; Sections track 55. Indexes are from memory of the palette layout: check them in Live and adjust in the JSON if any look off.
- **Locators.** The LOM has no "create cue at time". Blueprint sets `song.current_song_time`, calls `song.set_or_delete_cue`, then names the new cue. Because that call *deletes* a cue that already sits at the position, Blueprint never calls it where any cue exists: if a user locator is already at that time, the Blueprint locator is skipped and counted as "skipped (occupied)". Never renames or deletes user locators. The playhead position is restored afterwards. BUILD/CLEAR refuse while the transport is playing.
- **Clips.** Live 12 (`major >= 12`): `Track.create_midi_clip(start, length)`. Live 11, or if the native call doesn't add a clip (detected by counting `arrangement_clips` before/after, tried once per build): create a session clip in the first free slot of the BP track, `Track.duplicate_clip_to_arrangement`, delete the session clip. Then name and colour the arrangement clip.
- **Safe rebuild.** Same track + same start + same name = skip. Any *other* overlapping clip on that track = skip and count as occupied (so Blueprint never overwrites something on a BP track).
- **Track name collisions.** A track with the target name is used if it is a MIDI track. If the name is held by a track Blueprint can't use (audio/group), it uses `<name> (2)`, `(3)` ... User tracks without the `BP |` / `Blueprint | Sections` names are never read for clips nor written.
- **CLEAR.** Deletes tracks named `BP | ...` and `Blueprint | Sections` (incl. ` (n)`), and the locators whose name and time match a clip on a Sections track. That identifies Blueprint's locators from the Set itself, with no hidden state. The track hosting the device is never deleted.
- **Undo.** Whole BUILD and whole CLEAR wrapped in `begin_undo_step` / `end_undo_step`.
- **Time.** Beats per bar = numerator x 4 / denominator from the Set's signature (Live time is in quarter notes). Everything starts at bar 1.
- **Saved state.** Genre, Style, BPM, Key, Scale, Set Song, Clip Mapping are `live.menu` / `live.numbox` / `live.toggle` parameters (stored, not automatable). BUILD/CLEAR are hidden `live.text` buttons. On load, values restored from the Set don't trigger the "genre change resets style" logic: the controller only starts reacting to changes 250 ms after `live.thisdevice` reports the device ready.
- **STYLE menu** is saved with 4 placeholder items ("Style 1".."Style 4") so any saved index survives reload; `blueprint.js` replaces the items with the genre's style names via `_parameter_range`.
- **MIDI passes through** (`midiin -> midiout`), so the device can sit on a track with MIDI on it.

## Verified (offline)

- [x] Template validator passes: 6 genres, 19 styles, 10 standard sections each, 9 tracks, clip counts = section counts, bpm 60-200, keys, scales, colours 0-69.
- [x] Planner tests: locator times in beats for 4/4 (and 3/4, 6/8); clip start/length per section; mapping on/off; every style plans cleanly.
- [x] Safe rebuild: second BUILD adds nothing and leaves the mock Set byte-identical.
- [x] CLEAR targets only `BP |` tracks and `Blueprint | Sections`, only Blueprint locators, keeps the device's track; user tracks/locators untouched.
- [x] Executor against the mock LOM: Live 12 path, Live 11 fallback path, "Live 12 without create_midi_clip" runtime detection (native call tried once), one undo step reverts BUILD and CLEAR, SET on/off, missing key/scale support degrades with a status message, refuses while playing, existing loop + user tracks + user locators unaltered.
- [x] Controller: restored values don't reset style on load; user genre change resets style and applies defaults; CLEAR needs two presses within 3 s; button release (0) ignored.
- [x] `src/blueprint.js` and `dist/blueprint.js` parse as strict ES5 (acorn, ecmaVersion 5) and run in a simulated Max global context (no `module`, stub `outlet`/`post`/`Task`).
- [x] `.amxd` container round-trips: `ampf`/`mmmm`, `meta`, `ptch` chunks, patcher JSON parses back identical.

## Needs checking in Live (not verified)

Live 12 first, then Live 11. Each item gives the assumption in the code.

- [ ] **Device opens** from `dist/` with no red errors in the Max window. Assumes the unfrozen container layout above is accepted, and that Max finds `blueprint.js` in the device's folder.
- [ ] **Locators**: 10 named locators at the right bars. Assumes setting `current_song_time` while stopped takes effect before `set_or_delete_cue` in the same call.
- [ ] **Clips (Live 12)**: `create_midi_clip(start, length)` exists on your 12.x version. If not, the fallback runs automatically (one red "invalid function" line may appear once per build).
- [ ] **Clips (Live 11)**: `duplicate_clip_to_arrangement` takes the clip as two atoms `"id", <n>` from js. If Live rejects that, try passing `"id " + n` in `lomCreateClip`.
- [ ] **Undo**: `begin_undo_step` / `end_undo_step` exist on both versions; one Cmd-Z reverts a BUILD.
- [ ] **Key/scale**: `song.root_note` / `song.scale_name` settable; `"Minor"` / `"Major"` accepted names.
- [ ] **BUILD again**: nothing duplicated (relies on `arrangement_clips` start/name reading back exactly).
- [ ] **CLEAR**: two presses; `live.text` accepts the `text Sure?` message to relabel itself.
- [ ] **STYLE menu**: `_parameter_range` changes the items without resetting the value.
- [ ] **Saved state** after save + reopen of the Set (genre/style/toggles/BPM/key/scale).
- [ ] **Look**: fonts (Ableton Sans) and the colour attributes on `live.menu` / `live.numbox` / `live.toggle` (`activebgcolor`, `textcolor`, `tricolor`, `bordercolor`) as intended; no clipping at device height 169. `layout_preview.png` is an HTML approximation of the presentation rects, not a Live screenshot.
- [ ] **Colours**: track/clip colour indexes look muted and grouped as intended.

## Packaging: unfrozen vs frozen

`tools/build_amxd.py` produces an **unfrozen** MIDI effect. It needs `blueprint.js` next to it, so `dist/` ships as three files. For a single self-contained file to sell:

1. Put the three `dist/` files in one folder, drag `TokenWise_Blueprint.amxd` onto a MIDI track in Live.
2. Click the device's Edit button to open it in Max.
3. Click **Freeze Device** (snowflake icon in the patcher's bottom toolbar), then save (Cmd-S).
4. The saved `.amxd` now contains `blueprint.js` (with templates). Test it from a different folder to confirm it no longer needs the loose files.

Automating the frozen format offline was not attempted: its embedded-file directory isn't publicly documented and the spec says not to hand-edit binaries blindly.

## Open issues / limitations

- A user locator with exactly the same name *and* position as a Blueprint locator can't be told apart: BUILD treats it as already there, CLEAR removes it.
- If the user deletes or renames the `Blueprint | Sections` track, CLEAR can no longer identify Blueprint's locators and leaves them (BP tracks are still cleared).
- Time signature changes inside the Arrangement aren't considered; the Set's main signature is used.
- If all Session slots of a BP track hold clips, the Live 11 fallback can't place more clips on that track (counted as skipped).
- `src/TokenWise_Blueprint.maxpat` and the template JSON were generated by one-off scripts that aren't in the repo; edit the files directly (or in Max) from here on.
