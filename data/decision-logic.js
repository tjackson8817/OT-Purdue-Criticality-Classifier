/* =====================================================================
   Purdue Level / Criticality Classifier — Decision Logic
   Sale Fish Marketing and Consulting

   Digitizes Figure 1.2 (Purdue-level classification flowchart) and the
   Section 4.2 criticality tiering / Section 2.1.1 Security Level target
   logic from the companion OT Cybersecurity Technical Reference document.
   ===================================================================== */

const LOGIC_VERSION = "1.1.0";
const LOGIC_DATE = "2026-11-21";

/* ---------------- Purdue Level reference (Section 1.1) ---------------- */
const PURDUE_LEVELS = {
  "0": { label: "Level 0 — Process", sectionRef: "Section 1.1, 1.1.2", description: "Sensors, actuators, motors, valves, drives — the physical process itself. This is the layer where a cyber event becomes a physical event." },
  "1": { label: "Level 1 — Basic Control", sectionRef: "Section 1.1, 1.1.2", description: "PLCs, RTUs, DCS controllers, and Safety Instrumented Systems (SIS) that read Level 0 inputs and drive Level 0 outputs." },
  "2": { label: "Level 2 — Area Supervisory Control", sectionRef: "Section 1.1, 1.1.2", description: "HMIs, SCADA control servers and engineering workstations giving operators and engineers visibility and control over a process area; alarm management lives here." },
  "3": { label: "Level 3 — Site Operations", sectionRef: "Section 1.1, 1.1.2", description: "Plant-wide historians, MES, OPC servers, OT domain controllers and site-wide engineering or asset-management servers. The highest level still considered OT under most segmentation models." },
  "3.5": { label: "Level 3.5 — Industrial DMZ", sectionRef: "Section 1.1.1, 1.1.2", description: "Not part of the original Purdue model, but now considered mandatory practice — brokers all data flow between OT and business systems." },
  "4/5": { label: "Level 4/5 — Site Business / Enterprise", sectionRef: "Section 1.1", description: "Plant-level business systems and corporate IT — ERP, email, general internet access. Standard IT segmentation and controls apply; outside this tool's OT criticality tiering scheme." },
};

/* ---------------- Purdue Level decision tree (Figure 1.2) ---------------- */
const PURDUE_TREE = {
  start: "q1_senses",
  nodes: {
    q1_senses: {
      question: "Does this asset directly sense or actuate the physical process?",
      help: "Examples: a pressure sensor, a motor, a control valve, a variable-frequency drive.",
      yes: { level: "0" },
      no: { next: "q2_controllogic" },
    },
    q2_controllogic: {
      question: "Does this asset execute control logic (PLC / RTU / DCS / SIS) against that process I/O?",
      help: "It reads sensor inputs and drives actuator outputs according to programmed logic.",
      yes: { level: "1" },
      no: { next: "q3_hmi" },
    },
    q3_hmi: {
      question: "Is this asset an HMI, SCADA server or engineering workstation serving a process area?",
      help: "Gives operators or engineers visibility and control over one area. If a single engineering workstation or server serves the whole site, answer No here and Yes to the next question.",
      yes: { level: "2" },
      no: { next: "q4_plantwide" },
    },
    q4_plantwide: {
      question: "Is this asset plant-wide in scope — a historian, MES, OPC server, OT domain controller, or a site-wide engineering / asset-management server?",
      help: "Serves the whole site's operations, not a single process area.",
      yes: { level: "3" },
      no: { next: "q5_broker" },
    },
    q5_broker: {
      question: "Does this asset broker or relay data between OT and business systems (patch relay, jump host, historian mirror, reverse proxy)?",
      help: "Lives in the Industrial DMZ specifically to prevent direct OT/IT session traversal.",
      yes: { level: "3.5" },
      no: { level: "4/5" },
    },
  },
};

/* ---------------- Criticality Tiering (Section 4.2) ---------------- */
const CRITICALITY_TIERS = {
  "1": { label: "Tier 1 — Highest", sectionRef: "Section 4.2", description: "SIS and any asset whose compromise has a credible path to a safety, environmental, or life-safety consequence — regardless of Purdue level." },
  "2": { label: "Tier 2", sectionRef: "Section 4.2", description: "Level 0/1 controllers and Level 2 supervisory systems — affects process availability or product quality/integrity, no direct safety pathway." },
  "3": { label: "Tier 3", sectionRef: "Section 4.2", description: "Level 3 site operations systems — high consequence for the operation as a business (IP loss, engineering-access compromise), one step removed from directly manipulating the physical process." },
  "4": { label: "Tier 4", sectionRef: "Section 4.2", description: "Level 3.5 DMZ infrastructure and supporting systems — high value as an attack pivot point but not itself part of the control path." },
  "na": { label: "Not OT-Tiered", sectionRef: "Section 4.2", description: "Level 4/5 business/enterprise systems fall outside this OT criticality tiering scheme — standard IT segmentation and controls apply." },
};

