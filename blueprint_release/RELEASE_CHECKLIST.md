# Blueprint $15 release: what must happen before selling

Status on 2026-12-21: **not ready to sell.** The device has never been opened in Ableton Live. The Payhip page is ready but has no product code yet, and nothing has been published.

## 1. Ableton device: must fix / verify (needs a Mac with Live + Max for Live)

| # | Item | Status | Blocker? |
|---|------|--------|----------|
| 1 | **Opens in Live without errors.** Drag `blueprint/dist/TokenWise_Blueprint.amxd` (with `blueprint.js` beside it) onto a MIDI track in Live 12, open the Max window (right-click the device title bar), check there are no red errors. Repeat in Live 11. | Never tested | **Yes** |
| 2 | **BUILD creates named locators and coloured clips.** Blank Set, BUILD with Clip Mapping on: 10 named locators at the right bars, `Blueprint \| Sections` clips, 9 `BP \|` tracks with named, coloured clips. Then Clip Mapping off, BUILD again (nothing duplicated), Cmd-Z (whole build undone), CLEAR twice. Full list: `blueprint/BUILD_NOTES.md` > "Needs checking in Live". Riskiest points: locator creation via `set_or_delete_cue`, Live 11 clip route (`duplicate_clip_to_arrangement` id argument), `begin_undo_step` on Live 11. | Never tested | **Yes** |
| 3 | **Freeze the device.** Yes, freeze it. Unfrozen, it only works while `blueprint.js` sits in the same folder, so buyers who move only the .amxd get a broken device and email you. Freezing (Max editor > Freeze Device > Save) embeds `blueprint.js` into one self-contained `.amxd`. Can't be done without Live + Max, so it wasn't done here. After freezing: copy the frozen file over `blueprint/dist/TokenWise_Blueprint.amxd`, test it from a different folder with no `blueprint.js` nearby, run `FROZEN=1 tools/make_package.sh`, and delete the `blueprint.js` lines from `package/README.txt`. | Not done | Strongly recommended |
| 4 | **Package complete?** `out/TokenWise_Blueprint.zip` holds the device, `blueprint.js` (templates built in, so the JSON isn't needed) and `README.txt` (requirements, install, use, troubleshooting, license line). Missing: a **support contact** (add a TokenWise email to README.txt and the page) and optionally a version number. | Prepared | Add contact |
| 5 | **The device is already public.** `pablocasare/tokenwise-kits` is a public GitHub repo and `blueprint/dist/` (the working unfrozen device) is pushed on branch `claude/new-session-34914c`. Anyone can download it free. Before selling: make the repo private, or move `blueprint/` to a private repo and remove it from this one (history included). | Open | **Yes** |
| 6 | Optional: the style names reference real artists ("Dom Dolla style" ...). The page says they describe arrangement approaches only; consider whether you're comfortable selling with those names. | Your call | No |

## 2. Checkout: still needed

Checkout moved to **Payhip** (handles EU/UK VAT, hosts the file, emails the link). See `DEPLOY_NOTES.md`: Payhip account named TokenWise, connect a TokenWise PayPal Business account, upload the zip, put the product code in the page, one test purchase with a 100% coupon, then publish.
