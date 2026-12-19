// Run: node --test test/        (Node 18+)
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");

const bp = require("../src/blueprint.js");
const { MockSet } = require("./mock_lom.js");

const templates = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "templates", "blueprint_templates.json"), "utf8"));
const domDolla = bp.getStyle(templates, 0, 0);

function opts(extra) {
  return Object.assign({
    clipMapping: true, setSong: false, bpm: 126, key: 5, scale: 0,
    sectionColors: templates.sectionColors, sectionTrackColor: templates.sectionTrackColor
  }, extra || {});
}

function trackByName(set, name) { return set.song.tracks.find((t) => t.name === name); }

// ---------------------------------------------------------------- planner

test("locator times in beats for 4/4", () => {
  const plan = bp.planBuild(domDolla, { beatsPerBar: 4 });
  // Dom Dolla: 32,16,16,8,16,16,16,8,32,16 bars
  assert.deepEqual(plan.locators.map((l) => l.name),
    ["Intro", "Groove", "Break 1", "Build 1", "Drop 1A", "Drop 1B", "Break 2", "Build 2", "Drop 2", "Outro"]);
  assert.deepEqual(plan.locators.map((l) => l.time), [0, 128, 192, 256, 288, 352, 416, 480, 512, 640]);
  assert.deepEqual(plan.locators.map((l) => l.bar), [1, 33, 49, 65, 73, 89, 105, 121, 129, 161]);
  assert.equal(plan.totalBeats, 176 * 4);
});

test("respects other time signatures (3/4, 6/8)", () => {
  assert.equal(bp.beatsPerBar(3, 4), 3);
  assert.equal(bp.beatsPerBar(6, 8), 3);
  const plan = bp.planBuild(domDolla, { beatsPerBar: 3 });
  assert.equal(plan.locators[1].time, 96);
  assert.equal(plan.clips[0].length, 96);
});

test("section clips: start/length per section, coloured by type", () => {
  const plan = bp.planBuild(domDolla, { beatsPerBar: 4, sectionColors: templates.sectionColors, sectionTrackColor: 55 });
  const sec = plan.clips.filter((c) => c.track === bp.BP_SECTION_TRACK);
  assert.equal(sec.length, 10);
  assert.deepEqual(sec[0], { track: bp.BP_SECTION_TRACK, name: "Intro", start: 0, length: 128, color: templates.sectionColors.Intro });
  assert.deepEqual(sec[4], { track: bp.BP_SECTION_TRACK, name: "Drop 1A", start: 288, length: 64, color: templates.sectionColors.Drop });
  assert.equal(sec[3].color, templates.sectionColors.Build);
});

test("clip mapping on: BP tracks and clips follow the template, nulls skipped", () => {
  const plan = bp.planBuild(domDolla, { beatsPerBar: 4 });
  assert.equal(plan.tracks.length, 1 + 9);
  assert.ok(plan.tracks.slice(1).every((t) => t.name.indexOf("BP | ") === 0));
  const kick = plan.clips.filter((c) => c.track === "BP | Kick");
  assert.equal(kick.length, 9); // intro is null in Dom Dolla style
  assert.deepEqual(kick[0], { track: "BP | Kick", name: "Kick", start: 128, length: 64, color: 43 });
  const expected = domDolla.tracks.reduce((n, t) => n + t.clips.filter((c) => c).length, 0);
  assert.equal(plan.clips.length, 10 + expected);
});

test("clip mapping off: only sections track", () => {
  const plan = bp.planBuild(domDolla, { beatsPerBar: 4, clipMapping: false });
  assert.equal(plan.tracks.length, 1);
  assert.equal(plan.clips.length, 10);
});

test("every template style plans without errors", () => {
  templates.genres.forEach((g, gi) => g.styles.forEach((s, si) => {
    const plan = bp.planBuild(bp.getStyle(templates, gi, si), { beatsPerBar: 4 });
    assert.equal(plan.locators.length, 10, g.name + "/" + s.name);
    plan.clips.forEach((c) => assert.ok(c.length > 0 && c.start >= 0));
  }));
});

