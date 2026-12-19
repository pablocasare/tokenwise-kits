# TokenWise Blueprint for FL Studio

Turn a blank project or a 16-bar loop into a full tech house / EDM arrangement in FL Studio 21 / 2024+.

Pick a genre and a style, preview the arrangement, and export a MIDI file that FL Studio imports with:
- the project **tempo**
- named **section markers** (Intro, Groove, Break 1, Build 1, Drop 1A, Drop 1B, Break 2, Build 2, Drop 2, Outro)
- a **BP | Sections** lane with one clip per section
- with **Clip Mapping** on: named tracks (`BP | Kick`, `BP | Sub Bass`, `BP | Bass`, `BP | Clap`, `BP | Hats`, `BP | Perc`, `BP | Stabs`, `BP | Vox Chop`, `BP | FX / Riser`) with clips placed bar for bar

Structure only: no audio, no samples, no musical MIDI. **The notes in the .mid are placeholders.** Each is a single held note whose only job is to make FL Studio draw a clip with the right start and length. They are not music; replace or delete them and add your own sounds.

6 genres, 19 styles: Tech House (Dom Dolla style, John Summit style, Chris Stussy style, PAWSA style), Minimal / Deep Tech (Deep rolling, Minimal groove, Hypnotic), UKG (2-step vocal, Bassline, Speed garage), Afro House (Organic perc, Melodic afro, Tribal), Melodic Techno (Driving, Atmospheric, Peak time), Bass House (Heavy drop, Wonky bass, Festival). Style names are style references only.

## Start the app

Double-click **index.html**. It opens in your browser and works offline: no install, no account, no internet.

(Or, in this folder: `python3 -m http.server` and open http://localhost:8000.)

## Use it

1. **GENRE** and **STYLE**: choosing a style loads its BPM, key and scale.
2. **BPM** (60-200), **KEY**, **SCALE**: change them if you like.
3. **CLIP MAPPING**: on = all starter tracks; off = markers + the `BP | Sections` lane only.
4. **BUILD** draws the arrangement preview.
5. **EXPORT FOR FL STUDIO** downloads `Blueprint_FL_<Genre>_<Style>.mid` and `..._arrangement.txt` (a bar map). Your browser may ask once to allow two downloads.

## Open it in FL Studio

1. **Export:** open `index.html`, pick a genre and style, press BUILD, then EXPORT FOR FL STUDIO. Save the `.mid` (and the `.txt`).
2. **Import:** in FL Studio, use **File > Import > MIDI file...** and choose the `.mid` (or drag the `.mid` from Finder onto the empty FL Studio desktop background, not onto the Playlist). In the import dialog tick **Start new project** and **Create one channel per track**, leave **Realign events** unticked so empty bars at the start stay, then Accept.
3. **Check:** the project tempo matches the chosen BPM; the Channel Rack shows channels named `BP | Sections`, `BP | Kick`, `BP | Sub Bass`, ...; open the Playlist (Song mode) and see whether named time markers (Intro, Groove, ...) appear along the top. If the imported patterns are not yet in the Playlist, place them there. If no markers appear, use the `_arrangement.txt` bar map to add them (Playlist: Alt+T adds a marker at the playhead; right-click it to rename).

## Command line (optional, needs Node.js)

```
node cli.js --list
node cli.js --genre "Tech House" --style "John Summit style" --out ./out
node cli.js --genre "UKG" --style "Bassline" --bpm 138 --key G --scale Minor --no-mapping --out ./out
```

`samples/` has one ready-made export per genre.
