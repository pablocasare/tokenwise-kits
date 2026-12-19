// TokenWise Blueprint - arrangement builder for Ableton Live 11/12 (Max for Live).
//
// One file, three layers:
//   1. Pure planning  : planBuild / diffBuild / planClear (no Live API, unit-tested in Node)
//   2. LOM execution  : readState / executeBuild / executeClear (talk to Live through a
//                       LiveAPI constructor, real in Max, test/mock_lom.js in Node)
//   3. Max glue       : Controller + the global message handlers the patcher calls
//
// Written in ES5 on purpose: Max 8's `js` object (bundled with Live 11) is an old
// SpiderMonkey without let/const, arrow functions or template strings.
//
// Blueprint writes STRUCTURE ONLY: locators, tracks, empty named clips. No audio, no notes.

/* global inlets, outlets, autowatch, outlet, post, LiveAPI, Task, File, module */

// The build tool (tools/build_amxd.py) replaces the next line with the inlined template
// library so the device does not depend on finding a JSON file at runtime.
var BP_TEMPLATES = {"version":1,"sectionOrder":["Intro","Groove","Break 1","Build 1","Drop 1A","Drop 1B","Break 2","Build 2","Drop 2","Outro"],"sectionColors":{"Intro":50,"Groove":46,"Break":53,"Build":44,"Drop":42,"Outro":50},"sectionTrackColor":55,"genres":[{"name":"Tech House","styles":[{"name":"Dom Dolla style","bpm":126,"key":"F","scale":"Minor","sections":[{"name":"Intro","bars":32},{"name":"Groove","bars":16},{"name":"Break 1","bars":16},{"name":"Build 1","bars":8},{"name":"Drop 1A","bars":16},{"name":"Drop 1B","bars":16},{"name":"Break 2","bars":16},{"name":"Build 2","bars":8},{"name":"Drop 2","bars":32},{"name":"Outro","bars":16}],"tracks":[{"name":"Kick","color":43,"clips":[null,"Kick","Kick | HPF","Kick | Build","Kick","Kick","Kick | HPF","Kick | Build","Kick","Kick | Outro"]},{"name":"Sub Bass","color":52,"clips":[null,"Sub Bass",null,null,"Sub Bass","Sub Bass",null,null,"Sub Bass",null]},{"name":"Bass","color":51,"clips":[null,"Bass","Bass | Filtered","Bass | Build","Bass","Bass | Var",null,"Bass | Build","Bass","Bass | Outro"]},{"name":"Clap","color":44,"clips":["Clap","Clap",null,"Clap | Roll","Clap","Clap",null,"Clap | Roll","Clap","Clap"]},{"name":"Hats","color":45,"clips":["Hats","Hats","Hats | Open","Hats | Build","Hats","Hats | Open","Hats | Sparse","Hats | Build","Hats","Hats"]},{"name":"Perc","color":42,"clips":[null,"Perc","Perc | Fill","Perc | Fill","Perc","Perc","Perc | Fill","Perc | Fill","Perc","Perc"]},{"name":"Stabs","color":49,"clips":[null,null,"Stabs","Stabs | Build","Stabs","Stabs","Stabs","Stabs | Build","Stabs",null]},{"name":"Vox Chop","color":48,"clips":[null,null,"Vox Chop","Vox Chop | Build","Vox Chop","Vox Chop","Vox Chop","Vox Chop | Build","Vox Chop",null]},{"name":"FX / Riser","color":55,"clips":["FX | Atmos","FX | Sweep","FX | Atmos","Riser","FX | Impact",null,"FX | Atmos","Riser","FX | Impact","FX | Sweep"]}]},{"name":"John Summit style","bpm":128,"key":"G","scale":"Minor","sections":[{"name":"Intro","bars":16},{"name":"Groove","bars":16},{"name":"Break 1","bars":16},{"name":"Build 1","bars":8},{"name":"Drop 1A","bars":16},{"name":"Drop 1B","bars":16},{"name":"Break 2","bars":16},{"name":"Build 2","bars":8},{"name":"Drop 2","bars":32},{"name":"Outro","bars":16}],"tracks":[{"name":"Kick","color":43,"clips":["Kick","Kick","Kick | HPF","Kick | Build","Kick","Kick","Kick | HPF","Kick | Build","Kick","Kick | Outro"]},{"name":"Sub Bass","color":52,"clips":[null,"Sub Bass",null,null,"Sub Bass","Sub Bass",null,null,"Sub Bass",null]},{"name":"Bass","color":51,"clips":[null,"Bass","Bass | Filtered","Bass | Build","Bass","Bass | Bounce",null,"Bass | Build","Bass","Bass | Outro"]},{"name":"Clap","color":44,"clips":["Clap","Clap",null,"Clap | Roll","Clap","Clap",null,"Clap | Roll","Clap","Clap"]},{"name":"Hats","color":45,"clips":["Hats","Hats","Hats | Open","Hats | Build","Hats","Hats | Open","Hats | Sparse","Hats | Build","Hats","Hats"]},{"name":"Perc","color":42,"clips":[null,"Perc","Perc | Fill","Perc | Fill","Perc","Perc","Perc | Fill","Perc | Fill","Perc","Perc"]},{"name":"Stabs","color":49,"clips":[null,null,"Stabs","Stabs | Build","Stabs","Stabs","Stabs","Stabs | Build","Stabs",null]},{"name":"Vox Chop","color":48,"clips":[null,"Vox Chop | Tease","Vox Chop","Vox Chop | Build","Vox Chop","Vox Chop","Vox Chop","Vox Chop | Build","Vox Chop",null]},{"name":"FX / Riser","color":55,"clips":["FX | Atmos","FX | Sweep","FX | Atmos","Riser","FX | Impact",null,"FX | Atmos","Riser","FX | Impact","FX | Sweep"]}]},{"name":"Chris Stussy style","bpm":128,"key":"D","scale":"Minor","sections":[{"name":"Intro","bars":32},{"name":"Groove","bars":32},{"name":"Break 1","bars":16},{"name":"Build 1","bars":8},{"name":"Drop 1A","bars":32},{"name":"Drop 1B","bars":16},{"name":"Break 2","bars":16},{"name":"Build 2","bars":8},{"name":"Drop 2","bars":32},{"name":"Outro","bars":32}],"tracks":[{"name":"Kick","color":43,"clips":["Kick","Kick","Kick | HPF","Kick | Build","Kick","Kick","Kick | HPF","Kick | Build","Kick","Kick | Outro"]},{"name":"Sub Bass","color":52,"clips":[null,"Sub Bass",null,null,"Sub Bass","Sub Bass",null,null,"Sub Bass",null]},{"name":"Bass","color":51,"clips":[null,"Bass","Bass | Filtered","Bass | Build","Bass","Bass | Var",null,"Bass | Build","Bass","Bass | Outro"]},{"name":"Clap","color":44,"clips":["Clap","Clap",null,"Clap | Roll","Clap","Clap",null,"Clap | Roll","Clap","Clap"]},{"name":"Hats","color":45,"clips":["Hats","Hats","Hats | Open","Hats | Build","Hats","Hats | Open","Hats | Sparse","Hats | Build","Hats","Hats"]},{"name":"Perc","color":42,"clips":[null,"Perc","Perc | Fill","Perc | Fill","Perc","Perc","Perc | Fill","Perc | Fill","Perc","Perc"]},{"name":"Stabs","color":49,"clips":[null,"Stabs | Organ","Stabs","Stabs | Build","Stabs | Organ","Stabs | Organ","Stabs","Stabs | Build","Stabs | Organ",null]},{"name":"Vox Chop","color":48,"clips":[null,null,"Vox Chop",null,"Vox Chop","Vox Chop","Vox Chop",null,"Vox Chop",null]},{"name":"FX / Riser","color":55,"clips":["FX | Atmos","FX | Sweep","FX | Atmos","FX | Sweep","FX | Impact",null,"FX | Atmos","FX | Sweep","FX | Impact","FX | Sweep"]}]},{"name":"PAWSA style","bpm":128,"key":"A","scale":"Minor","sections":[{"name":"Intro","bars":32},{"name":"Groove","bars":16},{"name":"Break 1","bars":8},{"name":"Build 1","bars":8},{"name":"Drop 1A","bars":32},{"name":"Drop 1B","bars":16},{"name":"Break 2","bars":16},{"name":"Build 2","bars":8},{"name":"Drop 2","bars":32},{"name":"Outro","bars":16}],"tracks":[{"name":"Kick","color":43,"clips":["Kick","Kick","Kick | HPF","Kick | Build","Kick","Kick","Kick | HPF","Kick | Build","Kick","Kick | Outro"]},{"name":"Sub Bass","color":52,"clips":[null,"Sub Bass",null,null,"Sub Bass","Sub Bass",null,null,"Sub Bass",null]},{"name":"Bass","color":51,"clips":[null,"Bass | Groove","Bass | Filtered","Bass | Build","Bass | Groove","Bass | Var",null,"Bass | Build","Bass | Groove","Bass | Outro"]},{"name":"Clap","color":44,"clips":["Clap","Clap",null,"Clap | Roll","Clap","Clap",null,"Clap | Roll","Clap","Clap"]},{"name":"Hats","color":45,"clips":["Hats","Hats","Hats | Open","Hats | Build","Hats","Hats | Open","Hats | Sparse","Hats | Build","Hats","Hats"]},{"name":"Perc","color":42,"clips":[null,"Perc","Perc | Fill","Perc | Fill","Perc","Perc","Perc | Fill","Perc | Fill","Perc","Perc"]},{"name":"Stabs","color":49,"clips":[null,null,null,null,"Stabs","Stabs","Stabs","Stabs | Build","Stabs",null]},{"name":"Vox Chop","color":48,"clips":[null,null,"Vox Chop","Vox Chop | Build","Vox Chop","Vox Chop","Vox Chop","Vox Chop | Build","Vox Chop",null]},{"name":"FX / Riser","color":55,"clips":["FX | Atmos","FX | Sweep","FX | Atmos","Riser","FX | Impact",null,"FX | Atmos","Riser","FX | Impact","FX | Sweep"]}]}]},{"name":"Minimal / Deep Tech","styles":[{"name":"Deep rolling","bpm":124,"key":"A","scale":"Minor","sections":[{"name":"Intro","bars":32},{"name":"Groove","bars":32},{"name":"Break 1","bars":16},{"name":"Build 1","bars":8},{"name":"Drop 1A","bars":32},{"name":"Drop 1B","bars":32},{"name":"Break 2","bars":16},{"name":"Build 2","bars":8},{"name":"Drop 2","bars":32},{"name":"Outro","bars":32}],"tracks":[{"name":"Kick","color":43,"clips":["Kick","Kick","Kick | HPF","Kick | Build","Kick","Kick",null,"Kick | Build","Kick","Kick | Outro"]},{"name":"Sub Bass","color":52,"clips":[null,"Sub Bass",null,null,"Sub Bass","Sub Bass",null,null,"Sub Bass","Sub Bass"]},{"name":"Bass","color":51,"clips":[null,"Bass | Rolling","Bass | Filtered","Bass | Build","Bass | Rolling","Bass | Var",null,"Bass | Build","Bass | Rolling",null]},{"name":"Clap","color":44,"clips":[null,"Clap",null,null,"Clap","Clap",null,"Clap | Roll","Clap","Clap"]},{"name":"Hats","color":45,"clips":["Hats","Hats","Hats | Sparse","Hats | Build","Hats","Hats | Open","Hats | Sparse","Hats | Build","Hats","Hats"]},{"name":"Perc","color":42,"clips":["Perc | Shaker","Perc","Perc | Fill","Perc | Fill","Perc","Perc | Var","Perc | Shaker","Perc | Fill","Perc","Perc | Shaker"]},{"name":"Stabs","color":49,"clips":[null,null,"Stabs | Dub","Stabs | Build","Stabs","Stabs | Dub","Stabs | Dub",null,"Stabs",null]},{"name":"Vox Chop","color":48,"clips":[null,null,"Vox Chop",null,"Vox Chop","Vox Chop","Vox Chop",null,"Vox Chop",null]},{"name":"FX / Riser","color":55,"clips":["FX | Atmos",null,"FX | Atmos","Riser","FX | Impact",null,"FX | Atmos","Riser","FX | Impact","FX | Atmos"]}]},{"name":"Minimal groove","bpm":126,"key":"G","scale":"Minor","sections":[{"name":"Intro","bars":32},{"name":"Groove","bars":32},{"name":"Break 1","bars":16},{"name":"Build 1","bars":8},{"name":"Drop 1A","bars":32},{"name":"Drop 1B","bars":16},{"name":"Break 2","bars":16},{"name":"Build 2","bars":8},{"name":"Drop 2","bars":32},{"name":"Outro","bars":32}],"tracks":[{"name":"Kick","color":43,"clips":["Kick","Kick","Kick | HPF","Kick | Build","Kick","Kick",null,"Kick | Build","Kick","Kick | Outro"]},{"name":"Sub Bass","color":52,"clips":[null,"Sub Bass",null,null,"Sub Bass","Sub Bass",null,null,"Sub Bass","Sub Bass"]},{"name":"Bass","color":51,"clips":[null,"Bass | Rolling","Bass | Filtered","Bass | Build","Bass | Rolling","Bass | Var",null,"Bass | Build","Bass | Rolling",null]},{"name":"Clap","color":44,"clips":[null,"Clap",null,null,"Clap","Clap",null,"Clap | Roll","Clap","Clap"]},{"name":"Hats","color":45,"clips":["Hats","Hats","Hats | Sparse","Hats | Build","Hats","Hats | Open","Hats | Sparse","Hats | Build","Hats","Hats"]},{"name":"Perc","color":42,"clips":["Perc | Shaker","Perc","Perc | Fill","Perc | Fill","Perc | Groove","Perc | Var","Perc | Shaker","Perc | Fill","Perc | Groove","Perc | Shaker"]},{"name":"Stabs","color":49,"clips":[null,null,null,null,"Stabs","Stabs | Dub",null,null,"Stabs",null]},{"name":"Vox Chop","color":48,"clips":[null,null,"Vox Chop",null,"Vox Chop","Vox Chop","Vox Chop",null,"Vox Chop",null]},{"name":"FX / Riser","color":55,"clips":["FX | Atmos",null,"FX | Atmos","Riser","FX | Impact",null,"FX | Atmos","Riser","FX | Impact","FX | Atmos"]}]},{"name":"Hypnotic","bpm":125,"key":"E","scale":"Minor","sections":[{"name":"Intro","bars":32},{"name":"Groove","bars":32},{"name":"Break 1","bars":32},{"name":"Build 1","bars":16},{"name":"Drop 1A","bars":32},{"name":"Drop 1B","bars":32},{"name":"Break 2","bars":16},{"name":"Build 2","bars":16},{"name":"Drop 2","bars":32},{"name":"Outro","bars":32}],"tracks":[{"name":"Kick","color":43,"clips":["Kick","Kick","Kick | HPF","Kick | Build","Kick","Kick",null,"Kick | Build","Kick","Kick | Outro"]},{"name":"Sub Bass","color":52,"clips":[null,"Sub Bass",null,null,"Sub Bass","Sub Bass",null,null,"Sub Bass","Sub Bass"]},{"name":"Bass","color":51,"clips":[null,"Bass | Rolling","Bass | Filtered","Bass | Build","Bass | Rolling","Bass | Var",null,"Bass | Build","Bass | Rolling",null]},{"name":"Clap","color":44,"clips":[null,"Clap",null,null,"Clap","Clap",null,"Clap | Roll","Clap","Clap"]},{"name":"Hats","color":45,"clips":["Hats","Hats","Hats | Sparse","Hats | Build","Hats","Hats | Open","Hats | Sparse","Hats | Build","Hats","Hats"]},{"name":"Perc","color":42,"clips":["Perc | Shaker","Perc","Perc | Fill","Perc | Fill","Perc","Perc | Var","Perc | Shaker","Perc | Fill","Perc","Perc | Shaker"]},{"name":"Stabs","color":49,"clips":[null,"Stabs | Loop","Stabs | Dub","Stabs | Build","Stabs | Loop","Stabs | Loop","Stabs | Dub",null,"Stabs | Loop",null]},{"name":"Vox Chop","color":48,"clips":[null,null,"Vox Chop | Texture",null,"Vox Chop","Vox Chop","Vox Chop | Texture",null,"Vox Chop",null]},{"name":"FX / Riser","color":55,"clips":["FX | Atmos",null,"FX | Atmos","Riser","FX | Impact",null,"FX | Atmos","Riser","FX | Impact","FX | Atmos"]}]}]},{"name":"UKG","styles":[{"name":"2-step vocal","bpm":132,"key":"D#","scale":"Major","sections":[{"name":"Intro","bars":8},{"name":"Groove","bars":16},{"name":"Break 1","bars":16},{"name":"Build 1","bars":8},{"name":"Drop 1A","bars":16},{"name":"Drop 1B","bars":16},{"name":"Break 2","bars":16},{"name":"Build 2","bars":8},{"name":"Drop 2","bars":16},{"name":"Outro","bars":8}],"tracks":[{"name":"Kick","color":43,"clips":["Kick | 2-Step","Kick | 2-Step",null,"Kick | Build","Kick | 2-Step","Kick | 2-Step",null,"Kick | Build","Kick | 2-Step","Kick | Outro"]},{"name":"Sub Bass","color":52,"clips":[null,"Sub Bass",null,null,"Sub Bass","Sub Bass",null,null,"Sub Bass",null]},{"name":"Bass","color":51,"clips":[null,"Bass","Bass | Filtered","Bass | Build","Bassline","Bassline | Var",null,"Bass | Build","Bassline",null]},{"name":"Clap","color":44,"clips":["Clap","Clap",null,"Clap | Roll","Clap","Clap",null,"Clap | Roll","Clap","Clap"]},{"name":"Hats","color":45,"clips":["Hats | Shuffle","Hats | Shuffle","Hats | Sparse","Hats | Build","Hats | Shuffle","Hats | Open","Hats | Sparse","Hats | Build","Hats | Shuffle","Hats | Shuffle"]},{"name":"Perc","color":42,"clips":[null,"Perc | Rim","Perc | Fill","Perc | Fill","Perc | Rim","Perc",null,"Perc | Fill","Perc | Rim","Perc"]},{"name":"Stabs","color":49,"clips":[null,"Stabs | Organ","Stabs | Chords","Stabs | Build","Stabs | Organ","Stabs | Organ","Stabs | Chords","Stabs | Build","Stabs | Organ",null]},{"name":"Vox Chop","color":48,"clips":["Vox Chop | Tease","Vox Chop","Vox Chop | Hook","Vox Chop | Build","Vox Chop | Hook","Vox Chop","Vox Chop | Hook","Vox Chop | Build","Vox Chop | Hook",null]},{"name":"FX / Riser","color":55,"clips":["FX | Vinyl","FX | Sweep","FX | Atmos","Riser","FX | Impact",null,"FX | Atmos","Riser","FX | Impact","FX | Sweep"]}]},{"name":"Bassline","bpm":136,"key":"F","scale":"Minor","sections":[{"name":"Intro","bars":8},{"name":"Groove","bars":16},{"name":"Break 1","bars":8},{"name":"Build 1","bars":8},{"name":"Drop 1A","bars":16},{"name":"Drop 1B","bars":16},{"name":"Break 2","bars":8},{"name":"Build 2","bars":8},{"name":"Drop 2","bars":32},{"name":"Outro","bars":8}],"tracks":[{"name":"Kick","color":43,"clips":["Kick | 2-Step","Kick | 2-Step",null,"Kick | Build","Kick | 2-Step","Kick | 2-Step",null,"Kick | Build","Kick | 2-Step","Kick | Outro"]},{"name":"Sub Bass","color":52,"clips":[null,"Sub Bass",null,null,"Sub Bass","Sub Bass",null,null,"Sub Bass",null]},{"name":"Bass","color":51,"clips":[null,"Bass","Bass | Filtered","Bass | Build","Bassline | Wobble","Bassline | Wobble Var",null,"Bass | Build","Bassline | Wobble",null]},{"name":"Clap","color":44,"clips":["Clap","Clap",null,"Clap | Roll","Clap","Clap",null,"Clap | Roll","Clap","Clap"]},{"name":"Hats","color":45,"clips":["Hats | Shuffle","Hats | Shuffle","Hats | Sparse","Hats | Build","Hats | Shuffle","Hats | Open","Hats | Sparse","Hats | Build","Hats | Shuffle","Hats | Shuffle"]},{"name":"Perc","color":42,"clips":[null,"Perc | Rim","Perc | Fill","Perc | Fill","Perc | Rim","Perc",null,"Perc | Fill","Perc | Rim","Perc"]},{"name":"Stabs","color":49,"clips":[null,null,"Stabs | Chords","Stabs | Build","Stabs | Organ","Stabs | Organ","Stabs | Chords","Stabs | Build","Stabs | Organ",null]},{"name":"Vox Chop","color":48,"clips":["Vox Chop | Tease","Vox Chop","Vox Chop | Hook","Vox Chop | Build","Vox Chop | Hook","Vox Chop","Vox Chop | Hook","Vox Chop | Build","Vox Chop | Hook",null]},{"name":"FX / Riser","color":55,"clips":["FX | Vinyl","FX | Sweep","FX | Atmos","Riser","FX | Impact",null,"FX | Atmos","Riser","FX | Impact","FX | Sweep"]}]},{"name":"Speed garage","bpm":134,"key":"G","scale":"Minor","sections":[{"name":"Intro","bars":16},{"name":"Groove","bars":16},{"name":"Break 1","bars":8},{"name":"Build 1","bars":8},{"name":"Drop 1A","bars":16},{"name":"Drop 1B","bars":16},{"name":"Break 2","bars":8},{"name":"Build 2","bars":8},{"name":"Drop 2","bars":16},{"name":"Outro","bars":16}],"tracks":[{"name":"Kick","color":43,"clips":["Kick | 2-Step","Kick | 4x4",null,"Kick | Build","Kick | 4x4","Kick | 4x4",null,"Kick | Build","Kick | 4x4","Kick | Outro"]},{"name":"Sub Bass","color":52,"clips":[null,"Sub Bass",null,null,"Sub Bass","Sub Bass",null,null,"Sub Bass",null]},{"name":"Bass","color":51,"clips":[null,"Bass","Bass | Filtered","Bass | Build","Bass | Reese","Bass | Reese Var",null,"Bass | Build","Bass | Reese",null]},{"name":"Clap","color":44,"clips":["Clap","Clap",null,"Clap | Roll","Clap","Clap",null,"Clap | Roll","Clap","Clap"]},{"name":"Hats","color":45,"clips":["Hats | Shuffle","Hats | Shuffle","Hats | Sparse","Hats | Build","Hats | Shuffle","Hats | Open","Hats | Sparse","Hats | Build","Hats | Shuffle","Hats | Shuffle"]},{"name":"Perc","color":42,"clips":[null,"Perc | Rim","Perc | Fill","Perc | Fill","Perc | Rim","Perc",null,"Perc | Fill","Perc | Rim","Perc"]},{"name":"Stabs","color":49,"clips":[null,"Stabs | Organ","Stabs | Chords","Stabs | Build","Stabs | Organ","Stabs | Organ","Stabs | Chords","Stabs | Build","Stabs | Organ",null]},{"name":"Vox Chop","color":48,"clips":["Vox Chop | Tease","Vox Chop","Vox Chop | Hook","Vox Chop | Build","Vox Chop | Hook","Vox Chop","Vox Chop | Hook","Vox Chop | Build","Vox Chop | Hook",null]},{"name":"FX / Riser","color":55,"clips":["FX | Vinyl","FX | Sweep","FX | Atmos","Riser","FX | Impact",null,"FX | Atmos","Riser","FX | Impact","FX | Sweep"]}]}]},{"name":"Afro House","styles":[{"name":"Organic perc","bpm":122,"key":"A","scale":"Minor","sections":[{"name":"Intro","bars":32},{"name":"Groove","bars":32},{"name":"Break 1","bars":16},{"name":"Build 1","bars":8},{"name":"Drop 1A","bars":32},{"name":"Drop 1B","bars":32},{"name":"Break 2","bars":16},{"name":"Build 2","bars":8},{"name":"Drop 2","bars":32},{"name":"Outro","bars":32}],"tracks":[{"name":"Kick","color":43,"clips":[null,"Kick",null,"Kick | Build","Kick","Kick",null,"Kick | Build","Kick","Kick | Outro"]},{"name":"Sub Bass","color":52,"clips":[null,"Sub Bass",null,null,"Sub Bass","Sub Bass",null,null,"Sub Bass",null]},{"name":"Bass","color":51,"clips":[null,"Bass",null,"Bass | Build","Bass","Bass | Var",null,"Bass | Build","Bass",null]},{"name":"Clap","color":44,"clips":[null,"Clap",null,null,"Clap","Clap",null,"Clap | Roll","Clap","Clap"]},{"name":"Hats","color":45,"clips":["Hats | Shaker","Hats","Hats | Shaker","Hats | Build","Hats","Hats | Open","Hats | Shaker","Hats | Build","Hats","Hats | Shaker"]},{"name":"Perc","color":42,"clips":["Perc | Congas","Perc | Congas","Perc | Toms","Perc | Fill","Perc | Congas","Perc | Bongos","Perc | Toms","Perc | Fill","Perc | Congas","Perc | Congas"]},{"name":"Stabs","color":49,"clips":[null,null,"Stabs | Pad","Stabs | Build","Stabs | Marimba","Stabs | Marimba","Stabs | Pad","Stabs | Build","Stabs | Marimba",null]},{"name":"Vox Chop","color":48,"clips":[null,"Vox Chop | Chant","Vox Chop",null,"Vox Chop | Chant","Vox Chop","Vox Chop",null,"Vox Chop | Chant",null]},{"name":"FX / Riser","color":55,"clips":["FX | Atmos",null,"FX | Atmos","Riser","FX | Impact",null,"FX | Atmos","Riser","FX | Impact","FX | Atmos"]}]},{"name":"Melodic afro","bpm":121,"key":"D","scale":"Minor","sections":[{"name":"Intro","bars":32},{"name":"Groove","bars":16},{"name":"Break 1","bars":32},{"name":"Build 1","bars":8},{"name":"Drop 1A","bars":32},{"name":"Drop 1B","bars":16},{"name":"Break 2","bars":32},{"name":"Build 2","bars":8},{"name":"Drop 2","bars":32},{"name":"Outro","bars":32}],"tracks":[{"name":"Kick","color":43,"clips":[null,"Kick",null,"Kick | Build","Kick","Kick",null,"Kick | Build","Kick","Kick | Outro"]},{"name":"Sub Bass","color":52,"clips":[null,"Sub Bass",null,null,"Sub Bass","Sub Bass",null,null,"Sub Bass",null]},{"name":"Bass","color":51,"clips":[null,"Bass",null,"Bass | Build","Bass","Bass | Var",null,"Bass | Build","Bass",null]},{"name":"Clap","color":44,"clips":[null,"Clap",null,null,"Clap","Clap",null,"Clap | Roll","Clap","Clap"]},{"name":"Hats","color":45,"clips":["Hats | Shaker","Hats","Hats | Shaker","Hats | Build","Hats","Hats | Open","Hats | Shaker","Hats | Build","Hats","Hats | Shaker"]},{"name":"Perc","color":42,"clips":["Perc | Congas","Perc | Congas","Perc | Toms","Perc | Fill","Perc | Congas","Perc | Bongos","Perc | Toms","Perc | Fill","Perc | Congas","Perc | Congas"]},{"name":"Stabs","color":49,"clips":["Stabs | Pad","Stabs | Keys","Stabs | Pad","Stabs | Build","Stabs | Keys","Stabs | Lead","Stabs | Pad","Stabs | Build","Stabs | Lead",null]},{"name":"Vox Chop","color":48,"clips":[null,"Vox Chop | Chant","Vox Chop",null,"Vox Chop | Chant","Vox Chop","Vox Chop",null,"Vox Chop | Chant",null]},{"name":"FX / Riser","color":55,"clips":["FX | Atmos",null,"FX | Atmos","Riser","FX | Impact",null,"FX | Atmos","Riser","FX | Impact","FX | Atmos"]}]},{"name":"Tribal","bpm":123,"key":"E","scale":"Minor","sections":[{"name":"Intro","bars":32},{"name":"Groove","bars":32},{"name":"Break 1","bars":16},{"name":"Build 1","bars":8},{"name":"Drop 1A","bars":32},{"name":"Drop 1B","bars":16},{"name":"Break 2","bars":16},{"name":"Build 2","bars":8},{"name":"Drop 2","bars":32},{"name":"Outro","bars":32}],"tracks":[{"name":"Kick","color":43,"clips":[null,"Kick",null,"Kick | Build","Kick","Kick",null,"Kick | Build","Kick","Kick | Outro"]},{"name":"Sub Bass","color":52,"clips":[null,"Sub Bass",null,null,"Sub Bass","Sub Bass",null,null,"Sub Bass",null]},{"name":"Bass","color":51,"clips":[null,"Bass",null,"Bass | Build","Bass","Bass | Var",null,"Bass | Build","Bass",null]},{"name":"Clap","color":44,"clips":[null,"Clap",null,null,"Clap","Clap",null,"Clap | Roll","Clap","Clap"]},{"name":"Hats","color":45,"clips":["Hats | Shaker","Hats","Hats | Shaker","Hats | Build","Hats","Hats | Open","Hats | Shaker","Hats | Build","Hats","Hats | Shaker"]},{"name":"Perc","color":42,"clips":["Perc | Congas","Perc | Congas","Perc | Djembe","Perc | Fill","Perc | Congas","Perc | Bongos","Perc | Djembe","Perc | Fill","Perc | Congas","Perc | Congas"]},{"name":"Stabs","color":49,"clips":[null,null,null,"Stabs | Build","Stabs | Marimba","Stabs | Marimba",null,"Stabs | Build","Stabs | Marimba",null]},{"name":"Vox Chop","color":48,"clips":[null,"Vox Chop | Chant","Vox Chop",null,"Vox Chop | Chant","Vox Chop","Vox Chop",null,"Vox Chop | Chant",null]},{"name":"FX / Riser","color":55,"clips":["FX | Atmos",null,"FX | Atmos","Riser","FX | Impact",null,"FX | Atmos","Riser","FX | Impact","FX | Atmos"]}]}]},{"name":"Melodic Techno","styles":[{"name":"Driving","bpm":124,"key":"F#","scale":"Minor","sections":[{"name":"Intro","bars":32},{"name":"Groove","bars":16},{"name":"Break 1","bars":16},{"name":"Build 1","bars":16},{"name":"Drop 1A","bars":32},{"name":"Drop 1B","bars":16},{"name":"Break 2","bars":16},{"name":"Build 2","bars":16},{"name":"Drop 2","bars":32},{"name":"Outro","bars":32}],"tracks":[{"name":"Kick","color":43,"clips":["Kick","Kick",null,"Kick | Build","Kick","Kick",null,"Kick | Build","Kick","Kick | Outro"]},{"name":"Sub Bass","color":52,"clips":[null,"Sub Bass",null,null,"Sub Bass","Sub Bass",null,null,"Sub Bass","Sub Bass"]},{"name":"Bass","color":51,"clips":[null,"Bass | Pulse","Bass | Filtered","Bass | Build","Bass | Pulse","Bass | Pulse",null,"Bass | Build","Bass | Pulse",null]},{"name":"Clap","color":44,"clips":[null,"Clap",null,"Clap | Roll","Clap","Clap",null,"Clap | Roll","Clap",null]},{"name":"Hats","color":45,"clips":["Hats","Hats","Hats | Sparse","Hats | Build","Hats","Hats | Open",null,"Hats | Build","Hats","Hats"]},{"name":"Perc","color":42,"clips":[null,"Perc",null,"Perc | Fill","Perc","Perc",null,"Perc | Fill","Perc",null]},{"name":"Stabs","color":49,"clips":["Stabs | Pad","Stabs | Arp","Stabs | Pad","Stabs | Arp Build","Stabs | Lead","Stabs | Lead","Stabs | Pad","Stabs | Arp Build","Stabs | Lead","Stabs | Pad"]},{"name":"Vox Chop","color":48,"clips":[null,null,"Vox Chop | Texture",null,"Vox Chop",null,"Vox Chop | Texture",null,"Vox Chop",null]},{"name":"FX / Riser","color":55,"clips":["FX | Drone","FX | Atmos","FX | Drone","Riser","FX | Impact",null,"FX | Drone","Riser","FX | Impact","FX | Atmos"]}]},{"name":"Atmospheric","bpm":122,"key":"C#","scale":"Minor","sections":[{"name":"Intro","bars":32},{"name":"Groove","bars":32},{"name":"Break 1","bars":32},{"name":"Build 1","bars":16},{"name":"Drop 1A","bars":32},{"name":"Drop 1B","bars":16},{"name":"Break 2","bars":32},{"name":"Build 2","bars":16},{"name":"Drop 2","bars":32},{"name":"Outro","bars":32}],"tracks":[{"name":"Kick","color":43,"clips":["Kick","Kick",null,"Kick | Build","Kick","Kick",null,"Kick | Build","Kick","Kick | Outro"]},{"name":"Sub Bass","color":52,"clips":[null,"Sub Bass",null,null,"Sub Bass","Sub Bass",null,null,"Sub Bass","Sub Bass"]},{"name":"Bass","color":51,"clips":[null,"Bass | Pulse","Bass | Filtered","Bass | Build","Bass | Pulse","Bass | Pulse",null,"Bass | Build","Bass | Pulse",null]},{"name":"Clap","color":44,"clips":[null,null,null,"Clap | Roll","Clap","Clap",null,"Clap | Roll","Clap",null]},{"name":"Hats","color":45,"clips":["Hats","Hats","Hats | Sparse","Hats | Build","Hats","Hats | Open",null,"Hats | Build","Hats","Hats"]},{"name":"Perc","color":42,"clips":[null,null,null,"Perc | Fill","Perc","Perc",null,"Perc | Fill","Perc",null]},{"name":"Stabs","color":49,"clips":["Stabs | Pad","Stabs | Arp","Stabs | Pad","Stabs | Arp Build","Stabs | Lead","Stabs | Lead","Stabs | Pad","Stabs | Arp Build","Stabs | Lead","Stabs | Pad"]},{"name":"Vox Chop","color":48,"clips":["Vox Chop | Texture",null,"Vox Chop | Texture",null,"Vox Chop",null,"Vox Chop | Texture",null,"Vox Chop",null]},{"name":"FX / Riser","color":55,"clips":["FX | Drone","FX | Atmos","FX | Drone","Riser","FX | Impact",null,"FX | Drone","Riser","FX | Impact","FX | Atmos"]}]},{"name":"Peak time","bpm":126,"key":"A","scale":"Minor","sections":[{"name":"Intro","bars":16},{"name":"Groove","bars":16},{"name":"Break 1","bars":16},{"name":"Build 1","bars":16},{"name":"Drop 1A","bars":32},{"name":"Drop 1B","bars":32},{"name":"Break 2","bars":16},{"name":"Build 2","bars":16},{"name":"Drop 2","bars":32},{"name":"Outro","bars":16}],"tracks":[{"name":"Kick","color":43,"clips":["Kick","Kick",null,"Kick | Build","Kick","Kick",null,"Kick | Build","Kick","Kick | Outro"]},{"name":"Sub Bass","color":52,"clips":[null,"Sub Bass",null,null,"Sub Bass","Sub Bass",null,null,"Sub Bass","Sub Bass"]},{"name":"Bass","color":51,"clips":[null,"Bass | Pulse","Bass | Filtered","Bass | Build","Bass | Pulse","Bass | Pulse",null,"Bass | Build","Bass | Pulse",null]},{"name":"Clap","color":44,"clips":[null,"Clap",null,"Clap | Roll","Clap","Clap",null,"Clap | Roll","Clap",null]},{"name":"Hats","color":45,"clips":["Hats","Hats","Hats | Sparse","Hats | Build","Hats","Hats | Open",null,"Hats | Build","Hats","Hats"]},{"name":"Perc","color":42,"clips":[null,"Perc",null,"Perc | Fill","Perc","Perc",null,"Perc | Fill","Perc",null]},{"name":"Stabs","color":49,"clips":["Stabs | Pad","Stabs | Arp","Stabs | Pad","Stabs | Arp Build","Stabs | Lead","Stabs | Lead Var","Stabs | Pad","Stabs | Arp Build","Stabs | Lead","Stabs | Pad"]},{"name":"Vox Chop","color":48,"clips":[null,null,"Vox Chop | Texture",null,"Vox Chop",null,"Vox Chop | Texture",null,"Vox Chop",null]},{"name":"FX / Riser","color":55,"clips":["FX | Drone","FX | Atmos","FX | Drone","Riser","FX | Impact","FX | Impact","FX | Drone","Riser","FX | Impact","FX | Atmos"]}]}]},{"name":"Bass House","styles":[{"name":"Heavy drop","bpm":126,"key":"G","scale":"Minor","sections":[{"name":"Intro","bars":16},{"name":"Groove","bars":16},{"name":"Break 1","bars":16},{"name":"Build 1","bars":8},{"name":"Drop 1A","bars":16},{"name":"Drop 1B","bars":16},{"name":"Break 2","bars":16},{"name":"Build 2","bars":8},{"name":"Drop 2","bars":16},{"name":"Outro","bars":16}],"tracks":[{"name":"Kick","color":43,"clips":["Kick","Kick",null,"Kick | Build","Kick","Kick",null,"Kick | Build","Kick","Kick | Outro"]},{"name":"Sub Bass","color":52,"clips":[null,"Sub Bass",null,null,"Sub Bass","Sub Bass",null,null,"Sub Bass",null]},{"name":"Bass","color":51,"clips":[null,"Bass | Tease","Bass | Filtered","Bass | Build","Bass | Growl","Bass | Growl Var",null,"Bass | Build","Bass | Growl",null]},{"name":"Clap","color":44,"clips":["Clap","Clap",null,"Clap | Roll","Clap","Clap",null,"Clap | Roll","Clap","Clap"]},{"name":"Hats","color":45,"clips":["Hats","Hats","Hats | Sparse","Hats | Build","Hats","Hats | Open","Hats | Sparse","Hats | Build","Hats","Hats"]},{"name":"Perc","color":42,"clips":[null,"Perc","Perc | Fill","Perc | Fill","Perc","Perc","Perc | Fill","Perc | Fill","Perc",null]},{"name":"Stabs","color":49,"clips":[null,null,"Stabs","Stabs | Build","Stabs","Stabs","Stabs","Stabs | Build","Stabs",null]},{"name":"Vox Chop","color":48,"clips":[null,"Vox Chop","Vox Chop | Hook","Vox Chop | Build","Vox Chop","Vox Chop","Vox Chop | Hook","Vox Chop | Build","Vox Chop",null]},{"name":"FX / Riser","color":55,"clips":["FX | Sweep","FX | Sweep","FX | Atmos","Riser","FX | Impact","FX | Impact","FX | Atmos","Riser","FX | Impact","FX | Sweep"]}]},{"name":"Wonky bass","bpm":127,"key":"F","scale":"Minor","sections":[{"name":"Intro","bars":8},{"name":"Groove","bars":16},{"name":"Break 1","bars":8},{"name":"Build 1","bars":8},{"name":"Drop 1A","bars":16},{"name":"Drop 1B","bars":16},{"name":"Break 2","bars":8},{"name":"Build 2","bars":8},{"name":"Drop 2","bars":16},{"name":"Outro","bars":8}],"tracks":[{"name":"Kick","color":43,"clips":["Kick","Kick",null,"Kick | Build","Kick","Kick",null,"Kick | Build","Kick","Kick | Outro"]},{"name":"Sub Bass","color":52,"clips":[null,"Sub Bass",null,null,"Sub Bass","Sub Bass",null,null,"Sub Bass",null]},{"name":"Bass","color":51,"clips":[null,"Bass | Tease","Bass | Filtered","Bass | Build","Bass | Wonky","Bass | Wonky Var",null,"Bass | Build","Bass | Wonky",null]},{"name":"Clap","color":44,"clips":["Clap","Clap",null,"Clap | Roll","Clap","Clap",null,"Clap | Roll","Clap","Clap"]},{"name":"Hats","color":45,"clips":["Hats","Hats","Hats | Sparse","Hats | Build","Hats","Hats | Open","Hats | Sparse","Hats | Build","Hats","Hats"]},{"name":"Perc","color":42,"clips":[null,"Perc","Perc | Fill","Perc | Fill","Perc","Perc","Perc | Fill","Perc | Fill","Perc",null]},{"name":"Stabs","color":49,"clips":[null,null,"Stabs","Stabs | Build","Stabs","Stabs","Stabs","Stabs | Build","Stabs",null]},{"name":"Vox Chop","color":48,"clips":[null,"Vox Chop","Vox Chop | Hook","Vox Chop | Build","Vox Chop","Vox Chop","Vox Chop | Hook","Vox Chop | Build","Vox Chop",null]},{"name":"FX / Riser","color":55,"clips":["FX | Sweep","FX | Sweep","FX | Atmos","Riser","FX | Impact","FX | Impact","FX | Atmos","Riser","FX | Impact","FX | Sweep"]}]},{"name":"Festival","bpm":128,"key":"A","scale":"Minor","sections":[{"name":"Intro","bars":16},{"name":"Groove","bars":8},{"name":"Break 1","bars":16},{"name":"Build 1","bars":16},{"name":"Drop 1A","bars":16},{"name":"Drop 1B","bars":16},{"name":"Break 2","bars":16},{"name":"Build 2","bars":16},{"name":"Drop 2","bars":32},{"name":"Outro","bars":8}],"tracks":[{"name":"Kick","color":43,"clips":["Kick","Kick",null,"Kick | Build","Kick","Kick",null,"Kick | Build","Kick","Kick | Outro"]},{"name":"Sub Bass","color":52,"clips":[null,"Sub Bass",null,null,"Sub Bass","Sub Bass",null,null,"Sub Bass",null]},{"name":"Bass","color":51,"clips":[null,"Bass | Tease","Bass | Filtered","Bass | Build","Bass | Growl","Bass | Growl Var",null,"Bass | Build","Bass | Growl",null]},{"name":"Clap","color":44,"clips":["Clap","Clap",null,"Clap | Roll","Clap","Clap",null,"Clap | Roll","Clap","Clap"]},{"name":"Hats","color":45,"clips":["Hats","Hats","Hats | Sparse","Hats | Build","Hats","Hats | Open","Hats | Sparse","Hats | Build","Hats","Hats"]},{"name":"Perc","color":42,"clips":[null,"Perc","Perc | Fill","Perc | Fill","Perc","Perc","Perc | Fill","Perc | Fill","Perc",null]},{"name":"Stabs","color":49,"clips":[null,null,"Stabs","Stabs | Build","Stabs | Lead","Stabs | Lead","Stabs","Stabs | Build","Stabs | Lead",null]},{"name":"Vox Chop","color":48,"clips":[null,"Vox Chop","Vox Chop | Hook","Vox Chop | Build","Vox Chop","Vox Chop","Vox Chop | Hook","Vox Chop | Build","Vox Chop",null]},{"name":"FX / Riser","color":55,"clips":["FX | Sweep","FX | Impact","FX | Atmos","Riser","FX | Impact","FX | Impact","FX | Atmos","Riser","FX | Impact","FX | Sweep"]}]}]}]};

