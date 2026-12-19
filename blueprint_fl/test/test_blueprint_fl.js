// Run: node --test test/test_blueprint_fl.js
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const BP = require("../lib/blueprint_fl.js");
const { exportStyle } = require("../cli.js");

const ROOT = path.join(__dirname, "..");
const TPL = path.join(ROOT, "templates", "blueprint_templates.json");
const SOURCE = path.join(ROOT, "..", "blueprint", "templates", "blueprint_templates.json");
const templates = JSON.parse(fs.readFileSync(TPL, "utf8"));

// ---------------------------------------------------------------- independent SMF reader

function readSMF(buf) {
  let p = 0;
  const u8 = () => buf[p++];
  const u16 = () => { const v = (buf[p] << 8) | buf[p + 1]; p += 2; return v; };
  const u32 = () => { const v = buf.readUInt32BE(p); p += 4; return v; };
  const tag = () => { const s = buf.toString("latin1", p, p + 4); p += 4; return s; };
  const vlq = () => { let v = 0, b, n = 0; do { b = u8(); v = (v << 7) | (b & 0x7f); if (++n > 4) throw new Error("VLQ too long"); } while (b & 0x80); return v; };

  assert.equal(tag(), "MThd");
  assert.equal(u32(), 6);
  const format = u16(), ntrks = u16(), division = u16();
  const tracks = [];
  for (let t = 0; t < ntrks; t++) {
    assert.equal(tag(), "MTrk", "track " + t + " chunk id");
    const len = u32();
    const end = p + len;
    let tick = 0, running = null;
    const ev = [];
    while (p < end) {
      tick += vlq();
      let st = buf[p];
      if (st & 0x80) { p++; } else { assert.ok(running, "running status without status"); st = running; }
      if (st === 0xff) {
        const type = u8(); const l = vlq();
        const data = buf.subarray(p, p + l); p += l;
        ev.push({ tick, kind: "meta", type, data, text: data.toString("latin1") });
      } else if (st === 0xf0 || st === 0xf7) {
        const l = vlq(); p += l;
      } else {
        running = st;
        const hi = st & 0xf0;
        const d1 = u8(); const d2 = (hi === 0xc0 || hi === 0xd0) ? null : u8();
        ev.push({ tick, kind: hi === 0x90 && d2 > 0 ? "on" : (hi === 0x80 || hi === 0x90) ? "off" : "other", ch: st & 15, note: d1, vel: d2 });
      }
    }
    assert.equal(p, end, "track " + t + " length matches its events");
    tracks.push(ev);
  }
  assert.equal(p, buf.length, "no trailing bytes");
  return { format, ntrks, division, tracks };
}

function trackName(ev) { const m = ev.find((e) => e.kind === "meta" && e.type === 0x03); return m && m.text; }
function notes(ev) {
  const out = []; const open = {};
  ev.forEach((e) => {
    if (e.kind === "on") { assert.ok(open[e.note] === undefined, "note already on"); open[e.note] = e.tick; }
    if (e.kind === "off") { out.push({ start: open[e.note], end: e.tick }); delete open[e.note]; }
  });
  assert.deepEqual(open, {}, "all notes closed");
  return out;
}

function exportParsed(style, o) {
  const plan = BP.planArrangement(style, { clipMapping: o.mapping !== false });
  const bytes = BP.writeMidi(plan, { bpm: o.bpm || style.bpm, key: o.key || style.key, scale: o.scale || style.scale });
  return { plan, smf: readSMF(Buffer.from(bytes)) };
}

const allStyles = [];
templates.genres.forEach((g) => g.styles.forEach((s) => allStyles.push({ genre: g.name, style: s })));

// ---------------------------------------------------------------- templates

test("template copy is byte-identical to the Ableton build's file", () => {
  assert.ok(fs.existsSync(SOURCE), "source not found at " + SOURCE);
  assert.ok(fs.readFileSync(TPL).equals(fs.readFileSync(SOURCE)));
});

test("embedded copy for index.html equals the JSON text", () => {
  const js = fs.readFileSync(path.join(ROOT, "templates", "blueprint_templates.js"), "utf8");
  const m = /window\.BP_TEMPLATES_JSON = (".*");\n/.exec(js);
  assert.ok(m);
  assert.equal(JSON.parse(m[1]), fs.readFileSync(TPL, "utf8"));
});

