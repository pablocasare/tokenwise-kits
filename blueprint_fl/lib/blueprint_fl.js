// TokenWise Blueprint for FL Studio - pure logic (browser + Node).
//
//   validateTemplates(t)              -> [errors]
//   getStyle(t, genreName, styleName) -> style
//   planArrangement(style, opts)      -> { sections, tracks, totalBars }
//   writeMidi(plan, opts)             -> Uint8Array (Standard MIDI File, format 1)
//   barMap(plan, info)                -> plain-text bar map
//   fileBaseName(genre, style)        -> "Blueprint_FL_Tech_House_Dom_Dolla_style"
//
// Structure only. Placeholder notes exist so FL Studio creates visible clips with the
// right start and length; they are not music.
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.BlueprintFL = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const KEYS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
  const SCALES = ["Minor", "Major"];
  const STANDARD_TRACKS = ["Kick", "Sub Bass", "Bass", "Clap", "Hats", "Perc", "Stabs", "Vox Chop", "FX / Riser"];
  const SECTION_TYPES = ["Intro", "Groove", "Break", "Build", "Drop", "Outro"];

  const PPQ = 96;              // FL Studio's default resolution
  const BEATS_PER_BAR = 4;     // 4/4
  const NOTE_GAP = 4;          // ticks left free before the next section so clips stay separate
  const PITCH = 60;            // one fixed placeholder pitch (C5 in FL's naming)
  const VELOCITY = 80;
  const CONDUCTOR_NAME = "Blueprint | Sections";
  const LANE_NAME = "BP | Sections";
  // Channels for track 1..n. Distinct per track (FL keys "one channel per track" on tracks,
  // this just avoids any importer merging by channel). Channel index 9 (GM drums) skipped.
  const CHANNELS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15];

  // Major-key accidentals by tonic pitch class (negative = flats). Minor uses its relative major.
  const MAJOR_SF = [0, -5, 2, -3, 4, -1, 6, 1, -4, 3, -2, 5];

  function sectionType(name) {
    const first = String(name).split(" ")[0].toLowerCase();
    return SECTION_TYPES.find((t) => t.toLowerCase() === first) || null;
  }

  // ------------------------------------------------------------------ templates

  function validateTemplates(t) {
    const errs = [];
    if (!t || t.version !== 1) errs.push("version must be 1");
    const order = (t && t.sectionOrder) || [];
    if (order.length !== 10) errs.push("sectionOrder must list 10 sections");
    const genres = (t && t.genres) || [];
    if (!genres.length) errs.push("no genres");
    genres.forEach((g) => (g.styles || []).forEach((s) => {
      const w = g.name + " / " + s.name;
      if (!(s.bpm >= 60 && s.bpm <= 200)) errs.push(w + ": bpm out of range");
      if (KEYS.indexOf(s.key) < 0) errs.push(w + ": bad key " + s.key);
      if (SCALES.indexOf(s.scale) < 0) errs.push(w + ": bad scale " + s.scale);
      const names = (s.sections || []).map((x) => x.name);
      if (names.join("|") !== order.join("|")) errs.push(w + ": sections not in sectionOrder");
      (s.sections || []).forEach((x) => { if (!(Number.isInteger(x.bars) && x.bars > 0)) errs.push(w + ": bad bars in " + x.name); });
      (s.tracks || []).forEach((tr) => {
        if (!Array.isArray(tr.clips) || tr.clips.length !== s.sections.length) errs.push(w + ": " + tr.name + " clips length mismatch");
      });
    }));
    return errs;
  }

  function genreNames(t) { return t.genres.map((g) => g.name); }
  function styleNames(t, genreName) {
    const g = t.genres.find((x) => x.name === genreName);
    return g ? g.styles.map((s) => s.name) : [];
  }
  function getStyle(t, genreName, styleName) {
    const g = t.genres.find((x) => x.name === genreName);
    if (!g) throw new Error("Unknown genre: " + genreName);
    const s = styleName ? g.styles.find((x) => x.name === styleName) : g.styles[0];
    if (!s) throw new Error("Unknown style for " + genreName + ": " + styleName);
    return s;
  }

  // ------------------------------------------------------------------ planning

  // Bars are 1-based (Intro starts at bar 1).
  function planArrangement(style, opts) {
    opts = opts || {};
    const mapping = opts.clipMapping !== false;
    let bar = 1;
    const sections = style.sections.map((s) => {
      const out = { name: s.name, type: sectionType(s.name), startBar: bar, bars: s.bars };
      bar += s.bars;
      return out;
    });
    const tracks = [{
      name: LANE_NAME, role: "sections",
      clips: sections.map((s) => ({ label: s.name, type: s.type, startBar: s.startBar, bars: s.bars }))
    }];
    if (mapping) {
      style.tracks.forEach((t) => {
        const clips = [];
        t.clips.forEach((label, i) => {
          if (label === null || label === undefined || label === "") return;
          clips.push({ label: label, startBar: sections[i].startBar, bars: sections[i].bars });
        });
        tracks.push({ name: "BP | " + t.name, templateName: t.name, role: "map", clips: clips });
      });
    }
    return { sections: sections, tracks: tracks, totalBars: bar - 1 };
  }

  // ------------------------------------------------------------------ MIDI writer

  function vlq(n) {
    if (n < 0 || !Number.isInteger(n)) throw new Error("bad delta " + n);
    const bytes = [n & 0x7f];
    n >>>= 7;
    while (n > 0) { bytes.unshift((n & 0x7f) | 0x80); n >>>= 7; }
    return bytes;
  }

  function ascii(str) {
    const out = [];
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      out.push(c >= 0x20 && c < 0x7f ? c : 0x3f); // '?' for anything non-ASCII
    }
    return out;
  }

  function meta(type, data) { return [0xff, type].concat(vlq(data.length), data); }

  function u32(n) { return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]; }

  // events: [{tick, order, bytes}] -> MTrk chunk bytes (adds End of Track)
  function trackChunk(events) {
    events = events.slice().sort((a, b) => a.tick - b.tick || a.order - b.order);
    let last = 0;
    let data = [];
    events.forEach((e) => {
      data = data.concat(vlq(e.tick - last), e.bytes);
      last = e.tick;
    });
    data = data.concat([0x00], meta(0x2f, []));
    return [0x4d, 0x54, 0x72, 0x6b].concat(u32(data.length), data);
  }

  function keySignature(key, scale) {
    const pc = KEYS.indexOf(key);
    if (pc < 0) throw new Error("Unknown key " + key);
    const minor = scale === "Minor";
    const sf = MAJOR_SF[minor ? (pc + 3) % 12 : pc];
    return { sf: sf, mi: minor ? 1 : 0 };
  }

  function barTick(bar, ppq) { return (bar - 1) * BEATS_PER_BAR * ppq; }

  // opts: { bpm, key, scale, ppq }
  function writeMidi(plan, opts) {
    const ppq = opts.ppq || PPQ;
    const bpm = Number(opts.bpm);
    if (!(bpm >= 60 && bpm <= 200)) throw new Error("BPM must be 60-200");
    const usPerQuarter = Math.round(60000000 / bpm);
    const ks = keySignature(opts.key, opts.scale);

    // Track 0: conductor. No notes (documented choice).
    const conductor = [
      { tick: 0, order: 0, bytes: meta(0x03, ascii(CONDUCTOR_NAME)) },
      { tick: 0, order: 1, bytes: meta(0x51, [(usPerQuarter >> 16) & 255, (usPerQuarter >> 8) & 255, usPerQuarter & 255]) },
      { tick: 0, order: 2, bytes: meta(0x58, [4, 2, 24, 8]) },
      { tick: 0, order: 3, bytes: meta(0x59, [ks.sf & 255, ks.mi]) }
    ];
    plan.sections.forEach((s) => {
      conductor.push({ tick: barTick(s.startBar, ppq), order: 4, bytes: meta(0x06, ascii(s.name)) });
    });
    const chunks = [trackChunk(conductor)];

    plan.tracks.forEach((t, i) => {
      const ch = CHANNELS[i % CHANNELS.length];
      const ev = [{ tick: 0, order: 0, bytes: meta(0x03, ascii(t.name)) }];
      t.clips.forEach((c) => {
        const start = barTick(c.startBar, ppq);
        const len = c.bars * BEATS_PER_BAR * ppq - NOTE_GAP;
        ev.push({ tick: start, order: 1, bytes: meta(0x01, ascii(c.label)) });
        ev.push({ tick: start, order: 2, bytes: [0x90 | ch, PITCH, VELOCITY] });
        ev.push({ tick: start + len, order: 0, bytes: [0x80 | ch, PITCH, 0] });
      });
      chunks.push(trackChunk(ev));
    });

    const header = [0x4d, 0x54, 0x68, 0x64].concat(u32(6), [0, 1], [(chunks.length >> 8) & 255, chunks.length & 255], [(ppq >> 8) & 255, ppq & 255]);
    let all = header;
    chunks.forEach((c) => { all = all.concat(c); });
    return Uint8Array.from(all);
  }

  // ------------------------------------------------------------------ bar map

  function barMap(plan, info) {
    const L = [];
    L.push("TokenWise Blueprint for FL Studio - bar map");
    L.push("Genre: " + info.genre);
    L.push("Style: " + info.style);
    L.push("BPM: " + info.bpm);
    L.push("Key: " + info.key + " " + info.scale);
    L.push("Time signature: 4/4");
    L.push("Total bars: " + plan.totalBars);
    L.push("Clip Mapping: " + (plan.tracks.length > 1 ? "on" : "off"));
    L.push("");
    L.push("SECTIONS (add these as Playlist time markers if they did not import)");
    plan.sections.forEach((s) => L.push("Bar " + s.startBar + ": " + s.name + " (" + s.bars + " bars)"));
    L.push("");
    L.push("CLIPS PER SECTION");
    plan.sections.forEach((s, i) => {
      L.push("Bar " + s.startBar + ": " + s.name + " (" + s.bars + " bars)");
      plan.tracks.forEach((t) => {
        if (t.role === "sections") return;
        const c = t.clips.find((x) => x.startBar === s.startBar);
        L.push("  " + t.name + ": " + (c ? c.label : "-"));
      });
    });
    L.push("");
    L.push("Placeholder notes in the .mid only mark clip positions and lengths. They are not music.");
    return L.join("\n") + "\n";
  }

  function fileBaseName(genre, style) {
    const clean = (s) => String(s).replace(/\s+/g, "_").replace(/[^A-Za-z0-9_-]/g, "").replace(/_+/g, "_").replace(/^_|_$/g, "");
    return "Blueprint_FL_" + clean(genre) + "_" + clean(style);
  }

  return {
    KEYS, SCALES, STANDARD_TRACKS, PPQ, PITCH, NOTE_GAP, CONDUCTOR_NAME, LANE_NAME,
    sectionType, validateTemplates, genreNames, styleNames, getStyle,
    planArrangement, keySignature, writeMidi, barMap, fileBaseName
  };
});