test("diff: safe rebuild produces zero new items on second run", () => {
  const plan = bp.planBuild(domDolla, { beatsPerBar: 4 });
  const empty = { cuePoints: [], tracks: [] };
  const d1 = bp.diffBuild(plan, empty);
  assert.equal(d1.addLocators.length, 10);
  assert.equal(d1.createTracks.length, 10);
  assert.equal(d1.addClips.length, plan.clips.length);
  // State after applying d1
  const after = {
    cuePoints: d1.addLocators.map((l) => ({ name: l.name, time: l.time })),
    tracks: d1.createTracks.map((t, i) => ({
      index: i, name: t.name, isMidi: true,
      clips: d1.addClips.filter((c) => c.track === t.name).map((c) => ({ name: c.name, start: c.start, end: c.start + c.length }))
    }))
  };
  const d2 = bp.diffBuild(plan, after);
  assert.equal(d2.addLocators.length + d2.createTracks.length + d2.addClips.length, 0);
  assert.equal(d2.skipped.locators + d2.skipped.clips, 0);
});

test("diff: user locator at the same time is never touched (skipped as conflict)", () => {
  const plan = bp.planBuild(domDolla, { beatsPerBar: 4 });
  const d = bp.diffBuild(plan, { cuePoints: [{ name: "My Drop", time: 288 }], tracks: [] });
  assert.equal(d.addLocators.length, 9);
  assert.equal(d.skipped.locators, 1);
  assert.ok(!d.addLocators.some((l) => l.time === 288));
});

test("diff: name collision with a non-MIDI track uses '(2)'", () => {
  const plan = bp.planBuild(domDolla, { beatsPerBar: 4 });
  const d = bp.diffBuild(plan, { cuePoints: [], tracks: [{ index: 0, name: "BP | Kick", isMidi: false, clips: [] }] });
  assert.equal(d.trackMap["BP | Kick"], "BP | Kick (2)");
  assert.ok(d.createTracks.some((t) => t.name === "BP | Kick (2)"));
  assert.ok(d.addClips.every((c) => c.track !== "BP | Kick"));
});

test("diff: overlapping clip on a BP track is skipped, not overwritten", () => {
  const plan = bp.planBuild(domDolla, { beatsPerBar: 4 });
  const d = bp.diffBuild(plan, { cuePoints: [], tracks: [
    { index: 0, name: "BP | Kick", isMidi: true, clips: [{ name: "My kick edit", start: 130, end: 140 }] }] });
  assert.equal(d.skipped.clips, 1);
  assert.ok(!d.addClips.some((c) => c.track === "BP | Kick" && c.start === 128));
});

test("clear plan targets only BP | tracks and Blueprint | Sections, keeps host and user tracks", () => {
  const st = {
    hostTrackIndex: 0,
    cuePoints: [{ name: "Intro", time: 0 }, { name: "Groove", time: 128 }, { name: "My cue", time: 64 }, { name: "Drop 1A", time: 999 }],
    tracks: [
      { index: 0, name: "Device track", isMidi: true, clips: null },
      { index: 1, name: "Kick (mine)", isMidi: false, clips: null },
      { index: 2, name: "Blueprint | Sections", isMidi: true, clips: [{ name: "Intro", start: 0, end: 128 }, { name: "Groove", start: 128, end: 192 }, { name: "Drop 1A", start: 288, end: 352 }] },
      { index: 3, name: "BP | Kick", isMidi: true, clips: [] },
      { index: 4, name: "Blueprint stuff", isMidi: true, clips: null },
      { index: 5, name: "BP | Hats (2)", isMidi: true, clips: [] }
    ]
  };
  const pc = bp.planClear(st);
  assert.deepEqual(pc.trackIndexes, [5, 3, 2]);
  assert.deepEqual(pc.cues.map((c) => c.name), ["Intro", "Groove"]); // "Drop 1A" at 999 is not ours
  assert.equal(pc.hostProtected, false);
  st.hostTrackIndex = 3;
  assert.deepEqual(bp.planClear(st).trackIndexes, [5, 2]);
  assert.equal(bp.planClear(st).hostProtected, true);
});

