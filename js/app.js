/* =====================================================================
   Purdue Level / Criticality Classifier — Application Logic
   Sale Fish Marketing and Consulting
   ===================================================================== */

const STORAGE_KEY = "otPurdueClassifier_v1";

const portfolio = { assets: {}, activeId: null };
let currentTreeNodeId = null;
let currentStep = "purdue_tree"; // purdue_tree -> safety_question -> exposure_question -> public_consequence_question(if tier1) -> result
let editingExistingClassification = false;
let dashboardFilterText = "";

function newAsset() {
  const id = "asset_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
  return {
    id, name: "", description: "", makeModel: "", networkAddress: "", functionalOwner: "",
    classifiedAt: null,
    purdueTree: { path: [], level: null },
    isSafetyRelevant: null,
    criticalityTier: null,
    externallyExposed: null,
    publicConsequence: null,
    slt: null,
  };
}

function savePortfolio() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(portfolio)); } catch (e) {}
}
function loadPortfolio() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      portfolio.assets = parsed.assets || {};
      portfolio.activeId = parsed.activeId || null;
    }
  } catch (e) {}
}
function activeAsset() { return portfolio.assets[portfolio.activeId]; }

/* ---------------- Screen navigation ---------------- */
function showScreen(name) {
  document.querySelectorAll(".screen").forEach(el => el.classList.remove("active"));
  document.getElementById("screen-" + name).classList.add("active");
}

