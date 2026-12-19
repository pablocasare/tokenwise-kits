// Minimal fake of Max's LiveAPI over an in-memory Live Set, enough to run
// blueprint.js's LOM layer in Node. It mimics the behaviours Blueprint relies on:
//   - get() returns arrays, list properties return ["id", n, "id", m]
//   - set_or_delete_cue toggles a cue at current_song_time (deletes an existing one!)
//   - Live 12 has Track.create_midi_clip; Live 11 does not (only the session ->
//     duplicate_clip_to_arrangement route works there)
//   - begin_undo_step / end_undo_step group changes; set.undo() reverts one step
// It is NOT a full LOM emulation.
"use strict";

const EPS = 0.001;

function clone(o) { return JSON.parse(JSON.stringify(o)); }

class MockSet {
  constructor(opts = {}) {
    this.major = opts.major || 12;
    this.minor = opts.minor || 1;
    this.hasScale = opts.hasScale !== false;
    this.nativeClip = opts.nativeClip === undefined ? this.major >= 12 : opts.nativeClip;
    this.scenes = opts.scenes || 8;
    this.song = {
      tempo: 120, root_note: 0, scale_name: "Major",
      signature_numerator: opts.numerator || 4, signature_denominator: opts.denominator || 4,
      current_song_time: 0, is_playing: 0,
      cue_points: [], tracks: []
    };
    this.hostTrack = opts.hostTrack === undefined ? 0 : opts.hostTrack;
    this.errors = [];       // what Max would print in red
    this.undoStack = [];
    this._undoDepth = 0;
    this._undoSnap = null;
    this.calls = [];
    this._nextId = 1;
    this._ids = new Map();  // object -> id
    this._objs = new Map(); // id -> object
    (opts.tracks || [{ name: "1-MIDI", midi: true }]).forEach((t) => this.addTrack(t.name, t.midi !== false, t.clips));
    (opts.cues || []).forEach((c) => this.song.cue_points.push({ name: c.name, time: c.time }));
    this.sortCues();
  }

  idOf(obj) {
    if (!this._ids.has(obj)) { const id = this._nextId++; this._ids.set(obj, id); this._objs.set(id, obj); }
    return this._ids.get(obj);
  }

  addTrack(name, midi, clips, index) {
    const t = {
      name, color_index: 0, has_midi_input: midi ? 1 : 0,
      clip_slots: Array.from({ length: this.scenes }, () => ({ clip: null })),
      arrangement_clips: (clips || []).map((c) => ({ name: c.name, start_time: c.start, end_time: c.start + c.length, color_index: 0, is_midi_clip: midi ? 1 : 0 }))
    };
    if (index === undefined || index < 0 || index >= this.song.tracks.length) this.song.tracks.push(t);
    else this.song.tracks.splice(index, 0, t);
    return t;
  }

  sortCues() { this.song.cue_points.sort((a, b) => a.time - b.time); }
  sortClips(t) { t.arrangement_clips.sort((a, b) => a.start_time - b.start_time); }

  snapshot() { return clone(this.song); }
  undo() {
    const s = this.undoStack.pop();
    if (!s) return false;
    this.song = s;
    this._ids = new Map(); this._objs = new Map();
    return true;
  }