test("status line format", () => {
  assert.equal(bp.formatBuildStatus({ locators: 10, clips: 64, tracks: 10, skipped: 0 }), "Built 10 locators \u00b7 64 clips");
  assert.equal(bp.formatBuildStatus({ locators: 0, clips: 0, tracks: 0, skipped: 0 }), "Nothing to add");
});

// ---------------------------------------------------------------- LOM execution (mock)

function run(set, style, o) { return bp.executeBuild(new bp.Lom(set.makeLiveAPI()), style || domDolla, opts(o)); }

test("Live 12: BUILD with clip mapping creates locators, sections, BP tracks and clips", () => {
  const set = new MockSet({ major: 12 });
  const res = run(set);
  assert.ok(res.ok, res.status);
  const plan = bp.planBuild(domDolla, { beatsPerBar: 4 });
  assert.equal(res.counts.locators, 10);
  assert.equal(res.counts.clips, plan.clips.length);
  assert.equal(res.status, "Built 10 locators \u00b7 " + plan.clips.length + " clips");
  assert.deepEqual(set.song.cue_points.map((c) => [c.name, c.time]),
    plan.locators.map((l) => [l.name, l.time]));
  const sec = trackByName(set, "Blueprint | Sections");
  assert.equal(sec.arrangement_clips.length, 10);
  assert.equal(sec.arrangement_clips[4].name, "Drop 1A");
  assert.equal(sec.arrangement_clips[4].color_index, templates.sectionColors.Drop);
  const kick = trackByName(set, "BP | Kick");
  assert.equal(kick.color_index, 43);
  assert.equal(kick.arrangement_clips[1].name, "Kick | HPF");
  assert.equal(kick.arrangement_clips[1].start_time, 192);
  assert.equal(kick.arrangement_clips[1].end_time, 256);
  assert.equal(set.song.tracks.length, 11);
  assert.equal(set.song.tracks[0].name, "1-MIDI"); // user's track untouched
  assert.equal(set.song.current_song_time, 0);     // playhead restored
  assert.deepEqual(set.errors, []);
});

test("Live 11: falls back to session clip -> duplicate_clip_to_arrangement", () => {
  const set = new MockSet({ major: 11 });
  const res = run(set);
  assert.ok(res.ok, res.status);
  const kick = trackByName(set, "BP | Kick");
  assert.equal(kick.arrangement_clips.length, 9);
  assert.equal(kick.arrangement_clips[0].name, "Kick");
  assert.equal(kick.arrangement_clips[0].end_time - kick.arrangement_clips[0].start_time, 64);
  assert.ok(kick.clip_slots.every((s) => s.clip === null), "temporary session clips removed");
  assert.ok(!set.calls.includes("create_midi_clip"), "does not try the Live 12 call on Live 11");
  assert.deepEqual(set.errors, []);
});

test("Live 12 lacking create_midi_clip: detected at runtime, falls back once", () => {
  const set = new MockSet({ major: 12, nativeClip: false });
  const res = run(set);
  assert.ok(res.ok, res.status);
  assert.equal(trackByName(set, "BP | Kick").arrangement_clips.length, 9);
  assert.equal(trackByName(set, "BP | Kick").arrangement_clips[0].name, "Kick");
  assert.equal(set.calls.filter((c) => c === "create_midi_clip").length, 1, "tries the native call only once");
  assert.equal(set.errors.length, 1);
});

test("BUILD with clip mapping off: locators + section clips only", () => {
  const set = new MockSet();
  const res = run(set, domDolla, { clipMapping: false });
  assert.equal(res.status, "Built 10 locators \u00b7 10 clips");
  assert.equal(set.song.tracks.length, 2);
  assert.ok(!set.song.tracks.some((t) => t.name.indexOf("BP | ") === 0));
});