function determineCriticalityTier(purdueLevel, isSafetyRelevant) {
  if (isSafetyRelevant) return "1";
  if (purdueLevel === "0" || purdueLevel === "1" || purdueLevel === "2") return "2";
  if (purdueLevel === "3") return "3";
  if (purdueLevel === "3.5") return "4";
  return "na"; // 4/5
}

/* ---------------- Security Level Target recommendation (Section 2.1.1) ---------------- */
const SECURITY_LEVELS = {
  1: { label: "SL 1", sectionRef: "Section 2.1.1", description: "Protection against unintentional or casual misuse/violation." },
  2: { label: "SL 2", sectionRef: "Section 2.1.1", description: "Protection against intentional misuse using simple means, low resources, generic skills, low motivation." },
  3: { label: "SL 3", sectionRef: "Section 2.1.1", description: "Protection against intentional attack using sophisticated means, moderate resources, IACS-specific skills, moderate motivation." },
  4: { label: "SL 4", sectionRef: "Section 2.1.1", description: "Protection against intentional attack using sophisticated means, extended resources, IACS-specific skills, high motivation (nation-state-class)." },
};

const TIER_BASE_SLT = { "1": 3, "2": 2, "3": 2, "4": 2, "na": null };

/* IEC 62443-3-2 assigns Security Level Targets to zones and conduits, not to
   individual devices. The per-asset result is the target for the zone that
   contains the asset; a zone's target is the highest of its assets' targets. */
const SLT_SCOPE_NOTE = "IEC 62443 sets Security Level Targets for zones, not single devices. This is the target for the zone that contains this asset; if a zone holds several assets, use the highest target among them.";

function determineSLT(tier, externallyExposed, publicConsequence) {
  if (tier === "na") return null;
  let slt = TIER_BASE_SLT[tier];
  if (externallyExposed) slt = Math.min(4, slt + 1);
  if (tier === "1" && publicConsequence) slt = 4;
  return slt;
}

/* ---------------- Mapping to OT Segmentation Checker zone levels ----------------
   The Segmentation Checker uses L1 (Level 0–1), L2, L3, DMZ, ENT and SIS. Safety-
   relevant Level 0–2 assets (SIS controllers, their field devices and the SIS
   engineering workstation) go to SIS; everything else follows its Purdue level. */
const SEGMENTATION_ZONES = {
  L1:  "L1 Basic Control",
  SIS: "SIS Safety Systems",
  L2:  "L2 Area Supervisory",
  L3:  "L3 Site Operations",
  DMZ: "DMZ Industrial DMZ",
  ENT: "ENT Enterprise",
};
function segmentationZoneFor(level, isSafetyRelevant) {
  if ((level === "0" || level === "1" || level === "2") && isSafetyRelevant) return "SIS";
  if (level === "0" || level === "1") return "L1";
  if (level === "2") return "L2";
  if (level === "3") return "L3";
  if (level === "3.5") return "DMZ";
  if (level === "4/5") return "ENT";
  return null;
}

/* Hints shown when an asset was imported from an OT Asset Inventory CSV. */
function purdueHintForRole(role) {
  const r = String(role || "").toLowerCase();
  if (!r) return null;
  if (r.includes("plc") || r.includes("rtu") || r.includes("field device")) return "usually Level 1 (or Level 0 for a field device that only senses or actuates)";
  if (r.includes("engineering workstation") || r.includes("hmi")) return "usually Level 2";
  if (r.includes("historian") || r.includes("mes") || r.includes("opc")) return "usually Level 3";
  if (r.includes("converged")) return "often Level 3, or Level 3.5 if it brokers OT/IT traffic";
  return null;
}

if (typeof module !== "undefined") {
  module.exports = { LOGIC_VERSION, LOGIC_DATE, PURDUE_LEVELS, PURDUE_TREE, CRITICALITY_TIERS, determineCriticalityTier, SECURITY_LEVELS, determineSLT, SLT_SCOPE_NOTE, SEGMENTATION_ZONES, segmentationZoneFor, purdueHintForRole };
}