var BP_SECTION_TRACK = "Blueprint | Sections";
var BP_PREFIX = "BP | ";
var BP_EPS = 0.001;
var BP_KEYS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
var BP_SCALES = ["Minor", "Major"];
var BP_SECTION_TYPES = ["Intro", "Groove", "Break", "Build", "Drop", "Outro"];
var BP_DEFAULT_SECTION_COLORS = { Intro: 50, Groove: 46, Break: 53, Build: 44, Drop: 42, Outro: 50 };
var BP_DEFAULT_SECTION_TRACK_COLOR = 55;
var BP_SECTION_TRACK_RE = /^Blueprint \| Sections( \(\d+\))?$/;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function bpNear(a, b) { return Math.abs(a - b) < BP_EPS; }

function sectionType(name) {
  var first = String(name).split(" ")[0];
  for (var i = 0; i < BP_SECTION_TYPES.length; i++) {
    if (BP_SECTION_TYPES[i].toLowerCase() === first.toLowerCase()) return BP_SECTION_TYPES[i];
  }
  return null;
}

function isBlueprintTrackName(name) {
  name = String(name);
  return name.indexOf(BP_PREFIX) === 0 || BP_SECTION_TRACK_RE.test(name);
}

function beatsPerBar(numerator, denominator) {
  var n = Number(numerator) || 4;
  var d = Number(denominator) || 4;
  return n * 4 / d; // Live arrangement time is in quarter-note beats
}