test("BUILD again: nothing duplicated", () => {
  const set = new MockSet();
  run(set);
  const before = JSON.stringify(set.song);
  const res = run(set);
  assert.equal(res.status, "Nothing to add");
  assert.equal(JSON.stringify(set.song), before);
});

test("mapping off then on extends the arrangement without duplicating", () => {
  const set = new MockSet();
  run(set, domDolla, { clipMapping: false });
  const res = run(set, domDolla, { clipMapping: true });
  assert.equal(res.counts.locators, 0);
  assert.equal(trackByName(set, "Blueprint | Sections").arrangement_clips.length, 10);
  assert.equal(trackByName(set, "BP | Kick").arrangement_clips.length, 9);
});

test("one undo step reverts the whole build", () => {
  const set = new MockSet();
  const before = JSON.stringify(set.song);
  run(set, domDolla, { setSong: true, bpm: 128, key: 7, scale: 0 });
  assert.equal(set.undoStack.length, 1);
  set.undo();
  assert.equal(JSON.stringify(set.song), before);
});

test("SET on writes tempo/key/scale; SET off leaves them", () => {
  const a = new MockSet();
  run(a, domDolla, { setSong: false });
  assert.equal(a.song.tempo, 120);
  assert.equal(a.song.root_note, 0);
  assert.equal(a.song.scale_name, "Major");
  const b = new MockSet();
  const res = run(b, domDolla, { setSong: true, bpm: 126, key: 5, scale: 0 });
  assert.equal(b.song.tempo, 126);
  assert.equal(b.song.root_note, 5);
  assert.equal(b.song.scale_name, "Minor");
  assert.match(res.status, /tempo\/key set/);
});

test("SET on with no scale support fails gracefully", () => {
  const set = new MockSet({ hasScale: false });
  const res = run(set, domDolla, { setSong: true, bpm: 124 });
  assert.ok(res.ok);
  assert.equal(set.song.tempo, 124);
  assert.match(res.status, /key\/scale unavailable/);
});

test("refuses to build while playing", () => {
  const set = new MockSet();
  set.song.is_playing = 1;
  const res = run(set);
  assert.equal(res.ok, false);
  assert.equal(set.song.cue_points.length, 0);
});

test("existing loop, user tracks and user locators are left alone", () => {
  const set = new MockSet({
    tracks: [
      { name: "Drums loop", midi: false, clips: [{ name: "loop", start: 0, length: 64 }] },
      { name: "Kick", midi: true, clips: [{ name: "my kick", start: 0, length: 64 }] },
      { name: "BP | Bass", midi: false } // user's audio track squatting a BP name
    ],
    cues: [{ name: "Idea", time: 32 }, { name: "Drop!", time: 288 }],
    hostTrack: 1
  });
  const userBefore = JSON.stringify(set.song.tracks.slice(0, 3));
  const res = run(set);
  assert.ok(res.ok);
  assert.equal(JSON.stringify(set.song.tracks.slice(0, 3)), userBefore);
  assert.ok(set.song.cue_points.some((c) => c.name === "Idea" && c.time === 32));
  assert.ok(set.song.cue_points.some((c) => c.name === "Drop!" && c.time === 288));
  assert.ok(!set.song.cue_points.some((c) => c.name === "Drop 1A"));
  assert.ok(trackByName(set, "BP | Bass (2)"));
  assert.equal(res.counts.locators, 9);
  assert.match(res.status, /1 skipped/);
});