test("6 genres, 19 styles, sections in sectionOrder, clips length = section count", () => {
  assert.deepEqual(BP.validateTemplates(templates), []);
  assert.equal(templates.genres.length, 6);
  assert.equal(allStyles.length, 19);
  allStyles.forEach(({ style }) => {
    assert.deepEqual(style.sections.map((s) => s.name), templates.sectionOrder);
    style.tracks.forEach((t) => assert.equal(t.clips.length, style.sections.length));
    assert.deepEqual(style.tracks.map((t) => t.name), BP.STANDARD_TRACKS);
  });
});

// ---------------------------------------------------------------- planner

test("planner: cumulative start bars from bar 1, total = sum of bars, clips per non-null entry", () => {
  allStyles.forEach(({ style }) => {
    const plan = BP.planArrangement(style);
    let bar = 1;
    plan.sections.forEach((s, i) => { assert.equal(s.startBar, bar); assert.equal(s.bars, style.sections[i].bars); bar += s.bars; });
    assert.equal(plan.sections[0].startBar, 1);
    assert.equal(plan.totalBars, style.sections.reduce((n, s) => n + s.bars, 0));
    style.tracks.forEach((t) => {
      const pt = plan.tracks.find((x) => x.name === "BP | " + t.name);
      const expected = [];
      t.clips.forEach((c, i) => { if (c !== null) expected.push({ label: c, startBar: plan.sections[i].startBar, bars: plan.sections[i].bars }); });
      assert.deepEqual(pt.clips, expected);
    });
  });
});

test("planner: Dom Dolla style positions", () => {
  const plan = BP.planArrangement(BP.getStyle(templates, "Tech House", "Dom Dolla style"));
  assert.deepEqual(plan.sections.map((s) => s.startBar), [1, 33, 49, 65, 73, 89, 105, 121, 129, 161]);
  assert.equal(plan.totalBars, 176);
});

// ---------------------------------------------------------------- MIDI

function checkMidi(genre, style, o) {
  const { plan, smf } = exportParsed(style, o);
  const ppq = BP.PPQ;
  const bpm = o.bpm || style.bpm;
  assert.equal(smf.format, 1);
  assert.equal(smf.division, ppq);
  assert.equal(smf.ntrks, 1 + plan.tracks.length);

  const c = smf.tracks[0];
  assert.equal(trackName(c), "Blueprint | Sections");
  const tempo = c.find((e) => e.kind === "meta" && e.type === 0x51);
  assert.equal(tempo.tick, 0);
  const us = (tempo.data[0] << 16) | (tempo.data[1] << 8) | tempo.data[2];
  assert.ok(Math.abs(60000000 / us - bpm) < 0.01, "tempo " + 60000000 / us + " vs " + bpm);
  const ts = c.find((e) => e.kind === "meta" && e.type === 0x58);
  assert.equal(ts.tick, 0);
  assert.equal(ts.data[0], 4); assert.equal(2 ** ts.data[1], 4);
  const ks = c.find((e) => e.kind === "meta" && e.type === 0x59);
  assert.equal(ks.data.length, 2);
  const markers = c.filter((e) => e.kind === "meta" && e.type === 0x06);
  assert.equal(markers.length, plan.sections.length);
  markers.forEach((m, i) => {
    assert.equal(m.text, plan.sections[i].name);
    assert.equal(m.tick, (plan.sections[i].startBar - 1) * 4 * ppq);
  });
  assert.equal(c.filter((e) => e.kind === "on").length, 0, "conductor has no notes");

  const names = smf.tracks.slice(1).map(trackName);
  const expectNames = ["BP | Sections"].concat(o.mapping === false ? [] : style.tracks.map((t) => "BP | " + t.name));
  assert.deepEqual(names, expectNames);

  smf.tracks.forEach((ev) => {
    const last = ev[ev.length - 1];
    assert.ok(last.kind === "meta" && last.type === 0x2f, "ends with End of Track");
    assert.equal(ev.filter((e) => e.kind === "meta" && e.type === 0x2f).length, 1);
  });

  plan.tracks.forEach((t, i) => {
    const ev = smf.tracks[i + 1];
    const ns = notes(ev);
    assert.equal(ns.length, t.clips.length, t.name + " note count");
    ns.forEach((n, j) => {
      const cl = t.clips[j];
      assert.equal(n.start, (cl.startBar - 1) * 4 * ppq, t.name + " start");
      assert.equal(n.end - n.start, cl.bars * 4 * ppq - BP.NOTE_GAP, t.name + " length");
      if (j > 0) assert.ok(n.start >= ns[j - 1].end, t.name + " no overlap");
    });
    const labels = ev.filter((e) => e.kind === "meta" && e.type === 0x01);
    assert.deepEqual(labels.map((l) => [l.tick, l.text]), t.clips.map((cl) => [(cl.startBar - 1) * 4 * ppq, cl.label]));
    ev.filter((e) => e.kind === "on").forEach((e) => { assert.equal(e.note, BP.PITCH); assert.equal(e.vel, 80); });
  });
  return plan;
}