function getStyle(templates, genreIndex, styleIndex) {
  if (!templates || !templates.genres || !templates.genres.length) return null;
  var g = templates.genres[Math.max(0, Math.min(genreIndex | 0, templates.genres.length - 1))];
  if (!g.styles || !g.styles.length) return null;
  return g.styles[Math.max(0, Math.min(styleIndex | 0, g.styles.length - 1))];
}

function styleNames(templates, genreIndex) {
  var out = [];
  if (!templates || !templates.genres) return out;
  var g = templates.genres[genreIndex | 0];
  if (!g) return out;
  for (var i = 0; i < g.styles.length; i++) out.push(g.styles[i].name);
  return out;
}

// ---------------------------------------------------------------------------
// 1. Pure planning
// ---------------------------------------------------------------------------

// planBuild(style, options) -> { locators, tracks, clips, totalBeats }
//   style   : one style object from the template library
//   options : { beatsPerBar: 4, clipMapping: true, sectionColors: {...}, sectionTrackColor: n }
// Times and lengths are in beats.
function planBuild(style, options) {
  options = options || {};
  var bpb = options.beatsPerBar > 0 ? options.beatsPerBar : 4;
  var mapping = options.clipMapping !== false;
  var sColors = options.sectionColors || BP_DEFAULT_SECTION_COLORS;
  var sTrackColor = options.sectionTrackColor !== undefined ? options.sectionTrackColor : BP_DEFAULT_SECTION_TRACK_COLOR;

  var locators = [];
  var tracks = [{ name: BP_SECTION_TRACK, color: sTrackColor, role: "sections" }];
  var clips = [];
  var starts = [];
  var bar = 0;
  var i, j;

  for (i = 0; i < style.sections.length; i++) {
    var sec = style.sections[i];
    var start = bar * bpb;
    var length = sec.bars * bpb;
    starts.push({ start: start, length: length });
    locators.push({ name: sec.name, time: start, bar: bar + 1 });
    var type = sectionType(sec.name);
    var color = type && sColors[type] !== undefined ? sColors[type] : sTrackColor;
    clips.push({ track: BP_SECTION_TRACK, name: sec.name, start: start, length: length, color: color });
    bar += sec.bars;
  }

  if (mapping && style.tracks) {
    for (j = 0; j < style.tracks.length; j++) {
      var t = style.tracks[j];
      var tname = BP_PREFIX + t.name;
      tracks.push({ name: tname, color: t.color, role: "map" });
      for (i = 0; i < style.sections.length; i++) {
        var cname = t.clips[i];
        if (cname === null || cname === undefined || cname === "") continue;
        clips.push({ track: tname, name: cname, start: starts[i].start, length: starts[i].length, color: t.color });
      }
    }
  }

  return { locators: locators, tracks: tracks, clips: clips, totalBeats: bar * bpb };
}