/* ================= DASHBOARD ================= */
function renderDashboard() {
  const tbody = document.getElementById("dashboard-table-body");
  tbody.innerHTML = "";
  let ids = Object.keys(portfolio.assets)
    .filter(id => portfolio.assets[id].classifiedAt)
    .sort((a, b) => new Date(portfolio.assets[b].classifiedAt) - new Date(portfolio.assets[a].classifiedAt));

  if (dashboardFilterText.trim()) {
    const q = dashboardFilterText.trim().toLowerCase();
    ids = ids.filter(id => {
      const a = portfolio.assets[id];
      return (a.name || "").toLowerCase().includes(q) || (a.description || "").toLowerCase().includes(q);
    });
  }

  ids.forEach(id => {
    const a = portfolio.assets[id];
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${esc(a.name || "(unnamed asset)")}</td>
      <td>${esc(PURDUE_LEVELS[a.purdueTree.level].label.split("—")[0].trim())}</td>
      <td><span class="risk-badge tier${a.criticalityTier}">${esc(CRITICALITY_TIERS[a.criticalityTier].label)}</span></td>
      <td>${a.slt !== null ? "SL " + a.slt : "—"}</td>
      <td>${a.isSafetyRelevant ? "Yes" : "No"}</td>
      <td>${new Date(a.classifiedAt).toLocaleDateString()}</td>
      <td style="white-space:nowrap;">
        <button class="btn btn-ghost btn-sm" data-action="view" data-id="${id}">View</button>
        <button class="btn btn-ghost btn-sm" data-action="delete" data-id="${id}">Delete</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
  const totalClassified = Object.values(portfolio.assets).filter(a => a.classifiedAt).length;
  const emptyNote = document.getElementById("dashboard-empty-note");
  if (!totalClassified) {
    emptyNote.style.display = "block";
    emptyNote.textContent = "No assets classified yet. Click \"+ Classify New Asset\" to begin.";
  } else if (dashboardFilterText.trim() && !ids.length) {
    emptyNote.style.display = "block";
    emptyNote.textContent = "No classified assets match this filter.";
  } else {
    emptyNote.style.display = "none";
  }

  tbody.querySelectorAll('[data-action="view"]').forEach(btn => btn.addEventListener("click", () => viewAsset(btn.dataset.id)));
  tbody.querySelectorAll('[data-action="delete"]').forEach(btn => btn.addEventListener("click", () => deleteAsset(btn.dataset.id)));

  renderSummaryMetrics(Object.values(portfolio.assets).filter(a => a.classifiedAt));
}

function nameAlreadyClassified(name, excludeId) {
  const n = name.trim().toLowerCase();
  if (!n) return false;
  return Object.values(portfolio.assets).some(a =>
    a.id !== excludeId && a.classifiedAt && (a.name || "").trim().toLowerCase() === n);
}

function renderSummaryMetrics(assets) {
  const el = document.getElementById("summary-metrics");
  if (!assets.length) { el.innerHTML = ""; return; }
  const tier1Count = assets.filter(a => a.criticalityTier === "1").length;
  const bySlt = {};
  assets.forEach(a => { if (a.slt !== null) bySlt[a.slt] = (bySlt[a.slt] || 0) + 1; });
  const sltSummary = Object.keys(bySlt).sort().map(k => `SL${k}: ${bySlt[k]}`).join(" · ") || "—";

  el.innerHTML = `
    <div class="panel">
      <div class="panel-header"><div><span class="panel-eyebrow">Inventory Summary</span><h2>Across All Classified Assets (${assets.length})</h2></div></div>
      <div class="kpi-row">
        <div class="kpi-card"><div class="kpi-label">Total Classified</div><div class="kpi-value cyan">${assets.length}</div></div>
        <div class="kpi-card"><div class="kpi-label">Tier 1 (Highest)</div><div class="kpi-value cyan">${tier1Count}</div></div>
        <div class="kpi-card"><div class="kpi-label">SL-T Distribution</div><div class="kpi-value" style="font-size:14px;">${sltSummary}</div></div>
      </div>
    </div>
  `;
}

function viewAsset(id) {
  portfolio.activeId = id;
  savePortfolio();
  currentStep = "result";
  showScreen("workspace");
  renderResult();
}

function deleteAsset(id) {
  if (!confirm("Delete this classified asset record permanently?")) return;
  delete portfolio.assets[id];
  if (portfolio.activeId === id) portfolio.activeId = null;
  savePortfolio();
  renderDashboard();
}

/* ================= INTAKE ================= */
function openNewAssetIntake() {
  editingExistingClassification = false;
  const a = newAsset();
  portfolio.assets[a.id] = a;
  portfolio.activeId = a.id;
  savePortfolio();
  document.getElementById("input-asset-name").value = "";
  document.getElementById("input-asset-desc").value = "";
  document.getElementById("input-asset-makemodel").value = "";
  document.getElementById("input-asset-network").value = "";
  document.getElementById("input-asset-owner").value = "";
  document.getElementById("intake-title").textContent = "Asset Details";
  document.getElementById("btn-intake-start").textContent = "Begin Classification \u2192";
  showScreen("intake");
}

function openEditDetails() {
  editingExistingClassification = true;
  const a = activeAsset();
  document.getElementById("input-asset-name").value = a.name;
  document.getElementById("input-asset-desc").value = a.description;
  document.getElementById("input-asset-makemodel").value = a.makeModel;
  document.getElementById("input-asset-network").value = a.networkAddress;
  document.getElementById("input-asset-owner").value = a.functionalOwner;
  document.getElementById("intake-title").textContent = "Edit Asset Details";
  document.getElementById("btn-intake-start").textContent = "Save Changes";
  showScreen("intake");
}

function intakeCancel() {
  if (editingExistingClassification) {
    showScreen("workspace");
    currentStep = "result";
    renderWorkspace();
  } else {
    showScreen("dashboard");
    renderDashboard();
  }
}

function commitIntakeAndClassify() {
  const a = activeAsset();
  const newName = document.getElementById("input-asset-name").value.trim();

  if (nameAlreadyClassified(newName, a.id)) {
    const proceed = confirm(`An asset named "${newName}" is already classified. Continue with this name anyway? (You can rename it to avoid a duplicate entry in your inventory export.)`);
    if (!proceed) return;
  }

  a.name = newName;
  a.description = document.getElementById("input-asset-desc").value.trim();
  a.makeModel = document.getElementById("input-asset-makemodel").value.trim();
  a.networkAddress = document.getElementById("input-asset-network").value.trim();
  a.functionalOwner = document.getElementById("input-asset-owner").value.trim();
  savePortfolio();

  if (editingExistingClassification) {
    editingExistingClassification = false;
    showScreen("workspace");
    currentStep = "result";
    renderWorkspace();
    return;
  }

  currentTreeNodeId = PURDUE_TREE.start;
  currentStep = "purdue_tree";
  showScreen("workspace");
  renderWorkspace();
}

/* ================= WORKSPACE ================= */
function renderWorkspace() {
  const a = activeAsset();
  document.getElementById("ws-title").textContent = a.name || "(unnamed asset)";
  document.getElementById("ws-desc").textContent = a.description || "";

  if (currentStep === "purdue_tree") renderPurdueTreeStep();
  else if (currentStep === "safety_question") renderSafetyQuestionStep();
  else if (currentStep === "exposure_question") renderExposureQuestionStep();
  else if (currentStep === "public_consequence_question") renderPublicConsequenceStep();
  else if (currentStep === "result") renderResult();
}

/* ---------------- Step 1: Purdue Level Tree ---------------- */
function renderPurdueTreeStep() {
  const container = document.getElementById("workspace-container");
  container.innerHTML = "";

  const nodeId = currentTreeNodeId || PURDUE_TREE.start;
  currentTreeNodeId = nodeId;
  const node = PURDUE_TREE.nodes[nodeId];

  const progress = document.createElement("div");
  progress.className = "tree-progress";
  const stepIndex = ["q1_senses", "q2_controllogic", "q3_hmi", "q4_plantwide", "q5_broker"].indexOf(nodeId);
  for (let i = 0; i < 5; i++) {
    const dot = document.createElement("div");
    dot.className = "dot" + (i < stepIndex ? " done" : "");
    progress.appendChild(dot);
  }
  container.appendChild(progress);

  const qDiv = document.createElement("div");
  qDiv.className = "tree-question";
  qDiv.innerHTML = `
    <span class="panel-eyebrow">Step 1 of 3 — Purdue Level</span>
    <h2>${esc(node.question)}</h2>
    <div class="help">${esc(node.help)}</div>
    <div class="tree-choice-row">
      <button class="tree-choice-btn yes" data-answer="yes">YES</button>
      <button class="tree-choice-btn no" data-answer="no">NO</button>
    </div>
  `;
  container.appendChild(qDiv);

  qDiv.querySelectorAll(".tree-choice-btn").forEach(btn => {
    btn.addEventListener("click", () => answerPurdueQuestion(nodeId, btn.dataset.answer));
  });
}

function answerPurdueQuestion(nodeId, answer) {
  const a = activeAsset();
  const node = PURDUE_TREE.nodes[nodeId];
  const branch = node[answer];
  a.purdueTree.path.push({ nodeId, question: node.question, answer });

  if (branch.level !== undefined) {
    a.purdueTree.level = branch.level;
    currentTreeNodeId = null;
    savePortfolio();
    if (branch.level === "4/5") {
      // Not part of OT tiering scheme — skip straight to result
      a.isSafetyRelevant = false;
      a.criticalityTier = "na";
      a.slt = null;
      a.classifiedAt = new Date().toISOString();
      savePortfolio();
      currentStep = "result";
    } else {
      currentStep = "safety_question";
    }
  } else {
    currentTreeNodeId = branch.next;
    savePortfolio();
  }
  renderWorkspace();
}

/* ---------------- Step 2: Safety relevance ---------------- */
function renderSafetyQuestionStep() {
  const a = activeAsset();
  const container = document.getElementById("workspace-container");
  container.innerHTML = `
    <div class="tree-question">
      <span class="panel-eyebrow">Step 2 of 3 — Safety Relevance</span>
      <h2>Does this asset have a direct Safety Instrumented System (SIS) relationship, or could its compromise create a credible path to a safety, environmental, or life-safety consequence?</h2>
      <div class="help">This overrides the Purdue-level-based tier regardless of the level just determined — a Level 1 SIS controller and a Level 1 non-safety PLC are tiered very differently.</div>
      <div class="tree-choice-row">
        <button class="tree-choice-btn yes" data-answer="yes">YES</button>
        <button class="tree-choice-btn no" data-answer="no">NO</button>
      </div>
    </div>
  `;
  container.querySelectorAll(".tree-choice-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      a.isSafetyRelevant = btn.dataset.answer === "yes";
      a.criticalityTier = determineCriticalityTier(a.purdueTree.level, a.isSafetyRelevant);
      savePortfolio();
      currentStep = "exposure_question";
      renderWorkspace();
    });
  });
}