  resolve(path) {
    path = String(path).replace(/"/g, "").trim();
    let m;
    if ((m = /^id (\d+)$/.exec(path))) return { obj: this._objs.get(Number(m[1])), kind: "unknown", path };
    if (path === "live_app") return { obj: { app: true }, kind: "app", path };
    if (path === "this_device") {
      const p = "live_set tracks " + this.hostTrack + " devices 0";
      return { obj: { device: true }, kind: "device", path: p };
    }
    const parts = path.split(" ");
    if (parts[0] !== "live_set") return { obj: null, kind: "none", path };
    let obj = this.song, kind = "song";
    for (let i = 1; i < parts.length; i++) {
      const p = parts[i];
      if (p === "tracks") { obj = obj.tracks[Number(parts[++i])]; kind = "track"; }
      else if (p === "cue_points") { obj = obj.cue_points[Number(parts[++i])]; kind = "cue"; }
      else if (p === "arrangement_clips") { obj = obj.arrangement_clips[Number(parts[++i])]; kind = "clip"; }
      else if (p === "clip_slots") { obj = obj.clip_slots[Number(parts[++i])]; kind = "slot"; }
      else if (p === "clip") { obj = obj && obj.clip; kind = "clip"; }
      else { obj = null; }
      if (!obj) return { obj: null, kind: "none", path };
    }
    return { obj, kind, path };
  }

  makeLiveAPI() {
    const set = this;
    return class LiveAPI {
      constructor(path) {
        const r = set.resolve(path);
        this._r = r;
        this.path = "\"" + r.path + "\"";
        this.unquotedpath = r.path;
        this.id = r.obj ? String(set.idOf(r.obj)) : "0";
      }
      get(prop) {
        const o = this._r.obj;
        if (!o) { set.errors.push("get on invalid object " + this._r.path); return [0]; }
        if (this._r.kind === "song" && (prop === "root_note" || prop === "scale_name") && !set.hasScale) {
          set.errors.push("no property " + prop); return [0];
        }
        if (this._r.kind === "slot" && prop === "has_clip") return [o.clip ? 1 : 0];
        const v = o[prop];
        if (Array.isArray(v)) { const out = []; v.forEach((x) => out.push("id", set.idOf(x))); return out; }
        if (v === undefined) { set.errors.push("no property " + prop); return [0]; }
        return [v];
      }
      getcount(prop) {
        const o = this._r.obj;
        return o && Array.isArray(o[prop]) ? o[prop].length : 0;
      }
      set(prop, value) {
        const o = this._r.obj;
        if (!o) { set.errors.push("set on invalid object"); return; }
        if (this._r.kind === "song" && (prop === "root_note" || prop === "scale_name") && !set.hasScale) {
          set.errors.push("no property " + prop); return;
        }
        o[prop] = value;
        if (this._r.kind === "cue") set.sortCues();
      }
      call(fn, ...args) {
        set.calls.push(fn);
        const o = this._r.obj, k = this._r.kind, s = set.song;
        if (k === "app") {
          if (fn === "get_major_version") return set.major;
          if (fn === "get_minor_version") return set.minor;
        }
        if (k === "song") {
          if (fn === "begin_undo_step") { if (set._undoDepth++ === 0) set._undoSnap = set.snapshot(); return; }
          if (fn === "end_undo_step") { if (--set._undoDepth === 0) set.undoStack.push(set._undoSnap); return; }
          if (fn === "create_midi_track") {
            set.addTrack((s.tracks.length + 1) + "-MIDI", true, [], Number(args[0]));
            return;
          }
          if (fn === "delete_track") { s.tracks.splice(Number(args[0]), 1); return; }
          if (fn === "set_or_delete_cue") {
            const t = s.current_song_time;
            const i = s.cue_points.findIndex((c) => Math.abs(c.time - t) < EPS);
            if (i >= 0) s.cue_points.splice(i, 1);
            else { s.cue_points.push({ name: String(s.cue_points.length + 1), time: t }); set.sortCues(); }
            return;
          }
        }
        if (k === "track") {
          if (fn === "create_midi_clip") {
            if (!set.nativeClip) { set.errors.push("invalid function create_midi_clip"); return; }
            if (!o.has_midi_input) throw new Error("not a MIDI track");
            o.arrangement_clips.push({ name: "", start_time: Number(args[0]), end_time: Number(args[0]) + Number(args[1]), color_index: 0, is_midi_clip: 1 });
            set.sortClips(o);
            return;
          }
          if (fn === "duplicate_clip_to_arrangement") {
            if (args[0] !== "id") { set.errors.push("duplicate_clip_to_arrangement: bad id"); return; }
            const src = set._objs.get(Number(args[1]));
            if (!src) { set.errors.push("duplicate_clip_to_arrangement: no clip"); return; }
            const start = Number(args[2]);
            o.arrangement_clips.push({ name: src.name, start_time: start, end_time: start + src.length, color_index: src.color_index, is_midi_clip: 1 });
            set.sortClips(o);
            return;
          }
        }
        if (k === "slot") {
          if (fn === "create_clip") {
            if (o.clip) throw new Error("slot not empty");
            o.clip = { name: "", length: Number(args[0]), color_index: 0 };
            return;
          }
          if (fn === "delete_clip") { o.clip = null; return; }
        }
        set.errors.push("invalid function " + fn + " on " + k);
      }
    };
  }
}

module.exports = { MockSet };