// Which real track name a planned track maps to, given the Set's tracks.
// A track with the planned name that is a MIDI track is used as-is (it is Blueprint's:
// the name carries the "BP |" / "Blueprint |" prefix). If that name is taken by a track
// Blueprint cannot use (audio, group, return...), fall back to "<name> (2)", "(3)", ...
function resolveTrackName(plannedName, stateTracks) {
  for (var n = 1; n < 100; n++) {
    var candidate = n === 1 ? plannedName : plannedName + " (" + n + ")";
    var found = null;
    for (var i = 0; i < stateTracks.length; i++) {
      if (stateTracks[i].name === candidate) { found = stateTracks[i]; break; }
    }
    if (!found) return { name: candidate, existing: null };
    if (found.isMidi) return { name: candidate, existing: found };
  }
  return { name: plannedName + " (99)", existing: null };
}

// diffBuild(plan, state) -> what is missing.
//   state: { cuePoints:[{name,time}], tracks:[{index,name,isMidi,clips:[{name,start,end}]}] }
// Rules (safe rebuild):
//   - locator with same name at same time exists       -> skip (already there)
//   - another locator already sits at that time         -> skip, counted as conflict
//     (Live's set_or_delete_cue would delete it; we never touch user locators)
//   - clip with same track, start and name exists       -> skip (already there)
//   - any other clip overlaps the target range          -> skip, counted as conflict
function diffBuild(plan, state) {
  var res = {
    createTracks: [],
    addClips: [],
    addLocators: [],
    trackMap: {},
    skipped: { locators: 0, clips: 0 },
    existing: { locators: 0, clips: 0 }
  };
  var i, j;

  for (i = 0; i < plan.locators.length; i++) {
    var loc = plan.locators[i];
    var same = false, occupied = false;
    for (j = 0; j < state.cuePoints.length; j++) {
      var c = state.cuePoints[j];
      if (!bpNear(c.time, loc.time)) continue;
      if (c.name === loc.name) same = true; else occupied = true;
    }
    if (same) res.existing.locators++;
    else if (occupied) res.skipped.locators++;
    else res.addLocators.push({ name: loc.name, time: loc.time });
  }

  var clipsByTrack = {};
  for (i = 0; i < plan.tracks.length; i++) {
    var pt = plan.tracks[i];
    var r = resolveTrackName(pt.name, state.tracks);
    res.trackMap[pt.name] = r.name;
    clipsByTrack[r.name] = r.existing ? (r.existing.clips || []).slice(0) : [];
    if (!r.existing) res.createTracks.push({ name: r.name, color: pt.color, role: pt.role });
  }

  for (i = 0; i < plan.clips.length; i++) {
    var pc = plan.clips[i];
    var tn = res.trackMap[pc.track];
    var existing = clipsByTrack[tn];
    var end = pc.start + pc.length;
    var dup = false, overlap = false;
    for (j = 0; j < existing.length; j++) {
      var ec = existing[j];
      if (bpNear(ec.start, pc.start) && ec.name === pc.name) { dup = true; break; }
      if (ec.start < end - BP_EPS && ec.end > pc.start + BP_EPS) overlap = true;
    }
    if (dup) { res.existing.clips++; continue; }
    if (overlap) { res.skipped.clips++; continue; }
    res.addClips.push({ track: tn, name: pc.name, start: pc.start, length: pc.length, color: pc.color });
    existing.push({ name: pc.name, start: pc.start, end: end });
  }
  return res;
}