/* ---------------- Step 3: External exposure (for SL-T refinement) ---------------- */
function renderExposureQuestionStep() {
  const a = activeAsset();
  const container = document.getElementById("workspace-container");
  container.innerHTML = `
    <div class="tree-question">
      <span class="panel-eyebrow">Step 3 of 3 — Security Level Refinement</span>
      <h2>Is this asset reachable via an external network path — internet-facing remote access, cloud connectivity, or wireless — either directly or via a single conduit hop?</h2>
      <div class="help">Elevated exposure raises the recommended baseline Security Level Target by one.</div>
      <div class="tree-choice-row">
        <button class="tree-choice-btn yes" data-answer="yes">YES</button>
        <button class="tree-choice-btn no" data-answer="no">NO</button>
      </div>
    </div>
  `;
  container.querySelectorAll(".tree-choice-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      a.externallyExposed = btn.dataset.answer === "yes";
      savePortfolio();
      if (a.criticalityTier === "1") {
        currentStep = "public_consequence_question";
      } else {
        a.slt = determineSLT(a.criticalityTier, a.externallyExposed, false);
        a.classifiedAt = new Date().toISOString();
        savePortfolio();
        currentStep = "result";
      }
      renderWorkspace();
    });
  });
}

function renderPublicConsequenceStep() {
  const a = activeAsset();
  const container = document.getElementById("workspace-container");
  container.innerHTML = `
    <div class="tree-question">
      <span class="panel-eyebrow">Step 3 of 3 — Security Level Refinement (Tier 1)</span>
      <h2>Could compromise of this asset plausibly cause a consequence extending beyond the facility boundary — public safety, environmental release affecting the surrounding community, or multi-site cascading impact?</h2>
      <div class="help">For Tier 1 assets, this pushes the recommended Security Level Target to the maximum (SL 4).</div>
      <div class="tree-choice-row">
        <button class="tree-choice-btn yes" data-answer="yes">YES</button>
        <button class="tree-choice-btn no" data-answer="no">NO</button>
      </div>
    </div>
  `;
  container.querySelectorAll(".tree-choice-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      a.publicConsequence = btn.dataset.answer === "yes";
      a.slt = determineSLT(a.criticalityTier, a.externallyExposed, a.publicConsequence);
      a.classifiedAt = new Date().toISOString();
      savePortfolio();
      currentStep = "result";
      renderWorkspace();
    });
  });
}

