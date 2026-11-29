/* =====================================================================
   Export all classified assets as a Word-compatible classification
   report (.doc).
   ===================================================================== */

const REPORT_CSS = `
  body { font-family: Calibri, Arial, sans-serif; color: #1a1a1a; font-size: 11pt; }
  h1 { color: #1F3864; font-size: 22pt; margin-bottom: 4pt; }
  h2 { color: #1F3864; font-size: 15pt; margin-top: 22pt; border-bottom: 2pt solid #1F3864; padding-bottom: 4pt; }
  .cover { text-align: center; margin-top: 90pt; }
  .cover .company { font-size: 16pt; font-weight: bold; color: #1F3864; letter-spacing: 1pt; }
  .cover .tagline { font-size: 11pt; color: #595959; font-style: italic; margin-bottom: 40pt; }
  .cover .title { font-size: 24pt; font-weight: bold; color: #1F3864; }
  table.report-table { border-collapse: collapse; width: 100%; margin: 8pt 0 14pt 0; }
  table.report-table th { background: #1F3864; color: white; padding: 6pt 8pt; font-size: 8.5pt; text-align: left; }
  table.report-table td { border: 1pt solid #cccccc; padding: 6pt 8pt; font-size: 8.5pt; }
  .kpi-box { display: inline-block; border: 1pt solid #cccccc; padding: 8pt 14pt; margin: 4pt 8pt 4pt 0; text-align: center; }
  .kpi-box .val { font-size: 16pt; font-weight: bold; color: #1F3864; }
  .kpi-box .lbl { font-size: 8.5pt; color: #595959; text-transform: uppercase; }
  .page-break { page-break-before: always; }
  .note { font-size: 9.5pt; color: #595959; font-style: italic; }
`;

