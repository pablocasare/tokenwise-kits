#!/usr/bin/env node
// TokenWise Blueprint for FL Studio - command line export.
//
//   node cli.js --genre "Tech House" --style "John Summit style" --out ./out
//   options: --bpm 128  --key F#  --scale Minor|Major  --no-mapping  --list
//
// Writes <out>/Blueprint_FL_<Genre>_<Style>.mid and <out>/..._arrangement.txt
"use strict";
const fs = require("fs");
const path = require("path");
const BP = require("./lib/blueprint_fl.js");

function parseArgs(argv) {
  const a = { mapping: true };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    const next = () => { if (i + 1 >= argv.length) throw new Error(k + " needs a value"); return argv[++i]; };
    if (k === "--genre") a.genre = next();
    else if (k === "--style") a.style = next();
    else if (k === "--out") a.out = next();
    else if (k === "--bpm") a.bpm = Number(next());
    else if (k === "--key") a.key = next();
    else if (k === "--scale") a.scale = next();
    else if (k === "--no-mapping") a.mapping = false;
    else if (k === "--list") a.list = true;
    else if (k === "--help" || k === "-h") a.help = true;
    else throw new Error("Unknown option " + k);
  }
  return a;
}

function loadTemplates() {
  const p = path.join(__dirname, "templates", "blueprint_templates.json");
  const t = JSON.parse(fs.readFileSync(p, "utf8"));
  const errs = BP.validateTemplates(t);
  if (errs.length) throw new Error("Invalid templates:\n  " + errs.join("\n  "));
  return t;
}

// Returns { mid, txt } paths.
function exportStyle(t, o) {
  const style = BP.getStyle(t, o.genre, o.style);
  const bpm = o.bpm !== undefined ? o.bpm : style.bpm;
  const key = o.key || style.key;
  const scale = o.scale || style.scale;
  if (BP.KEYS.indexOf(key) < 0) throw new Error("Key must be one of " + BP.KEYS.join(" "));
  if (BP.SCALES.indexOf(scale) < 0) throw new Error("Scale must be Minor or Major");
  const plan = BP.planArrangement(style, { clipMapping: o.mapping !== false });
  const midi = BP.writeMidi(plan, { bpm, key, scale });
  const base = BP.fileBaseName(o.genre, style.name);
  fs.mkdirSync(o.out, { recursive: true });
  const mid = path.join(o.out, base + ".mid");
  const txt = path.join(o.out, base + "_arrangement.txt");
  fs.writeFileSync(mid, Buffer.from(midi));
  fs.writeFileSync(txt, BP.barMap(plan, { genre: o.genre, style: style.name, bpm, key, scale }));
  return { mid, txt, plan };
}

function main() {
  const a = parseArgs(process.argv.slice(2));
  const t = loadTemplates();
  if (a.help || (!a.list && !a.genre)) {
    console.log('Usage: node cli.js --genre "Tech House" [--style "John Summit style"] --out ./out [--bpm N] [--key C#] [--scale Minor|Major] [--no-mapping]\n       node cli.js --list');
    return 0;
  }
  if (a.list) {
    t.genres.forEach((g) => { console.log(g.name); g.styles.forEach((s) => console.log("  " + s.name + "  (" + s.bpm + " BPM, " + s.key + " " + s.scale + ")")); });
    return 0;
  }
  const r = exportStyle(t, { genre: a.genre, style: a.style, out: a.out || ".", bpm: a.bpm, key: a.key, scale: a.scale, mapping: a.mapping });
  console.log("Wrote " + r.mid + "\nWrote " + r.txt + "\n" + r.plan.totalBars + " bars, " + r.plan.tracks.length + " tracks + conductor");
  return 0;
}

if (require.main === module) {
  try { process.exitCode = main(); } catch (e) { console.error("Error: " + e.message); process.exitCode = 1; }
}
module.exports = { exportStyle, loadTemplates, parseArgs };