// planClear(state) -> { trackIndexes (descending), cues, hostProtected }
// Blueprint items are identified from the Set itself:
//   - tracks named "BP | ..." or "Blueprint | Sections" (or "Blueprint | Sections (n)")
//   - locators whose name AND time match a section clip on a Blueprint Sections track
// The track hosting this device is never deleted.
function planClear(state) {
  var trackIndexes = [];
  var sectionClips = [];
  var hostProtected = false;
  var i, j;
  for (i = 0; i < state.tracks.length; i++) {
    var t = state.tracks[i];
    if (!isBlueprintTrackName(t.name)) continue;
    if (BP_SECTION_TRACK_RE.test(t.name) && t.clips) sectionClips = sectionClips.concat(t.clips);
    if (state.hostTrackIndex !== undefined && state.hostTrackIndex !== null && t.index === state.hostTrackIndex) {
      hostProtected = true;
      continue;
    }
    trackIndexes.push(t.index);
  }
  trackIndexes.sort(function (a, b) { return b - a; });

  var cues = [];
  for (i = 0; i < state.cuePoints.length; i++) {
    var c = state.cuePoints[i];
    for (j = 0; j < sectionClips.length; j++) {
      if (sectionClips[j].name === c.name && bpNear(sectionClips[j].start, c.time)) {
        cues.push({ name: c.name, time: c.time });
        break;
      }
    }
  }
  return { trackIndexes: trackIndexes, cues: cues, hostProtected: hostProtected };
}