test("MIDI: Tech House / John Summit style, mapping on", () => {
  checkMidi("Tech House", BP.getStyle(templates, "Tech House", "John Summit style"), {});
});

test("MIDI: mapping off has no BP | <Track> tracks", () => {
  const s = BP.getStyle(templates, "UKG", "Bassline");
  checkMidi("UKG", s, { mapping: false });
  const { smf } = exportParsed(s, { mapping: false });
  assert.equal(smf.ntrks, 2);
});

test("key signature: sharps/flats and minor flag", () => {
  assert.deepEqual(BP.keySignature("A", "Minor"), { sf: 0, mi: 1 });
  assert.deepEqual(BP.keySignature("F", "Minor"), { sf: -4, mi: 1 });
  assert.deepEqual(BP.keySignature("D#", "Major"), { sf: -3, mi: 0 });
  assert.deepEqual(BP.keySignature("F#", "Minor"), { sf: 3, mi: 1 });
  assert.deepEqual(BP.keySignature("C#", "Minor"), { sf: 4, mi: 1 });
  assert.deepEqual(BP.keySignature("G", "Major"), { sf: 1, mi: 0 });
  const { smf } = exportParsed(BP.getStyle(templates, "Tech House", "Dom Dolla style"), {});
  const ks = smf.tracks[0].find((e) => e.kind === "meta" && e.type === 0x59);
  assert.deepEqual([ks.data.readInt8(0), ks.data[1]], [-4, 1]);
});

test("all 19 styles export at default, 60 and 200 BPM", () => {
  let pass = 0;
  allStyles.forEach(({ genre, style }) => {
    [undefined, 60, 200].forEach((bpm) => {
      [true, false].forEach((mapping) => checkMidi(genre, style, { bpm, mapping }));
    });
    pass++;
  });
  assert.equal(pass, 19);
  console.log("# styles passing: " + pass + "/19");
});

test("rejects BPM outside 60-200", () => {
  const s = allStyles[0].style;
  assert.throws(() => BP.writeMidi(BP.planArrangement(s), { bpm: 59, key: "C", scale: "Minor" }));
  assert.throws(() => BP.writeMidi(BP.planArrangement(s), { bpm: 201, key: "C", scale: "Minor" }));
});

// ---------------------------------------------------------------- bar map, file names, CLI

test("bar map lists every section with the correct bar", () => {
  allStyles.forEach(({ genre, style }) => {
    const plan = BP.planArrangement(style);
    const txt = BP.barMap(plan, { genre, style: style.name, bpm: style.bpm, key: style.key, scale: style.scale });
    plan.sections.forEach((s) => assert.ok(txt.includes("Bar " + s.startBar + ": " + s.name + " (" + s.bars + " bars)"), s.name));
    assert.ok(txt.includes("BPM: " + style.bpm));
    assert.ok(txt.includes("Key: " + style.key + " " + style.scale));
    assert.ok(txt.includes("Total bars: " + plan.totalBars));
    assert.ok(txt.includes("BP | Kick: "));
  });
});

test("file names: .mid, ASCII, underscores", () => {
  assert.equal(BP.fileBaseName("Tech House", "Dom Dolla style"), "Blueprint_FL_Tech_House_Dom_Dolla_style");
  assert.equal(BP.fileBaseName("Minimal / Deep Tech", "Deep rolling"), "Blueprint_FL_Minimal_Deep_Tech_Deep_rolling");
  assert.equal(BP.fileBaseName("UKG", "2-step vocal"), "Blueprint_FL_UKG_2-step_vocal");
  allStyles.forEach(({ genre, style }) => assert.match(BP.fileBaseName(genre, style.name), /^[A-Za-z0-9_-]+$/));
});

test("CLI exportStyle writes .mid + _arrangement.txt", () => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), "bpfl-"));
  const r = exportStyle(templates, { genre: "Tech House", style: "John Summit style", out, mapping: true });
  assert.ok(r.mid.endsWith(".mid") && !r.mid.endsWith(".midi"));
  assert.ok(r.txt.endsWith("_arrangement.txt"));
  readSMF(fs.readFileSync(r.mid));
  assert.match(fs.readFileSync(r.txt, "utf8"), /Bar 17: Groove \(16 bars\)/);
  fs.rmSync(out, { recursive: true });
});