/* ---------------- Result screen ---------------- */
function renderResult() {
  const a = activeAsset();
  const container = document.getElementById("workspace-container");
  container.innerHTML = "";

  const level = a.purdueTree.level;
  const tier = a.criticalityTier;

  const header = document.createElement("div");
  header.innerHTML = `<span class="panel-eyebrow">Classification Result</span><h2>${esc(a.name || "(unnamed asset)")}</h2>`;
  container.appendChild(header);

  const resultGrid = document.createElement("div");
  resultGrid.className = "result-grid";
  resultGrid.innerHTML = `
    <div class="result-card level">
      <div class="rc-label">Purdue Level</div>
      <div class="rc-value">${esc(PURDUE_LEVELS[level].label.split("—")[0].trim())}</div>
      <div class="rc-desc">${esc(PURDUE_LEVELS[level].description)}</div>
      <div class="rc-desc" style="margin-top:6px; font-family:var(--font-mono); color:var(--text-muted);">Ref: ${esc(PURDUE_LEVELS[level].sectionRef)}</div>
    </div>
    <div class="result-card tier${tier}">
      <div class="rc-label">Criticality Tier</div>
      <div class="rc-value">${esc(CRITICALITY_TIERS[tier].label)}</div>
      <div class="rc-desc">${esc(CRITICALITY_TIERS[tier].description)}</div>
      <div class="rc-desc" style="margin-top:6px; font-family:var(--font-mono); color:var(--text-muted);">Ref: ${esc(CRITICALITY_TIERS[tier].sectionRef)}</div>
    </div>
    <div class="result-card level">
      <div class="rc-label">Recommended SL-T</div>
      <div class="rc-value">${a.slt !== null ? "SL " + a.slt : "N/A"}</div>
      <div class="rc-desc">${a.slt !== null ? esc(SECURITY_LEVELS[a.slt].description) : "Not applicable outside the OT tiering scheme."}</div>
      <div class="rc-desc" style="margin-top:6px; font-family:var(--font-mono); color:var(--text-muted);">${a.slt !== null ? "Ref: " + esc(SECURITY_LEVELS[a.slt].sectionRef) : ""}</div>
    </div>
  `;
  container.appendChild(resultGrid);

  // Purdue level ladder visual
  const ladder = document.createElement("div");
  ladder.className = "ladder";
  ["4/5", "3.5", "3", "2", "1", "0"].forEach(lvl => {
    const rung = document.createElement("div");
    rung.className = "ladder-rung" + (lvl === level ? " active" : "");
    rung.textContent = PURDUE_LEVELS[lvl].label;
    ladder.appendChild(rung);
  });
  container.appendChild(ladder);

  if (level !== "4/5") {
    const rationale = document.createElement("div");
    rationale.style.marginTop = "10px";
    rationale.innerHTML = "<h3 style='font-size:13px; text-transform:uppercase; color:var(--text-muted);'>Classification Rationale</h3>";
    a.purdueTree.path.forEach(step => {
      const p = document.createElement("div");
      p.style.cssText = "font-size:13px; color:var(--text-secondary); margin-bottom:4px;";
      p.textContent = `${step.question} → ${step.answer.toUpperCase()}`;
      rationale.appendChild(p);
    });
    const safetyP = document.createElement("div");
    safetyP.style.cssText = "font-size:13px; color:var(--text-secondary); margin-bottom:4px;";
    safetyP.textContent = `Safety-relevant / SIS-adjacent? → ${a.isSafetyRelevant ? "YES" : "NO"}`;
    rationale.appendChild(safetyP);
    if (a.externallyExposed !== null) {
      const expP = document.createElement("div");
      expP.style.cssText = "font-size:13px; color:var(--text-secondary); margin-bottom:4px;";
      expP.textContent = `Externally exposed? → ${a.externallyExposed ? "YES" : "NO"}`;
      rationale.appendChild(expP);
    }
    if (a.publicConsequence !== null) {
      const pubP = document.createElement("div");
      pubP.style.cssText = "font-size:13px; color:var(--text-secondary); margin-bottom:4px;";
      pubP.textContent = `Beyond-facility consequence potential? → ${a.publicConsequence ? "YES" : "NO"}`;
      rationale.appendChild(pubP);
    }
    container.appendChild(rationale);
  }

  const note = document.createElement("div");
  note.className = "note-box";
  note.textContent = "This is a starting-point recommendation. Final Security Level Target assignment should go through your organization's full IEC 62443-3-2 risk-based zone/conduit assessment process — this tool gives you a defensible first pass, not a final determination.";
  container.appendChild(note);

  if (level !== "4/5") {
    const dupSection = document.createElement("div");
    dupSection.className = "panel";
    dupSection.style.marginTop = "16px";
    dupSection.innerHTML = `
      <span class="panel-eyebrow">Fleet Classification</span>
      <h3 style="margin-top:4px;">Apply This Same Classification to Additional Assets</h3>
      <p style="color:var(--text-secondary); font-size:13px;">For identical or functionally equivalent assets (e.g., a fleet of matching PLCs). Enter names separated by commas.</p>
      <div style="display:flex; gap:10px; margin-top:10px;">
        <input type="text" id="input-duplicate-names" placeholder="e.g., Line-4-PLC-04, Line-5-PLC-04, Line-6-PLC-04" style="flex:1; font-family:var(--font-body); font-size:14px; color:var(--text-primary); background:var(--bg-panel-raised); border:1.5px solid var(--border-subtle); border-radius:6px; padding:10px 12px;">
        <button class="btn btn-secondary" id="btn-duplicate-classification">Create Duplicates</button>
      </div>
    `;
    container.appendChild(dupSection);
    dupSection.querySelector("#btn-duplicate-classification").addEventListener("click", () => duplicateClassification(a));
  }

  const btnRow = document.createElement("div");
  btnRow.className = "btn-row split";
  btnRow.innerHTML = `
    <button class="btn btn-secondary" id="btn-edit-asset-details">Edit Asset Details</button>
    <div style="display:flex; gap:10px;">
      <button class="btn btn-secondary" id="btn-reclassify">Reclassify This Asset</button>
      <button class="btn btn-primary" id="btn-done">Save &amp; Return to Inventory</button>
    </div>
  `;
  container.appendChild(btnRow);

  document.getElementById("btn-edit-asset-details").addEventListener("click", openEditDetails);

  document.getElementById("btn-reclassify").addEventListener("click", () => {
    if (confirm("Restart classification for this asset? Prior answers will be replaced.")) {
      a.purdueTree = { path: [], level: null };
      a.isSafetyRelevant = null; a.criticalityTier = null;
      a.externallyExposed = null; a.publicConsequence = null; a.slt = null;
      a.classifiedAt = null; // not "classified" again until the tree fully resolves — prevents a stale/crashed dashboard row if abandoned mid-reclassify
      currentTreeNodeId = PURDUE_TREE.start;
      currentStep = "purdue_tree";
      savePortfolio();
      renderWorkspace();
    }
  });
  document.getElementById("btn-done").addEventListener("click", () => {
    showScreen("dashboard");
    renderDashboard();
  });
}

