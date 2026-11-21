# Sample outputs

A fictional chemical plant with 13 assets, classified with Purdue Level / Criticality Classifier v1.1. The asset names, addresses and descriptions are made up.

| File | What it is |
|---|---|
| `Purdue_Sample_Inventory_Import_Me.json` | The 13 classified assets. In the tool, click **Import (.json)** and choose this file to load them. |
| `Purdue_Sample_Export.csv` | **Export CSV** output: one row per asset, including the suggested Segmentation Checker zone. |
| `Purdue_Sample_Report.doc` | **Export Report (.doc)** output. Word may warn that the format and extension don't match; click Yes to open it. |
| `Purdue_Sample_Report.pdf` | The same report as a PDF. |
| `Purdue_Sample_Zone_Rules.txt` | **Export Zone Rules** output. Paste it into the OT Segmentation Checker's Zone rules box. |
| `sample_asset_list.csv` | A small asset list to try **Import Asset List (.csv)**. |
| `Dashboard.png`, `Result_Screen.png`, `Question_Screen_with_Import_Hint.png` | Screenshots. |

## What the sample shows

- **The safety override:** a Level 0 tank level sensor and the SIS controller are both Tier 1 with SL 4, because both have a credible path to a consequence beyond the plant.
- **The SIS zone:** the SIS engineering workstation is Level 2, but because it's safety-relevant it goes to the SIS zone alongside the controller it programs.
- **Exposure:** the HMI on plant wireless and the vendor jump host are both raised one level, to SL 3.
- **A fleet:** Line-3/4/5 blending PLCs were classified once and copied. Each copy has its own description and address.
- **Enterprise systems:** the corporate ERP is Level 4/5, "Not OT-Tiered", with no SL-T.

Zones and their recommended targets (the highest target in each zone): SIS SL 4 · L1 SL 2 · L2 SL 3 · L3 SL 2 · DMZ SL 3.