function exportClassificationReport() {
  // Highest-consequence first: by tier, then Purdue level, then name
  const tierOrder = { "1": 0, "2": 1, "3": 2, "4": 3, "na": 4 };
  const levelOrder = { "0": 0, "1": 1, "2": 2, "3": 3, "3.5": 4, "4/5": 5 };
  const assets = Object.values(portfolio.assets).filter(a => a.classifiedAt)
    .sort((a, b) => (tierOrder[a.criticalityTier] - tierOrder[b.criticalityTier]) ||
      (levelOrder[a.purdueTree.level] - levelOrder[b.purdueTree.level]) ||
      a.name.localeCompare(b.name, undefined, { numeric: true }));
  if (!assets.length) { alert("Classify at least one asset before exporting a report."); return; }

  const dateStr = new Date().toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
  const tier1Count = assets.filter(a => a.criticalityTier === "1").length;
  const bySlt = {};
  assets.forEach(a => { if (a.slt !== null) bySlt[a.slt] = (bySlt[a.slt] || 0) + 1; });
  const pendingCount = Object.values(portfolio.assets).filter(a => !a.classifiedAt && a.name).length;

  // Zone view: IEC 62443 targets apply per zone; a zone's target is the highest of its assets
  const zones = {};
  assets.forEach(a => {
    const z = segmentationZoneFor(a.purdueTree.level, a.isSafetyRelevant);
    if (!z) return;
    const g = zones[z] = zones[z] || { count: 0, tier1: 0, maxSlt: 0 };
    g.count++; if (a.criticalityTier === "1") g.tier1++;
    if (a.slt) g.maxSlt = Math.max(g.maxSlt, a.slt);
  });
  const zoneRows = ["SIS", "L1", "L2", "L3", "DMZ", "ENT"].filter(z => zones[z]).map(z => `
    <tr><td>${esc(SEGMENTATION_ZONES[z])}</td><td>${zones[z].count}</td><td>${zones[z].tier1}</td>
    <td>${zones[z].maxSlt ? "SL " + zones[z].maxSlt : "N/A"}</td></tr>`).join("");

  const rows = assets.map(a => `
    <tr>
      <td>${esc(a.name)}</td>
      <td>${esc(a.description)}</td>
      <td>${esc(PURDUE_LEVELS[a.purdueTree.level].label)}</td>
      <td>${esc(CRITICALITY_TIERS[a.criticalityTier].label)}</td>
      <td>${a.slt !== null ? "SL " + a.slt : "N/A"}</td>
      <td>${a.isSafetyRelevant ? "Yes" : "No"}</td>
      <td>${new Date(a.classifiedAt).toLocaleDateString()}</td>
    </tr>`).join("");

  const detailSections = assets.map(a => `
    <div class="page-break"></div>
    <h2>${esc(a.name || "(unnamed asset)")}</h2>
    <p><strong>Description:</strong> ${esc(a.description) || "—"}</p>
    <p><strong>Make/Model:</strong> ${esc(a.makeModel) || "—"} &nbsp; <strong>Network Address:</strong> ${esc(a.networkAddress) || "—"} &nbsp; <strong>Owner:</strong> ${esc(a.functionalOwner) || "—"}</p>
    <table class="report-table">
      <tr><th>Purdue Level</th><th>Criticality Tier</th><th>Recommended Zone SL-T</th><th>Safety-Relevant</th><th>Suggested Zone</th></tr>
      <tr><td>${esc(PURDUE_LEVELS[a.purdueTree.level].label)}</td><td>${esc(CRITICALITY_TIERS[a.criticalityTier].label)}</td>
      <td>${a.slt !== null ? "SL " + a.slt : "N/A"}</td><td>${a.isSafetyRelevant ? "Yes" : "No"}</td>
      <td>${esc(SEGMENTATION_ZONES[segmentationZoneFor(a.purdueTree.level, a.isSafetyRelevant)] || "—")}</td></tr>
    </table>
    <p class="note">References: ${esc(PURDUE_LEVELS[a.purdueTree.level].sectionRef)} (Purdue Level) · ${esc(CRITICALITY_TIERS[a.criticalityTier].sectionRef)} (Criticality Tier)${a.slt !== null ? " · " + esc(SECURITY_LEVELS[a.slt].sectionRef) + " (SL-T)" : ""}</p>
    <p><strong>Classification rationale:</strong></p>
    <ul>${a.purdueTree.path.map(s => `<li>${esc(s.question)} → ${s.answer.toUpperCase()}</li>`).join("")}
    ${a.purdueTree.level !== "4/5" ? `<li>Safety-relevant / SIS-adjacent? → ${a.isSafetyRelevant ? "YES" : "NO"}</li>` : ""}
    ${a.externallyExposed !== null ? `<li>Externally exposed? → ${a.externallyExposed ? "YES" : "NO"}</li>` : ""}
    ${a.publicConsequence !== null ? `<li>Beyond-facility consequence potential? → ${a.publicConsequence ? "YES" : "NO"}</li>` : ""}
    </ul>
  `).join("");

  const html = `
  <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
  <head><meta charset="utf-8"><title>Purdue Level Classification Report</title>
  <!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View></w:WordDocument></xml><![endif]-->
  <style>${REPORT_CSS}</style></head>
  <body>
    <div class="cover">
      <div class="company">SALE FISH MARKETING AND CONSULTING</div>
      <div class="tagline">OT Cybersecurity Practice</div>
      <div class="title">Purdue Level / Criticality<br/>Classification Report</div>
      <p style="margin-top:30pt; font-size:12pt;">${assets.length} Assets Classified</p>
      <p style="font-size:11pt; color:#595959;">${esc(dateStr)}</p>
    </div>

    <div class="page-break"></div>
    <h1>Summary</h1>
    <div style="margin:10pt 0 14pt 0;">
      <div class="kpi-box"><div class="val">${assets.length}</div><div class="lbl">Assets Classified</div></div>
      <div class="kpi-box"><div class="val">${tier1Count}</div><div class="lbl">Tier 1 (Highest)</div></div>
      <div class="kpi-box"><div class="val">${Object.keys(bySlt).sort().map(k => `SL${k}:${bySlt[k]}`).join(" ") || "—"}</div><div class="lbl">SL-T Distribution</div></div>
    </div>
    ${pendingCount ? `<p class="note">${pendingCount} more asset(s) are on the list but not yet classified, and are not included in this report.</p>` : ""}

    <table class="report-table">
      <tr><th>Asset</th><th>Description</th><th>Purdue Level</th><th>Criticality Tier</th><th>Zone SL-T</th><th>Safety-Relevant</th><th>Classified</th></tr>
      ${rows}
    </table>

    <h2>Suggested Zones</h2>
    <p>IEC 62443-3-2 sets Security Level Targets for zones, not single devices. Grouping the assets by suggested zone, each zone's starting target is the highest target among its assets. These zone names match the OT Segmentation Checker, and <strong>Export Zone Rules</strong> produces the matching rule lines.</p>
    <table class="report-table">
      <tr><th>Suggested Zone</th><th>Assets</th><th>Tier 1 Assets</th><th>Recommended Zone SL-T</th></tr>
      ${zoneRows}
    </table>

    ${detailSections}

    <div class="page-break"></div>
    <h1>Methodology Note</h1>
    <p>This report was generated by the Sale Fish Marketing and Consulting Purdue Level / Criticality Classifier, digitizing the asset classification logic from the companion OT Cybersecurity Technical Reference document (Section 1.1.2 Purdue-level decision aid, Section 4.2 criticality tiering, Section 2.1.1 Security Level targets). Recommended Security Level Targets are a starting-point recommendation for the zone that contains each asset — final assignment should go through your organization's full IEC 62443-3-2 risk-based zone/conduit assessment process.</p>
    <p class="note">Classification logic v${LOGIC_VERSION} (${LOGIC_DATE})</p>
  </body></html>`;

  const blob = new Blob(["\ufeff", html], { type: "application/msword" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = `Purdue_Classification_Report_${new Date().toISOString().slice(0,10)}.doc`;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