function duplicateClassification(sourceAsset) {
  const input = document.getElementById("input-duplicate-names");
  const names = input.value.split(",").map(n => n.trim()).filter(n => n.length);
  if (!names.length) { alert("Enter at least one asset name, separated by commas if more than one."); return; }

  const skipped = [];
  let createdCount = 0;
  names.forEach(name => {
    if (nameAlreadyClassified(name, null)) { skipped.push(name); return; }
    const dup = newAsset();
    dup.name = name;
    dup.description = sourceAsset.description;
    dup.makeModel = sourceAsset.makeModel;
    dup.networkAddress = ""; // network address is asset-specific — deliberately not copied
    dup.functionalOwner = sourceAsset.functionalOwner;
    dup.purdueTree = { path: sourceAsset.purdueTree.path.slice(), level: sourceAsset.purdueTree.level };
    dup.isSafetyRelevant = sourceAsset.isSafetyRelevant;
    dup.criticalityTier = sourceAsset.criticalityTier;
    dup.externallyExposed = sourceAsset.externallyExposed;
    dup.publicConsequence = sourceAsset.publicConsequence;
    dup.slt = sourceAsset.slt;
    dup.classifiedAt = new Date().toISOString();
    portfolio.assets[dup.id] = dup;
    createdCount++;
  });
  savePortfolio();
  input.value = "";
  let msg = `Created ${createdCount} duplicate classification(s).`;
  if (skipped.length) msg += ` Skipped (name already classified): ${skipped.join(", ")}.`;
  alert(msg);
}

