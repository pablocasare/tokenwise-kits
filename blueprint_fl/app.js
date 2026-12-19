// TokenWise Blueprint for FL Studio - UI. Logic lives in lib/blueprint_fl.js.
(function () {
  "use strict";
  const BP = window.BlueprintFL;
  const $ = (id) => document.getElementById(id);
  const el = { genre: $("genre"), style: $("style"), bpm: $("bpm"), key: $("key"), scale: $("scale"),
    mapping: $("mapping"), build: $("build"), exp: $("export"), status: $("status"), preview: $("preview"), readout: $("readout") };

  const SECTION_VAR = { Intro: "--sec-intro", Groove: "--sec-groove", Break: "--sec-break", Build: "--sec-build", Drop: "--sec-drop", Outro: "--sec-outro" };
  const TRACK_VAR = { "Kick": "--t-kick", "Clap": "--t-clap", "Hats": "--t-hats", "Perc": "--t-perc",
    "Sub Bass": "--t-sub", "Bass": "--t-bass", "Stabs": "--t-stabs", "Vox Chop": "--t-vox", "FX / Riser": "--t-fx" };

  let templates = null;

  function status(text, isErr) { el.status.textContent = text; el.status.className = isErr ? "err" : ""; }

  function option(sel, value) { const o = document.createElement("option"); o.value = o.textContent = value; sel.appendChild(o); }

  function fillStyles() {
    el.style.innerHTML = "";
    BP.styleNames(templates, el.genre.value).forEach((n) => option(el.style, n));
    el.style.selectedIndex = 0;
  }

  function loadDefaults() {
    const s = BP.getStyle(templates, el.genre.value, el.style.value);
    el.bpm.value = s.bpm;
    el.key.value = s.key;
    el.scale.value = s.scale;
    readout();
  }

  function readout() { el.readout.textContent = (el.bpm.value || "?") + " BPM \u00b7 " + el.key.value + " " + el.scale.value; }

  function settings() {
    const bpm = Number(el.bpm.value);
    if (!Number.isFinite(bpm) || bpm < 60 || bpm > 200) throw new Error("BPM must be between 60 and 200");
    const style = BP.getStyle(templates, el.genre.value, el.style.value);
    return { genre: el.genre.value, style: style, bpm: Math.round(bpm * 100) / 100, key: el.key.value, scale: el.scale.value,
      plan: BP.planArrangement(style, { clipMapping: el.mapping.checked }) };
  }

  function div(cls, text, styleObj) {
    const d = document.createElement("div");
    d.className = cls;
    if (text !== undefined) { d.textContent = text; d.title = text; }
    if (styleObj) Object.assign(d.style, styleObj);
    return d;
  }

  function render(cfg) {
    const plan = cfg.plan;
    const total = plan.totalBars;
    const pct = (bar) => ((bar - 1) / total * 100) + "%";
    const w = (bars) => (bars / total * 100) + "%";
    const step = total > 192 ? 32 : 16;

    const root = el.preview;
    root.innerHTML = "";
    const head = div("pv-head");
    head.innerHTML = "";
    const left = document.createElement("span");
    left.innerHTML = "<b></b>";
    left.firstChild.textContent = cfg.genre + " / " + cfg.style.name;
    const right = document.createElement("span");
    right.textContent = total + " bars \u00b7 " + plan.sections.length + " sections \u00b7 " + plan.tracks.length + " tracks";
    head.appendChild(left); head.appendChild(right);
    root.appendChild(head);

    const grid = div("grid");
    const gridlines = (lane) => { plan.sections.forEach((s) => lane.appendChild(div("gridline", undefined, { left: pct(s.startBar) }))); };

    // Bar numbers
    grid.appendChild(div("name ruler", "BAR"));
    const ruler = div("lane ruler");
    for (let b = 1; b <= total; b += step) ruler.appendChild(div("tick", String(b), { left: pct(b) }));
    grid.appendChild(ruler);

    // Markers
    grid.appendChild(div("name", "Markers"));
    const mk = div("lane");
    plan.sections.forEach((s) => mk.appendChild(div("marker", s.name, { left: pct(s.startBar), width: w(s.bars) })));
    grid.appendChild(mk);

    plan.tracks.forEach((t) => {
      grid.appendChild(div("name", t.name));
      const lane = div("lane");
      gridlines(lane);
      t.clips.forEach((c) => {
        const v = t.role === "sections" ? SECTION_VAR[c.type] || "--t-fx" : TRACK_VAR[t.templateName] || "--t-fx";
        const b = div("block", c.label, { left: pct(c.startBar), width: w(c.bars), background: "var(" + v + ")" });
        b.title = c.label + " \u00b7 bar " + c.startBar + " \u00b7 " + c.bars + " bars";
        lane.appendChild(b);
      });
      grid.appendChild(lane);
    });
    root.appendChild(grid);
  }

  function build() {
    try {
      const cfg = settings();
      render(cfg);
      readout();
      const clips = cfg.plan.tracks.reduce((n, t) => n + t.clips.length, 0);
      status("Built " + cfg.plan.sections.length + " markers \u00b7 " + clips + " clips \u00b7 " + cfg.plan.totalBars + " bars");
      return cfg;
    } catch (e) { status("Error: " + e.message, true); return null; }
  }

  function download(name, data, type) {
    const url = URL.createObjectURL(new Blob([data], { type: type }));
    const a = document.createElement("a");
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function exportFiles() {
    const cfg = build(); // export always matches what is on screen
    if (!cfg) return;
    try {
      const midi = BP.writeMidi(cfg.plan, { bpm: cfg.bpm, key: cfg.key, scale: cfg.scale });
      const txt = BP.barMap(cfg.plan, { genre: cfg.genre, style: cfg.style.name, bpm: cfg.bpm, key: cfg.key, scale: cfg.scale });
      const base = BP.fileBaseName(cfg.genre, cfg.style.name);
      download(base + ".mid", midi, "audio/midi");
      setTimeout(() => download(base + "_arrangement.txt", txt, "text/plain"), 300);
      status("Exported " + base + ".mid and " + base + "_arrangement.txt");
    } catch (e) { status("Error: " + e.message, true); }
  }

  function init() {
    try {
      templates = JSON.parse(window.BP_TEMPLATES_JSON);
      const errs = BP.validateTemplates(templates);
      if (errs.length) throw new Error(errs[0]);
    } catch (e) {
      status("Error: could not load templates (" + e.message + ")", true);
      el.build.disabled = el.exp.disabled = true;
      return;
    }
    BP.genreNames(templates).forEach((n) => option(el.genre, n));
    BP.KEYS.forEach((k) => option(el.key, k));
    fillStyles();
    loadDefaults();

    el.genre.addEventListener("change", () => { fillStyles(); loadDefaults(); });
    el.style.addEventListener("change", loadDefaults);
    [el.bpm, el.key, el.scale].forEach((x) => x.addEventListener("input", readout));
    el.scale.addEventListener("change", readout);
    el.key.addEventListener("change", readout);
    el.build.addEventListener("click", build);
    el.exp.addEventListener("click", exportFiles);
  }

  init();
})();