function formatBuildStatus(counts) {
  var total = counts.locators + counts.clips + counts.tracks;
  var s;
  if (total === 0) s = "Nothing to add";
  else s = "Built " + counts.locators + " locator" + (counts.locators === 1 ? "" : "s") +
           " \u00b7 " + counts.clips + " clip" + (counts.clips === 1 ? "" : "s");
  if (counts.skipped > 0) s += " \u00b7 " + counts.skipped + " skipped (occupied)";
  if (counts.songSet) s += " \u00b7 tempo/key set";
  if (counts.warning) s += " \u00b7 " + counts.warning;
  return s;
}

// ---------------------------------------------------------------------------
// 2. LOM execution
// ---------------------------------------------------------------------------

function Lom(LiveAPICtor) { this.L = LiveAPICtor; }
Lom.prototype.obj = function (path) { return new this.L(path); };
Lom.prototype.str = function (api, prop) {
  var v = api.get(prop);
  if (v instanceof Array) v = v.join(" ");
  v = String(v === undefined || v === null ? "" : v);
  if (v.length >= 2 && v.charAt(0) === "\"" && v.charAt(v.length - 1) === "\"") v = v.substring(1, v.length - 1);
  return v;
};
Lom.prototype.num = function (api, prop) {
  var v = api.get(prop);
  if (v instanceof Array) v = v[0];
  return Number(v);
};
Lom.prototype.path = function (api) {
  var p = api.unquotedpath !== undefined ? api.unquotedpath : api.path;
  return String(p || "").replace(/"/g, "");
};

Lom.prototype.readClips = function (trackIndex) {
  var tp = "live_set tracks " + trackIndex;
  var t = this.obj(tp);
  var n = t.getcount("arrangement_clips");
  var out = [];
  for (var j = 0; j < n; j++) {
    var c = this.obj(tp + " arrangement_clips " + j);
    out.push({ index: j, name: this.str(c, "name"), start: this.num(c, "start_time"), end: this.num(c, "end_time") });
  }
  return out;
};

Lom.prototype.readCues = function () {
  var song = this.obj("live_set");
  var n = song.getcount("cue_points");
  var out = [];
  for (var k = 0; k < n; k++) {
    var c = this.obj("live_set cue_points " + k);
    out.push({ index: k, name: this.str(c, "name"), time: this.num(c, "time") });
  }
  return out;
};

Lom.prototype.version = function () {
  try {
    var app = this.obj("live_app");
    var major = Number(app.call("get_major_version"));
    var minor = Number(app.call("get_minor_version"));
    return { major: major || 0, minor: minor || 0 };
  } catch (e) { return { major: 0, minor: 0 }; }
};

// Snapshot of what Blueprint needs to know. Arrangement clips are only read on tracks
// whose names mark them as Blueprint's, so large user Sets stay fast.
function readState(lom) {
  var song = lom.obj("live_set");
  var st = {
    isPlaying: lom.num(song, "is_playing") === 1,
    numerator: lom.num(song, "signature_numerator") || 4,
    denominator: lom.num(song, "signature_denominator") || 4,
    currentSongTime: lom.num(song, "current_song_time") || 0,
    cuePoints: lom.readCues(),
    tracks: [],
    hostTrackIndex: null
  };
  var n = song.getcount("tracks");
  for (var i = 0; i < n; i++) {
    var t = lom.obj("live_set tracks " + i);
    var name = lom.str(t, "name");
    var tr = { index: i, name: name, isMidi: lom.num(t, "has_midi_input") === 1, clips: null };
    if (isBlueprintTrackName(name)) tr.clips = lom.readClips(i);
    st.tracks.push(tr);
  }
  try {
    var m = /live_set tracks (\d+)/.exec(lom.path(lom.obj("this_device")));
    if (m) st.hostTrackIndex = Number(m[1]);
  } catch (e) { /* not fatal */ }
  return st;
}

function lomBeginUndo(song) { try { song.call("begin_undo_step"); } catch (e) { /* older Live */ } }
function lomEndUndo(song) { try { song.call("end_undo_step"); } catch (e) { /* older Live */ } }

// Create one cue point at `time` and name it. Caller has checked no cue sits at `time`.
function lomCreateCue(lom, song, loc) {
  song.set("current_song_time", loc.time);
  var before = song.getcount("cue_points");
  song.call("set_or_delete_cue");
  if (song.getcount("cue_points") <= before) return false;
  var cues = lom.readCues();
  for (var k = 0; k < cues.length; k++) {
    if (bpNear(cues[k].time, loc.time)) {
      lom.obj("live_set cue_points " + cues[k].index).set("name", loc.name);
      return true;
    }
  }
  return false;
}

function lomFindClipAt(lom, trackIndex, start) {
  var clips = lom.readClips(trackIndex);
  for (var j = 0; j < clips.length; j++) if (bpNear(clips[j].start, start)) return clips[j];
  return null;
}

// Create an empty arrangement MIDI clip. Live 12: Track.create_midi_clip(start, length).
// Live 11 fallback: create a session clip, duplicate_clip_to_arrangement, delete the session clip.
function lomCreateClip(lom, trackIndex, clip, caps) {
  var tp = "live_set tracks " + trackIndex;
  var t = lom.obj(tp);
  var before = t.getcount("arrangement_clips");

  if (caps.nativeClip !== false) {
    try { t.call("create_midi_clip", clip.start, clip.length); } catch (e) { /* unsupported */ }
    if (t.getcount("arrangement_clips") > before) caps.nativeClip = true;
    else caps.nativeClip = false;
  }

  if (caps.nativeClip === false) {
    var nSlots = t.getcount("clip_slots");
    var slotIndex = -1;
    for (var s = 0; s < nSlots; s++) {
      if (lom.num(lom.obj(tp + " clip_slots " + s), "has_clip") !== 1) { slotIndex = s; break; }
    }
    if (slotIndex < 0) return false;
    var slot = lom.obj(tp + " clip_slots " + slotIndex);
    slot.call("create_clip", clip.length);
    var sc = lom.obj(tp + " clip_slots " + slotIndex + " clip");
    t.call("duplicate_clip_to_arrangement", "id", Number(sc.id), clip.start);
    slot.call("delete_clip");
    if (t.getcount("arrangement_clips") <= before) return false;
  }

  var made = lomFindClipAt(lom, trackIndex, clip.start);
  if (!made) return false;
  var c = lom.obj(tp + " arrangement_clips " + made.index);
  c.set("name", clip.name);
  c.set("color_index", clip.color);
  return true;
}

// Returns a warning string or "".
function lomApplySong(lom, song, opts) {
  var warn = [];
  song.set("tempo", opts.bpm);
  if (Math.abs(lom.num(song, "tempo") - opts.bpm) > 0.01) warn.push("tempo not set");
  try {
    song.set("root_note", opts.key);
    song.set("scale_name", BP_SCALES[opts.scale] || "Minor");
    if (lom.num(song, "root_note") !== opts.key || lom.str(song, "scale_name") !== (BP_SCALES[opts.scale] || "Minor")) {
      warn.push("key/scale unavailable in this Live version");
    }
  } catch (e) {
    warn.push("key/scale unavailable in this Live version");
  }
  return warn.join(", ");
}

// executeBuild(lom, style, opts) -> { ok, status, counts }
//   opts: { clipMapping, setSong, bpm, key (0-11), scale (0 Minor / 1 Major), sectionColors, sectionTrackColor }
function executeBuild(lom, style, opts) {
  var song = lom.obj("live_set");
  var st = readState(lom);
  if (st.isPlaying) return { ok: false, status: "Stop playback, then press BUILD" };

  var plan = planBuild(style, {
    beatsPerBar: beatsPerBar(st.numerator, st.denominator),
    clipMapping: opts.clipMapping,
    sectionColors: opts.sectionColors,
    sectionTrackColor: opts.sectionTrackColor
  });
  var diff = diffBuild(plan, st);
  var counts = { locators: 0, clips: 0, tracks: 0, skipped: diff.skipped.locators + diff.skipped.clips, songSet: false, warning: "" };

  var work = diff.createTracks.length + diff.addClips.length + diff.addLocators.length;
  if (work === 0 && !opts.setSong) return { ok: true, status: formatBuildStatus(counts), counts: counts };

  var caps = { nativeClip: lom.version().major >= 12 ? undefined : false };
  var trackIndexByName = {};
  var i;
  for (i = 0; i < st.tracks.length; i++) {
    if (trackIndexByName[st.tracks[i].name] === undefined) trackIndexByName[st.tracks[i].name] = st.tracks[i].index;
  }

  lomBeginUndo(song);
  try {
    if (opts.setSong) {
      counts.warning = lomApplySong(lom, song, opts);
      counts.songSet = true;
    }

    for (i = 0; i < diff.createTracks.length; i++) {
      var ct = diff.createTracks[i];
      var idx = song.getcount("tracks");
      song.call("create_midi_track", -1);
      if (song.getcount("tracks") !== idx + 1) throw new Error("could not create track " + ct.name);
      var t = lom.obj("live_set tracks " + idx);
      t.set("name", ct.name);
      t.set("color_index", ct.color);
      trackIndexByName[ct.name] = idx;
      counts.tracks++;
    }

    for (i = 0; i < diff.addClips.length; i++) {
      var ac = diff.addClips[i];
      if (lomCreateClip(lom, trackIndexByName[ac.track], ac, caps)) counts.clips++;
      else counts.skipped++;
    }

    for (i = 0; i < diff.addLocators.length; i++) {
      if (lomCreateCue(lom, song, diff.addLocators[i])) counts.locators++;
      else counts.skipped++;
    }
    if (diff.addLocators.length) song.set("current_song_time", st.currentSongTime);
  } catch (e) {
    lomEndUndo(song);
    return { ok: false, status: "Error: " + (e && e.message ? e.message : e), counts: counts };
  }
  lomEndUndo(song);
  return { ok: true, status: formatBuildStatus(counts), counts: counts };
}

// executeClear(lom) -> { ok, status, counts }
function executeClear(lom) {
  var song = lom.obj("live_set");
  var st = readState(lom);
  if (st.isPlaying) return { ok: false, status: "Stop playback, then press CLEAR" };
  var pc = planClear(st);
  var counts = { locators: 0, tracks: 0 };
  if (!pc.trackIndexes.length && !pc.cues.length) {
    return { ok: true, status: "Nothing to clear", counts: counts };
  }

  lomBeginUndo(song);
  try {
    var i, k;
    for (i = 0; i < pc.cues.length; i++) {
      // Re-check right before toggling: set_or_delete_cue deletes whatever cue sits here.
      var cues = lom.readCues();
      var hit = false;
      for (k = 0; k < cues.length; k++) {
        if (bpNear(cues[k].time, pc.cues[i].time) && cues[k].name === pc.cues[i].name) { hit = true; break; }
      }
      if (!hit) continue;
      song.set("current_song_time", pc.cues[i].time);
      song.call("set_or_delete_cue");
      counts.locators++;
    }
    if (pc.cues.length) song.set("current_song_time", st.currentSongTime);
    for (i = 0; i < pc.trackIndexes.length; i++) {
      song.call("delete_track", pc.trackIndexes[i]);
      counts.tracks++;
    }
  } catch (e) {
    lomEndUndo(song);
    return { ok: false, status: "Error: " + (e && e.message ? e.message : e), counts: counts };
  }
  lomEndUndo(song);
  var s = "Cleared " + counts.locators + " locator" + (counts.locators === 1 ? "" : "s") +
          " \u00b7 " + counts.tracks + " track" + (counts.tracks === 1 ? "" : "s");
  if (pc.hostProtected) s += " \u00b7 kept device track";
  return { ok: true, status: s, counts: counts };
}

// ---------------------------------------------------------------------------
// 3. Controller (UI state) - used by the Max glue below and by the Node tests
// ---------------------------------------------------------------------------
//
// io = {
//   out(outletIndex, argsArray)  send to the patcher
//   post(text)                   console
//   schedule(ms, fn) -> handle   one-shot timer
//   cancel(handle)
//   LiveAPI                      constructor
//   templates                    template library object
// }
// Outlets: 0 style menu, 1 bpm, 2 key, 3 scale, 4 header readout, 5 status, 6 clear button
function Controller(io) {
  this.io = io;
  this.genre = 0;
  this.style = 0;
  this.bpm = 126;
  this.key = 5;
  this.scale = 0;
  this.setSong = 0;
  this.mapping = 1;
  this.ready = false;
  this.clearArmed = false;
  this.clearTimer = null;
  this.busy = false;
}

Controller.prototype.templates = function () { return this.io.templates; };
Controller.prototype.currentStyle = function () { return getStyle(this.templates(), this.genre, this.style); };

Controller.prototype.status = function (text) { this.io.out(5, ["set", text]); };

Controller.prototype.updateHeader = function () {
  var text = Math.round(this.bpm) + " BPM \u00b7 " + (BP_KEYS[this.key] || "?") + " " + (BP_SCALES[this.scale] || "?");
  this.io.out(4, ["set", text]);
};

Controller.prototype.pushStyleMenu = function () {
  var names = styleNames(this.templates(), this.genre);
  if (!names.length) return;
  if (this.style > names.length - 1) this.style = names.length - 1;
  this.io.out(0, ["_parameter_range"].concat(names));
  this.io.out(0, ["set", this.style]);
};

Controller.prototype.applyStyleDefaults = function () {
  var s = this.currentStyle();
  if (!s) return;
  this.bpm = s.bpm;
  var k = BP_KEYS.indexOf(s.key);
  this.key = k < 0 ? 0 : k;
  this.scale = Math.max(0, BP_SCALES.indexOf(s.scale));
  this.io.out(1, ["set", this.bpm]);
  this.io.out(2, ["set", this.key]);
  this.io.out(3, ["set", this.scale]);
  this.updateHeader();
};

// Parameter values arrive while the device loads (restored from the Set) and later from
// the user. Only user changes (after `ready`) reset style / apply style defaults.
Controller.prototype.onGenre = function (v) {
  v = v | 0;
  var changed = v !== this.genre;
  this.genre = v;
  if (!this.ready) return;
  if (changed) {
    this.style = 0;
    this.pushStyleMenu();
    this.applyStyleDefaults();
  }
};
Controller.prototype.onStyle = function (v) {
  v = v | 0;
  var changed = v !== this.style;
  this.style = v;
  if (this.ready && changed) this.applyStyleDefaults();
};
Controller.prototype.onBpm = function (v) { this.bpm = Number(v); this.updateHeader(); };
Controller.prototype.onKey = function (v) { this.key = Math.max(0, Math.min(11, v | 0)); this.updateHeader(); };
Controller.prototype.onScale = function (v) { this.scale = (v | 0) ? 1 : 0; this.updateHeader(); };
Controller.prototype.onSetSong = function (v) { this.setSong = (v | 0) ? 1 : 0; };
Controller.prototype.onMapping = function (v) { this.mapping = (v | 0) ? 1 : 0; };

Controller.prototype.onReady = function () {
  this.ready = true;
  if (!this.templates()) {
    this.status("Error: templates missing");
    return;
  }
  this.pushStyleMenu();
  this.updateHeader();
  this.disarmClear();
  this.status("Ready");
};

Controller.prototype.onBuild = function () {
  if (this.busy) return;
  if (!this.ready) { this.status("Loading..."); return; }
  this.disarmClear();
  var s = this.currentStyle();
  if (!s) { this.status("Error: no template"); return; }
  var t = this.templates();
  this.busy = true;
  var res;
  try {
    res = executeBuild(new Lom(this.io.LiveAPI), s, {
      clipMapping: this.mapping === 1,
      setSong: this.setSong === 1,
      bpm: this.bpm, key: this.key, scale: this.scale,
      sectionColors: t.sectionColors, sectionTrackColor: t.sectionTrackColor
    });
  } catch (e) {
    res = { ok: false, status: "Error: " + (e && e.message ? e.message : e) };
  }
  this.busy = false;
  if (!res.ok) this.io.post("Blueprint: " + res.status);
  this.status(res.status);
  return res;
};

Controller.prototype.disarmClear = function () {
  if (this.clearTimer !== null) { this.io.cancel(this.clearTimer); this.clearTimer = null; }
  if (this.clearArmed) {
    this.clearArmed = false;
    this.io.out(6, ["text", "CLEAR"]);
  }
};

Controller.prototype.onClear = function () {
  if (this.busy) return;
  if (!this.ready) { this.status("Loading..."); return; }
  if (!this.clearArmed) {
    this.clearArmed = true;
    this.io.out(6, ["text", "Sure?"]);
    this.status("Press CLEAR again within 3 s to remove Blueprint items");
    var self = this;
    this.clearTimer = this.io.schedule(3000, function () {
      self.clearTimer = null;
      if (self.clearArmed) {
        self.clearArmed = false;
        self.io.out(6, ["text", "CLEAR"]);
        self.status("Ready");
      }
    });
    return null;
  }
  this.disarmClear();
  this.busy = true;
  var res;
  try {
    res = executeClear(new Lom(this.io.LiveAPI));
  } catch (e) {
    res = { ok: false, status: "Error: " + (e && e.message ? e.message : e) };
  }
  this.busy = false;
  if (!res.ok) this.io.post("Blueprint: " + res.status);
  this.status(res.status);
  return res;
};

// ---------------------------------------------------------------------------
// Max glue (only active inside Max's js object)
// ---------------------------------------------------------------------------

function bpLoadTemplatesFromFile(name) {
  try {
    var f = new File(name, "read");
    if (!f.isopen) return null;
    var s = "";
    while (f.position < f.eof) s += f.readstring(4096);
    f.close();
    return JSON.parse(s);
  } catch (e) { return null; }
}

var bpController = null;

if (typeof outlet === "function" && typeof module === "undefined") {
  inlets = 1;
  outlets = 7;
  autowatch = 0;

  var bpTemplates = BP_TEMPLATES || bpLoadTemplatesFromFile("blueprint_templates.json");
  if (!bpTemplates) post("Blueprint: could not load templates\n");

  bpController = new Controller({
    out: function (i, args) { outlet(i, args); },
    post: function (text) { post(text + "\n"); },
    schedule: function (ms, fn) { var tk = new Task(fn, this); tk.schedule(ms); return tk; },
    cancel: function (tk) { try { tk.cancel(); } catch (e) { /* ignore */ } },
    LiveAPI: LiveAPI,
    templates: bpTemplates
  });
}

// Button messages may arrive as "build", "build bang" or "build 1"; "build 0" is a release.
function bpPressed(a) { return a === undefined || a === "bang" || Number(a) !== 0; }

function genre(v) { if (bpController) bpController.onGenre(v); }
function style(v) { if (bpController) bpController.onStyle(v); }
function bpm(v) { if (bpController) bpController.onBpm(v); }
function key(v) { if (bpController) bpController.onKey(v); }
function scale(v) { if (bpController) bpController.onScale(v); }
function setsong(v) { if (bpController) bpController.onSetSong(v); }
function mapping(v) { if (bpController) bpController.onMapping(v); }
// live.thisdevice bangs once the device is loaded. A short grace period makes sure
// parameter values restored from the Set have all arrived before user-change logic starts.
function ready() {
  if (!bpController) return;
  bpController.io.schedule(250, function () { bpController.onReady(); });
}
function build(a) { if (bpController && bpPressed(a)) bpController.onBuild(); }
function clear(a) { if (bpController && bpPressed(a)) bpController.onClear(); }

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    BP_SECTION_TRACK: BP_SECTION_TRACK,
    BP_PREFIX: BP_PREFIX,
    BP_KEYS: BP_KEYS,
    sectionType: sectionType,
    isBlueprintTrackName: isBlueprintTrackName,
    beatsPerBar: beatsPerBar,
    getStyle: getStyle,
    styleNames: styleNames,
    planBuild: planBuild,
    resolveTrackName: resolveTrackName,
    diffBuild: diffBuild,
    planClear: planClear,
    formatBuildStatus: formatBuildStatus,
    Lom: Lom,
    readState: readState,
    executeBuild: executeBuild,
    executeClear: executeClear,
    Controller: Controller,
    bpPressed: bpPressed
  };
}