/* ================= EXPORT / IMPORT ================= */
function exportCSV() {
  const rows = [["Asset Tag/Name", "Description", "Make/Model", "Network Address", "Functional Owner",
    "Purdue Level", "Criticality Tier", "Recommended SL-T", "Safety-Relevant (Y/N)", "Discovery Method", "Classified Date"]];
  Object.values(portfolio.assets).filter(a => a.classifiedAt).forEach(a => {
    rows.push([
      a.name, a.description, a.makeModel, a.networkAddress, a.functionalOwner,
      PURDUE_LEVELS[a.purdueTree.level].label, CRITICALITY_TIERS[a.criticalityTier].label,
      a.slt !== null ? "SL " + a.slt : "N/A", a.isSafetyRelevant ? "Y" : "N",
      "Purdue/Criticality Classifier tool", new Date(a.classifiedAt).toISOString().slice(0, 10),
    ]);
  });
  const csv = rows.map(row => row.map(csvEscape).join(",")).join("\r\n");
  downloadBlob(csv, "text/csv", `Purdue_Classification_Export_${new Date().toISOString().slice(0,10)}.csv`);
}
function csvEscape(val) {
  const s = String(val ?? "");
  if (/[",\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
  return s;
}
function exportAllJSON() {
  downloadBlob(JSON.stringify(portfolio, null, 2), "application/json", `Purdue_Classifier_AllAssets_${new Date().toISOString().slice(0,10)}.json`);
}
function importJSONFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (data.assets) { Object.assign(portfolio.assets, data.assets); }
      else { alert("This file doesn't look like a valid classifier export."); return; }
      savePortfolio();
      renderDashboard();
      alert("Import complete.");
    } catch (e) { alert("Could not read this file as valid JSON: " + e.message); }
  };
  reader.readAsText(file);
}
function downloadBlob(content, mime, filename) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
function esc(str) {
  if (str === null || str === undefined) return "";
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/* ================= APP INIT ================= */
function initApp() {
  loadPortfolio();
  document.getElementById("version-tag").textContent = `Classification logic v${LOGIC_VERSION} (${LOGIC_DATE})`;
  renderDashboard();
  showScreen("dashboard");

  document.getElementById("btn-new-asset").addEventListener("click", openNewAssetIntake);
  document.getElementById("btn-intake-cancel").addEventListener("click", intakeCancel);
  document.getElementById("btn-intake-start").addEventListener("click", commitIntakeAndClassify);
  document.getElementById("btn-back-to-dashboard").addEventListener("click", () => { showScreen("dashboard"); renderDashboard(); });
  document.getElementById("input-dashboard-filter").addEventListener("input", (e) => {
    dashboardFilterText = e.target.value;
    renderDashboard();
  });

  document.getElementById("btn-export-csv").addEventListener("click", exportCSV);
  document.getElementById("btn-export-report").addEventListener("click", exportClassificationReport);
  document.getElementById("btn-export-all-json").addEventListener("click", exportAllJSON);
  document.getElementById("btn-import-json").addEventListener("click", () => document.getElementById("file-import").click());
  document.getElementById("file-import").addEventListener("change", (e) => {
    if (e.target.files[0]) importJSONFile(e.target.files[0]);
    e.target.value = "";
  });
}

document.addEventListener("DOMContentLoaded", initApp);