test("CLEAR removes only Blueprint tracks and locators, in one undo step", () => {
  const set = new MockSet({
    tracks: [{ name: "Device", midi: true }, { name: "My synth", midi: true }],
    cues: [{ name: "Idea", time: 32 }]
  });
  run(set);
  assert.equal(set.song.cue_points.length, 11);
  const lom = new bp.Lom(set.makeLiveAPI());
  const res = bp.executeClear(lom);
  assert.ok(res.ok);
  assert.equal(res.status, "Cleared 10 locators \u00b7 10 tracks");
  assert.deepEqual(set.song.tracks.map((t) => t.name), ["Device", "My synth"]);
  assert.deepEqual(set.song.cue_points, [{ name: "Idea", time: 32 }]);
  assert.equal(set.undoStack.length, 2);
  set.undo();
  assert.equal(set.song.tracks.length, 12);
  assert.equal(bp.executeClear(lom).status, "Cleared 10 locators \u00b7 10 tracks");
  assert.equal(bp.executeClear(lom).status, "Nothing to clear");
});

test("CLEAR keeps the track hosting the device", () => {
  const set = new MockSet({ tracks: [{ name: "x", midi: true }] });
  run(set);
  set.hostTrack = set.song.tracks.findIndex((t) => t.name === "BP | Kick");
  const res = bp.executeClear(new bp.Lom(set.makeLiveAPI()));
  assert.match(res.status, /kept device track/);
  assert.deepEqual(set.song.tracks.map((t) => t.name), ["x", "BP | Kick"]);
});

// ---------------------------------------------------------------- Controller (UI logic)

function makeController(set) {
  const sent = [];
  const timers = [];
  const io = {
    out: (i, args) => sent.push([i].concat(args)),
    post: () => {},
    schedule: (ms, fn) => { const h = { ms, fn, cancelled: false }; timers.push(h); return h; },
    cancel: (h) => { h.cancelled = true; },
    LiveAPI: set.makeLiveAPI(),
    templates
  };
  return { c: new bp.Controller(io), sent, timers };
}

test("controller: restored values on load do not reset style; user genre change does", () => {
  const { c, sent } = makeController(new MockSet());
  c.onGenre(2); c.onStyle(1); c.onBpm(140); // restored from Set
  c.onReady();
  assert.equal(c.genre, 2);
  assert.equal(c.style, 1);
  assert.equal(c.bpm, 140);
  assert.deepEqual(sent.find((m) => m[0] === 0 && m[1] === "_parameter_range"),
    [0, "_parameter_range"].concat(bp.styleNames(templates, 2)));
  assert.deepEqual(sent.filter((m) => m[0] === 5).pop(), [5, "set", "Ready"]);
  c.onGenre(4); // user
  assert.equal(c.style, 0);
  const s = bp.getStyle(templates, 4, 0);
  assert.equal(c.bpm, s.bpm);
  assert.deepEqual(sent.filter((m) => m[0] === 4).pop(), [4, "set", s.bpm + " BPM \u00b7 " + s.key + " " + s.scale]);
});

test("controller: CLEAR needs two presses within 3 s", () => {
  const set = new MockSet();
  const { c, sent, timers } = makeController(set);
  c.onReady();
  c.onBuild();
  const tracks = set.song.tracks.length;
  c.onClear();
  assert.equal(set.song.tracks.length, tracks, "first press only arms");
  assert.deepEqual(sent.filter((m) => m[0] === 6).pop(), [6, "text", "Sure?"]);
  timers[0].fn(); // 3 s pass
  assert.deepEqual(sent.filter((m) => m[0] === 6).pop(), [6, "text", "CLEAR"]);
  c.onClear();
  assert.equal(set.song.tracks.length, tracks, "arming again after timeout");
  c.onClear(); // second press in time
  assert.equal(set.song.tracks.length, 1);
  assert.ok(timers[1].cancelled);
  assert.deepEqual(sent.filter((m) => m[0] === 6).pop(), [6, "text", "CLEAR"]);
});

test("controller: button release messages are ignored", () => {
  assert.equal(bp.bpPressed(undefined), true);
  assert.equal(bp.bpPressed("bang"), true);
  assert.equal(bp.bpPressed(1), true);
  assert.equal(bp.bpPressed(0), false);
});
