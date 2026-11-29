# Purdue Level / Criticality Classifier

**[Open the live tool →](https://tjackson8817.github.io/OT-Purdue-Criticality-Classifier/)** · Version 1.1 (November 2026)

A free, web-based click-through tool that classifies an OT asset's Purdue level, criticality tier, and recommended IEC 62443 zone Security Level Target — feeding directly into asset inventory and segmentation work. No build step, no backend, and no network data needed: it works from what you know about each asset, so you can use it in an interview before any scanning is allowed.

Part of the Sale Fish OT tools: import an asset list from [OT Asset Inventory](https://github.com/tjackson8817/OT-Asset-Inventory), and export zone rules to the [OT Segmentation Checker](https://github.com/tjackson8817/OT-Segmentation-Checker).

**Built by Sale Fish Marketing and Consulting.**

---

## What it does

- **Purdue Level classification** — digitizes the Figure 1.2 decision flowchart from the companion OT Cybersecurity Technical Reference document: five Yes/No questions determine whether an asset is Level 0 (Process), Level 1 (Basic Control), Level 2 (Area Supervisory), Level 3 (Site Operations), Level 3.5 (Industrial DMZ), or Level 4/5 (Business/Enterprise, outside the OT tiering scheme).
- **Criticality tiering** — a follow-up safety-relevance question determines Tier 1-4 per the reference document's Section 4.2 methodology, with the SIS/safety-relevance override applied correctly regardless of Purdue level.
- **Recommended zone Security Level Target (SL-T)** — a starting-point IEC 62443 SL-T recommendation (SL 1-4), adjusted for external network exposure and, for Tier 1 assets, potential for beyond-facility consequence. IEC 62443-3-2 sets targets for zones, not single devices, so the result is the target for the zone that contains the asset; the report's **Suggested Zones** table takes the highest target in each zone.
- **Import an asset list (.csv)** — load the OT Asset Inventory's CSV output (or any CSV with a name or IP column) and every row appears on the Dashboard as "not yet classified", ready to work through. Roles from the Asset Inventory show as a hint on the first question.
- **Export zone rules for the OT Segmentation Checker** — every classified asset with an IP address becomes a zone rule line (`10.20.3.44 = L1 Basic Control`), grouped by zone with the recommended zone SL-T. Safety-relevant Level 0–2 assets go to the SIS zone.
- **Section-reference traceability** — every result and export cites the specific reference document section it's derived from (Section 1.1/1.1.2, Section 4.2, Section 2.1.1), tying this tool back to the fuller guidance the same way the companion Assessment Tool and IR Companion cite CTRL IDs.
- **A running asset inventory** — every classified asset is saved to a dashboard with a summary panel (total classified, Tier 1 count, SL-T distribution) and a live filter to search by name or description.
- **Fleet classification** — after classifying one asset, apply the identical classification to a batch of named duplicates in one step (e.g., a fleet of matching PLCs) rather than repeating the same five questions for every unit.
- **Edit asset details independently of classification** — fix a typo in the name or add a network address without redoing the classification tree; a separate "Reclassify" option exists specifically for when the classification itself needs to change.
- **Duplicate-name detection** — a warning (not a hard block) if you classify an asset under a name that's already in use, catching accidental double-entries before they land in an inventory export.
- **Four export formats**: zone rules for the Segmentation Checker (above), CSV (columns aligned to the reference document's Section 4.5 Asset Inventory Data Model, ready to paste into an inventory spreadsheet), a full Word classification report (.doc) with per-asset rationale and section references, and a JSON backup/import.
- **Works offline.** No external JS dependencies. The only outside request is for web fonts (Google Fonts); offline, it falls back to system fonts.
- **All data stays in your browser.** No server, no account, no analytics. Nothing you enter is sent anywhere.

## Quick start

Open the [live tool](https://tjackson8817.github.io/OT-Purdue-Criticality-Classifier/), or download the repo and open `index.html`. To try it with data, click **Import (.json)** and choose `samples/Purdue_Sample_Inventory_Import_Me.json` (13 assets from a sample chemical plant), or **Import Asset List (.csv)** with `samples/sample_asset_list.csv`.

Hosting: GitHub Pages, Settings → Pages → Deploy from branch `main`, folder `/ (root)`.

## Project structure

```
index.html              Main app shell (dashboard, intake, classification workspace)
css/style.css           Design system (same control-room theme as the other Sale Fish tools)
data/decision-logic.js  Purdue level tree, criticality tiering logic, SL-T recommendation logic
js/app.js               State management, navigation, classification flow, CSV/JSON export
js/export-doc.js        Generates the Word-compatible batch classification report
samples/                Sample inventory, exports, report and screenshots (see samples/README.md)
```

## Classification flow

1. **Purdue Level** (up to 5 questions): sense/actuate → control logic → HMI/SCADA/engineering workstation → plant-wide → DMZ broker. Engineering workstations serving a process area are Level 2, matching the Segmentation Checker; a single site-wide engineering server is Level 3. Assets resolving to Level 4/5 skip the remaining questions entirely, since they fall outside this tool's OT criticality scheme.
2. **Safety relevance** (skipped for Level 4/5): does this asset have a direct SIS relationship or a credible path to a safety/environmental/life-safety consequence? This overrides the Purdue-level-based tier regardless of level.
3. **Security Level refinement**: is the asset externally exposed (remote access, cloud, wireless)? For Tier 1 assets specifically, an additional question about beyond-facility consequence potential can push the recommendation to the maximum (SL 4).
4. **Result**: Purdue level, criticality tier, and recommended SL-T, with a full rationale trail and a Purdue-level "ladder" visual.

## On the SL-T recommendation

This tool's SL-T output is explicitly a **starting-point recommendation**, not a final determination — every result screen and export says so. Final Security Level Target assignment should go through your organization's full IEC 62443-3-2 risk-based zone/conduit assessment process. The tool's logic (base SL-T by tier, +1 for external exposure, override to SL 4 for Tier 1 assets with beyond-facility consequence potential) is a defensible, documented first pass designed to make that fuller assessment faster to start, not to replace it.

## What's new in v1.1 (November 2026)

- **Fixed:** clicking Reclassify and then going back to the Dashboard made the asset disappear. The previous result is now kept until the new classification is finished.
- **Fixed:** cancelling a new asset left hidden blank records that ended up in JSON backups.
- **Fixed:** one damaged record (for example from an imported backup) blanked the whole Dashboard. Records are now checked on load and import.
- **New:** Import Asset List (.csv), including the OT Asset Inventory's output, with "not yet classified" rows on the Dashboard.
- **New:** Export Zone Rules for the OT Segmentation Checker, a Suggested Zone column in the CSV, and a Suggested Zones table in the report.
- **Changed:** engineering workstations that serve a process area are now Level 2 (was Level 3), matching the Segmentation Checker.
- **Changed:** SL-T is labelled as a zone target, with a note on how to apply it to a zone.
- **Changed:** the external-exposure question now says that remote-access gateways and jump hosts count as exposed.
- CSV exports are protected against spreadsheet formula injection, and the report is sorted by tier and Purdue level.

## Extending the classification logic

Edit `data/decision-logic.js` to adjust the Purdue-level tree, tiering rules, or SL-T logic if your organization's criteria differ from the reference document's default methodology.

## License / attribution

Prepared by Sale Fish Marketing and Consulting. Adapt freely for your own use.
