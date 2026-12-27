// Past-papers bank tests — Phase A: pastpapers 20 -> 500 MCQs
// (PPT-021..PPT-500) + Phase B: pastpapers_reworded 20 -> 500 MCQs
// (PPR-021..PPR-500, 1:1 reworded twins of PPT-021..PPT-500),
// Option 3 (owner decision 2026-11-24): multiple
// items per concept + textbook-map fill with an ACCURATE label.
// Plain node, no dependencies. Run: node scripts/test-pastpapers.mjs
// (exit 0 = all pass). Locks:
//  - 500 items, ID sequence complete (PPT-001..PPT-500), file order ==
//    ID order; first 20 legacy items byte-identical to the pre-merge
//    backup (no provenance field — absence = legacy paper item);
//  - new items: exact 28-key schema in the BRIEF order, all-6-fields
//    trilingual completeness, fixed fields (draft/unverified,
//    reviewedBy/reviewedAt null, explanationUrdu null, explanationEn
//    == explanation);
//  - provenance split: paper-concept 329 / textbook-topic 151 (S9 swap:
//    PP-GK-10 could not support an honest timeless item, so PPT-353 is
//    an extra textbook fill tb-gk-largest-hot-desert); second items:
//    exactly 32 concepts appear twice as paper items (29 pairs inside
//    the new items + 3 pairs whose first item is legacy: PP-ENG-13,
//    PP-ENG-14, PP-ISL-16); textbook conceptIds unique;
//  - human labels: every new item's pastPaperRef is exactly one of the
//    two (a) labels (349 original-paper + 151 textbook), byte-identical
//    strings; legacy 20 keep the original label;
//  - badge branches: topicBadge() classifies textbook FIRST (before
//    reworded) — the textbook label yields the textbook branch in en/ur/
//    roman, the original label yields the original branch, the reworded
//    label yields the reworded branch, null yields null;
//  - concept coverage vs the ledger: every new paper item's conceptId
//    exists in concept-ledger.json; every ledger concept available for
//    a first item is covered exactly once as a first item (except the 3
//    legacy-paired seconds, whose first is legacy);
//  - dedupe: normalized EN question text unique across all 500 new+legacy
//    items and against all other 15 banks (same-fact rewording is Phase
//    B's job, not Phase A's);
//  - correctIndex distribution on the 480 new items is balanced
//    (each index 100..140 — coordinator rotation N-PPT-1; the workers'
//    first drafts put 250/480 at index 0);
//  - manifest + content.json counts match the bank (500 / total 7520).
//  - Phase B (PPR): 500 items, ID sequence complete (PPR-001..PPR-500),
//    first 20 legacy byte-identical to the pre-merge backup; new items
//    are 1:1 twins of PPT-021..PPT-500 (same tested fact, same correct
//    answer, reworded question + explanation, same option set in a
//    different order, provenance/conceptId/sourceKind/syllabusClause/
//    source inherited verbatim); labels 349 paper-reworded + 151
//    textbook-reworded; correctIndex balanced on the 480 new items;
//  - manifest + content.json counts match both banks (500/500, total 8212).
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const readJson = (p) => JSON.parse(read(p));

let failures = 0;
function check(name, cond, detail = "") {
  if (cond) {
    console.log(`PASS  ${name}`);
  } else {
    failures += 1;
    console.log(`FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

const BANK = readJson("src/data/banks/pastpapers.json");
const LEGACY = JSON.parse(readFileSync("/home/hatch/workspace/pastpapers/pre-merge-pastpapers.json", "utf8"));
const NEW = BANK.slice(20);
const ORIG_LABEL = "Original practice question based on past-paper topics — not the actual paper";
const TB_LABEL = "Original practice question based on textbook topics — not from a past paper";
const NEW_KEYS = ["id", "question_ur", "question_roman", "options_ur", "options_roman", "explanation_ur", "explanation_roman", "post", "subject", "subjectKey", "topic", "question", "options", "correctIndex", "explanation", "explanationEn", "explanationUrdu", "difficulty", "pastPaperRef", "verified", "source", "reviewStatus", "reviewedBy", "reviewedAt", "provenance", "conceptId", "sourceKind", "syllabusClause"];

// ---------- §1 counts + order + legacy prefix ----------
check("PPT bank 606 items (Phase C +106)", BANK.length === 606, `got ${BANK.length}`);
check(
  "PPT ID sequence complete PPT-001..PPT-606 in file order",
  BANK.every((q, i) => q.id === `PPT-${String(i + 1).padStart(3, "0")}`),
);
check(
  "PPT first 20 legacy items byte-identical to pre-merge backup (no provenance)",
  JSON.stringify(BANK.slice(0, 20)) === JSON.stringify(LEGACY) &&
    BANK.slice(0, 20).every((q) => !("provenance" in q)),
);
check(
  "PPT legacy 20 all carry the exact original label",
  BANK.slice(0, 20).every((q) => q.pastPaperRef === ORIG_LABEL),
);

// ---------- §2 new-item schema + fixed fields ----------
check(
  "PPT new items: exact 28-key schema in BRIEF order",
  NEW.every((q) => JSON.stringify(Object.keys(q)) === JSON.stringify(NEW_KEYS)),
  NEW.filter((q) => JSON.stringify(Object.keys(q)) !== JSON.stringify(NEW_KEYS)).map((q) => q.id).slice(0, 5).join(","),
);
check(
  "PPT new items: trilingual triples complete (non-empty strings, 4 options each)",
  NEW.every(
    (q) =>
      typeof q.question_ur === "string" && q.question_ur.trim() &&
      typeof q.question_roman === "string" && q.question_roman.trim() &&
      Array.isArray(q.options_ur) && q.options_ur.length === 4 && q.options_ur.every((s) => typeof s === "string" && s.trim()) &&
      Array.isArray(q.options_roman) && q.options_roman.length === 4 && q.options_roman.every((s) => typeof s === "string" && s.trim()) &&
      typeof q.explanation_ur === "string" && q.explanation_ur.trim() &&
      typeof q.explanation_roman === "string" && q.explanation_roman.trim(),
  ),
);
check(
  "PPT new items: draft/unverified, reviewedBy/reviewedAt null, explanationUrdu null, explanationEn == explanation",
  NEW.every(
    (q) =>
      q.reviewStatus === "draft" && q.verified === false &&
      q.reviewedBy === null && q.reviewedAt === null &&
      q.explanationUrdu === null && q.explanationEn === q.explanation,
  ),
);
check(
  "PPT new items: subject/subjectKey/topic/post convention",
  NEW.every(
    (q) =>
      q.subject === "Past-Paper Topics" && q.subjectKey === "pastpapers" &&
      q.topic === "Past-Paper Topics" &&
      JSON.stringify(q.post) === JSON.stringify(["zamungkor", "tt", "at", "qari"]),
  ),
);
check(
  "PPT new items: provenance/sourceKind values valid",
  NEW.every(
    (q) =>
      (q.provenance === "past-paper-concept" || q.provenance === "textbook-topic") &&
      q.sourceKind === "concept-extracted",
  ),
);

// ---------- §3 provenance split + labels ----------
const paper = NEW.filter((q) => q.provenance === "past-paper-concept");
const tb = NEW.filter((q) => q.provenance === "textbook-topic");
check("PPT provenance split paper 435 / textbook 151 (Phase C +106 paper)", paper.length === 435 && tb.length === 151, `paper=${paper.length} tb=${tb.length}`);
check(
  "PPT labels: 455 original-paper + 151 textbook, no other pastPaperRef",
  BANK.filter((q) => q.pastPaperRef === ORIG_LABEL).length === 455 &&
    BANK.filter((q) => q.pastPaperRef === TB_LABEL).length === 151 &&
    BANK.every((q) => q.pastPaperRef === ORIG_LABEL || q.pastPaperRef === TB_LABEL),
);
check(
  "PPT label/provenance agree (paper items carry ORIG_LABEL, textbook items carry TB_LABEL)",
  NEW.every(
    (q) =>
      (q.provenance === "past-paper-concept" && q.pastPaperRef === ORIG_LABEL) ||
      (q.provenance === "textbook-topic" && q.pastPaperRef === TB_LABEL),
  ),
);
// Second items: paper conceptIds appearing twice inside the new items.
const paperCounts = {};
for (const q of paper) paperCounts[q.conceptId] = (paperCounts[q.conceptId] || 0) + 1;
const secondInNew = Object.entries(paperCounts).filter(([, n]) => n === 2).map(([c]) => c);
const overTwo = Object.entries(paperCounts).filter(([, n]) => n > 2).map(([c]) => c);
check("PPT second items: 29 paper concepts appear twice inside the new items", secondInNew.length === 29, secondInNew.join(","));
check("PPT no paper concept appears more than twice", overTwo.length === 0, overTwo.join(","));
check(
  "PPT legacy-paired seconds: PP-ENG-13/14 + PP-ISL-16 appear once in new items (first is legacy)",
  ["pp-eng-13", "pp-eng-14", "pp-isl-16"].every((c) => paperCounts[c] === 1),
);
const tbCounts = {};
for (const q of tb) tbCounts[q.conceptId] = (tbCounts[q.conceptId] || 0) + 1;
check(
  "PPT textbook conceptIds unique (151 distinct)",
  Object.keys(tbCounts).length === 151 && Object.values(tbCounts).every((n) => n === 1),
);

// ---------- §4 concept coverage vs the ledger ----------
const ledger = JSON.parse(readFileSync("/home/hatch/workspace/pastpapers/concept-ledger.json", "utf8"));
const ledgerById = {};
for (const e of ledger) ledgerById[e.id.toLowerCase()] = e;
const paperConceptIds = new Set(paper.map((q) => q.conceptId));
const unknownPaper = [...paperConceptIds].filter((c) => !ledgerById[c]);
check("PPT every paper conceptId exists in the ledger", unknownPaper.length === 0, unknownPaper.join(","));
// First items available per the ledger: 298 (319 slots - 17 legacy-covered - 4 overlaps counted once).
// In-new distinct paper concepts: 300 = 297 true firsts (298 minus PP-GK-10, lost to the S9 swap)
// + 3 legacy-paired seconds (ENG-13/14, ISL-16, whose first is legacy).
const firstInNew = Object.entries(paperCounts).filter(([, n]) => n >= 1).map(([c]) => c);
check("PPT paper concepts covered in new items: 406 distinct (Phase C +106)", firstInNew.length === 406, `got ${firstInNew.length}`);
// S9 swap: PP-GK-10 is textbook fill, not a paper item.
check(
  "PPT S9 swap: PP-GK-10 has no paper item; PPT-353 is textbook fill tb-gk-largest-hot-desert",
  !paperConceptIds.has("pp-gk-10") &&
    BANK.find((q) => q.id === "PPT-353").conceptId === "tb-gk-largest-hot-desert",
);

// ---------- §5 dedupe ----------
function normQ(s) {
  return s.toLowerCase().replace(/[^a-z0-9\u0600-\u06ff ]/g, " ").replace(/\s+/g, " ").trim();
}
const seenQ = new Map();
let dupQ = [];
for (const q of BANK) {
  const k = normQ(q.question);
  if (seenQ.has(k)) dupQ.push(`${q.id} vs ${seenQ.get(k)}`);
  else seenQ.set(k, q.id);
}
check("PPT no duplicate EN questions inside the bank (normalized)", dupQ.length === 0, dupQ.slice(0, 5).join(" | "));
const otherBanks = ["arabic", "drawing", "english", "gk", "islamiyat", "it", "maths", "pakstudies", "pastpapers_reworded", "pe", "pedagogy", "science", "socialstudies", "tajweed", "urdu"];
const otherQs = new Map();
for (const k of otherBanks) {
  for (const q of readJson(`src/data/banks/${k}.json`)) otherQs.set(normQ(q.question), `${q.id} (${k})`);
}
const crossDup = NEW.filter((q) => otherQs.has(normQ(q.question))).map((q) => `${q.id} vs ${otherQs.get(normQ(q.question))}`);
check("PPT no duplicate EN questions against the other 15 banks (normalized)", crossDup.length === 0, crossDup.slice(0, 5).join(" | "));

// ---------- §6 correctIndex balance + one correct answer ----------
const dist = [0, 1, 2, 3].map((i) => NEW.filter((q) => q.correctIndex === i).length);
check(
  "PPT correctIndex balanced on new items (each index 120..170)",
  dist.every((n) => n >= 120 && n <= 170),
  `dist=${dist.join("/")}`,
);
check(
  "PPT correctIndex in range 0..3 and options length 4 on all items",
  BANK.every((q) => q.correctIndex >= 0 && q.correctIndex <= 3 && q.options.length === 4),
);

// ---------- §7 counts ripple ----------
const content = readJson("src/data/content.json");
const bySubj = Object.fromEntries(content.counts.bySubject);
check(
  "PPT content.json counts: total 8212, Past-Paper Topics 606, Reworded 606",
  content.counts.total === 8212 && bySubj["Past-Paper Topics"] === 606 && bySubj["Past-Paper Topics (Reworded)"] === 606,
);
check(
  "PPT content.json bySubject.pastpapers index holds PPT-001..PPT-606",
  content.bySubject.pastpapers.length === 606 &&
    content.bySubject.pastpapers[0] === "PPT-001" &&
    content.bySubject.pastpapers[605] === "PPT-606",
);
const man = read("src/lib/bank-manifest.ts");
const countsBlock = man.slice(man.indexOf("BANK_COUNTS"), man.indexOf("};", man.indexOf("BANK_COUNTS")));
const counts = {};
for (const [, k, v] of countsBlock.matchAll(/"([a-z_]+)":\s*(\d+)/g)) counts[k] = Number(v);
check(
  "PPT manifest BANK_COUNTS: pastpapers 606, reworded 606, total 8212",
  counts.pastpapers === 606 && counts.pastpapers_reworded === 606 &&
    Object.values(counts).reduce((a, b) => a + b, 0) === 8212,
  `pastpapers=${counts.pastpapers}`,
);

// ---------- §8 topicBadge branches (real data.ts via tsc harness, stage5g pattern) ----------
import { execSync } from "node:child_process";
import { createRequire } from "node:module";
const OUT = "/tmp/pastpapers-data";
execSync("rm -rf " + OUT, { stdio: "ignore" });
let tscDiag = "";
try {
  execSync(
    `npx tsc src/lib/data.ts --outDir ${OUT} --module commonjs --target es2020 --resolveJsonModule --esModuleInterop --skipLibCheck --moduleResolution node`,
    { cwd: ROOT, stdio: "pipe" },
  );
} catch (e) {
  tscDiag = String(e.stderr ?? e.stdout ?? e.message ?? "");
}
const tscErrors = tscDiag.split("\n").filter((l) => l.includes("error TS"));
check("PPT tsc harness: no unexpected type errors", tscErrors.every((l) => l.includes("TS5097")), tscDiag.slice(0, 300));
const require = createRequire(import.meta.url);
const data = require(join(OUT, "lib/data.js"));
const { topicBadge } = data;
const REWORDED_LABEL = "Same concept as a past-paper question, reworded in a different style — not the actual paper";
const REWORDED_TB_LABEL = "Same concept as a textbook-topic question, reworded in a different style — not from a past paper";
check(
  "PPT topicBadge: textbook label takes the textbook branch FIRST (en/ur/roman)",
  topicBadge(TB_LABEL, "en").detail === TB_LABEL &&
    topicBadge(TB_LABEL, "ur").label.includes("نصابی") &&
    topicBadge(TB_LABEL, "roman").label.toLowerCase().includes("nisabi"),
  JSON.stringify(topicBadge(TB_LABEL, "ur")),
);
check(
  "PPT topicBadge: textbook-reworded label takes the textbook branch FIRST (not reworded)",
  topicBadge(REWORDED_TB_LABEL, "en").detail === REWORDED_TB_LABEL &&
    topicBadge(REWORDED_TB_LABEL, "ur").label.includes("نصابی") &&
    topicBadge(REWORDED_TB_LABEL, "roman").label.toLowerCase().includes("nisabi"),
  JSON.stringify(topicBadge(REWORDED_TB_LABEL, "ur")),
);
check(
  "PPT topicBadge: original label takes the original branch (not textbook)",
  topicBadge(ORIG_LABEL, "en").detail === ORIG_LABEL &&
    !topicBadge(ORIG_LABEL, "ur").label.includes("نصابی"),
);
check(
  "PPT topicBadge: reworded label takes the reworded branch; null returns null",
  topicBadge(REWORDED_LABEL, "en").detail === REWORDED_LABEL &&
    topicBadge(REWORDED_LABEL, "ur").label.includes("دوبارہ لکھا گیا") &&
    topicBadge(null) === null,
);

// ---------- §9 Phase B: reworded bank (PPR) ----------
const BANK_B = readJson("src/data/banks/pastpapers_reworded.json");
const LEGACY_B = JSON.parse(readFileSync("/home/hatch/workspace/pastpapers/pre-merge-pastpapers-reworded.json", "utf8"));
const NEW_B = BANK_B.slice(20);
const TB_REWORDED_LABEL = "Same concept as a textbook-topic question, reworded in a different style — not from a past paper";
check("PPR bank 606 items (Phase C +106)", BANK_B.length === 606, `got ${BANK_B.length}`);
check(
  "PPR ID sequence complete PPR-001..PPR-606 in file order",
  BANK_B.every((q, i) => q.id === `PPR-${String(i + 1).padStart(3, "0")}`),
);
check(
  "PPR first 20 legacy items byte-identical to pre-merge backup (no provenance)",
  JSON.stringify(BANK_B.slice(0, 20)) === JSON.stringify(LEGACY_B) &&
    BANK_B.slice(0, 20).every((q) => !("provenance" in q)),
);
check(
  "PPR legacy 20 all carry the exact paper reworded label",
  BANK_B.slice(0, 20).every((q) => q.pastPaperRef === REWORDED_LABEL),
);
check(
  "PPR new items: exact 28-key schema in BRIEF order",
  NEW_B.every((q) => JSON.stringify(Object.keys(q)) === JSON.stringify(NEW_KEYS)),
  NEW_B.filter((q) => JSON.stringify(Object.keys(q)) !== JSON.stringify(NEW_KEYS)).map((q) => q.id).slice(0, 5).join(","),
);
check(
  "PPR new items: trilingual triples complete + draft/unverified + explanationEn == explanation",
  NEW_B.every(
    (q) =>
      typeof q.question_ur === "string" && q.question_ur.trim() &&
      typeof q.question_roman === "string" && q.question_roman.trim() &&
      Array.isArray(q.options_ur) && q.options_ur.length === 4 && q.options_ur.every((s) => typeof s === "string" && s.trim()) &&
      Array.isArray(q.options_roman) && q.options_roman.length === 4 && q.options_roman.every((s) => typeof s === "string" && s.trim()) &&
      typeof q.explanation_ur === "string" && q.explanation_ur.trim() &&
      typeof q.explanation_roman === "string" && q.explanation_roman.trim() &&
      q.reviewStatus === "draft" && q.verified === false &&
      q.reviewedBy === null && q.reviewedAt === null &&
      q.explanationUrdu === null && q.explanationEn === q.explanation,
  ),
);
check(
  "PPR new items: subject/subjectKey/topic/post convention",
  NEW_B.every(
    (q) =>
      q.subject === "Past-Paper Topics (Reworded)" && q.subjectKey === "pastpapers_reworded" &&
      q.topic === "Past-Paper Topics (Reworded)" &&
      JSON.stringify(q.post) === JSON.stringify(["zamungkor", "tt", "at", "qari"]),
  ),
);
// Twin pairing: every new item's provenance fields == its PPT twin's.
const twinById = new Map(BANK.map((q) => [q.id, q]));
const pairBad = [];
for (const q of NEW_B) {
  const t = twinById.get(`PPT-${q.id.split("-")[1]}`);
  if (!t) { pairBad.push(`${q.id}: no twin`); continue; }
  for (const f of ["provenance", "conceptId", "sourceKind", "syllabusClause", "source"]) {
    if (q[f] !== t[f]) pairBad.push(`${q.id}:${f}`);
  }
}
check("PPR provenance inheritance: provenance/conceptId/sourceKind/syllabusClause/source == twin's", pairBad.length === 0, pairBad.slice(0, 5).join(" | "));
const paperB = NEW_B.filter((q) => q.provenance === "past-paper-concept");
const tbB = NEW_B.filter((q) => q.provenance === "textbook-topic");
check("PPR provenance split paper 435 / textbook 151 (mirrors bank (a))", paperB.length === 435 && tbB.length === 151, `paper=${paperB.length} tb=${tbB.length}`);
check(
  "PPR labels: 455 paper-reworded + 151 textbook-reworded, no other pastPaperRef",
  BANK_B.filter((q) => q.pastPaperRef === REWORDED_LABEL).length === 455 &&
    BANK_B.filter((q) => q.pastPaperRef === TB_REWORDED_LABEL).length === 151 &&
    BANK_B.every((q) => q.pastPaperRef === REWORDED_LABEL || q.pastPaperRef === TB_REWORDED_LABEL),
);
check(
  "PPR label/provenance agree (paper items carry REWORDED_LABEL, textbook items carry TB_REWORDED_LABEL)",
  NEW_B.every(
    (q) =>
      (q.provenance === "past-paper-concept" && q.pastPaperRef === REWORDED_LABEL) ||
      (q.provenance === "textbook-topic" && q.pastPaperRef === TB_REWORDED_LABEL),
  ),
);
// Wording + order difference vs the twin.
const notReworded = [];
const orderSame = [];
const setDiff = [];
const correctDiff = [];
for (const q of NEW_B) {
  const t = twinById.get(`PPT-${q.id.split("-")[1]}`);
  if (normQ(q.question) === normQ(t.question)) notReworded.push(q.id);
  if (normQ(q.explanation) === normQ(t.explanation)) notReworded.push(`${q.id}:explanation`);
  if (JSON.stringify(q.options) === JSON.stringify(t.options)) orderSame.push(q.id);
  if (JSON.stringify([...q.options].sort()) !== JSON.stringify([...t.options].sort())) setDiff.push(q.id);
  if (q.options[q.correctIndex] !== t.options[t.correctIndex]) correctDiff.push(q.id);
}
check("PPR questions + explanations differ from twins (normalized)", notReworded.length === 0, notReworded.slice(0, 5).join(" | "));
check("PPR option order differs from twin's", orderSame.length === 0, orderSame.slice(0, 5).join(" | "));
check("PPR option set identical to twin's (reordered, not reworded)", setDiff.length === 0, setDiff.slice(0, 5).join(" | "));
check("PPR correct option text identical to twin's", correctDiff.length === 0, correctDiff.slice(0, 5).join(" | "));
// Dedupe inside bank (b) + against all other banks (the paired twin is the
// only allowed same-fact item; its question text differs, so the normalized
// check below does not collide with it).
const seenQB = new Map();
let dupQB = [];
for (const q of BANK_B) {
  const k = normQ(q.question);
  if (seenQB.has(k)) dupQB.push(`${q.id} vs ${seenQB.get(k)}`);
  else seenQB.set(k, q.id);
}
check("PPR no duplicate EN questions inside the bank (normalized)", dupQB.length === 0, dupQB.slice(0, 5).join(" | "));
const otherQsB = new Map();
for (const k of ["arabic", "drawing", "english", "gk", "islamiyat", "it", "maths", "pakstudies", "pastpapers", "pe", "pedagogy", "science", "socialstudies", "tajweed", "urdu"]) {
  for (const q of readJson(`src/data/banks/${k}.json`)) otherQsB.set(normQ(q.question), `${q.id} (${k})`);
}
const crossDupB = NEW_B.filter((q) => otherQsB.has(normQ(q.question))).map((q) => `${q.id} vs ${otherQsB.get(normQ(q.question))}`);
check("PPR no duplicate EN questions against the other 15 banks (normalized)", crossDupB.length === 0, crossDupB.slice(0, 5).join(" | "));
const distB = [0, 1, 2, 3].map((i) => NEW_B.filter((q) => q.correctIndex === i).length);
check(
  "PPR correctIndex balanced on new items (each index 120..170)",
  distB.every((n) => n >= 120 && n <= 170),
  `dist=${distB.join("/")}`,
);
check(
  "PPR content.json bySubject.pastpapers_reworded index holds PPR-001..PPR-606",
  content.bySubject.pastpapers_reworded.length === 606 &&
    content.bySubject.pastpapers_reworded[0] === "PPR-001" &&
    content.bySubject.pastpapers_reworded[605] === "PPR-606",
);


// ---------- §10 Phase C: 2025-paper concepts (pp25-*) ----------
const phaseC = BANK.slice(500);
const phaseCB = BANK_B.slice(500);
check("Phase C: 106 new PPT items PPT-501..PPT-606, all pp25-* paper-concept",
  phaseC.length === 106 && phaseC.every((q) => q.conceptId.startsWith("pp25-") && q.provenance === "past-paper-concept" && q.pastPaperRef === ORIG_LABEL));
check("Phase C: 106 new PPR twins PPR-501..PPR-606, all pp25-* reworded label",
  phaseCB.length === 106 && phaseCB.every((q) => q.conceptId.startsWith("pp25-") && q.pastPaperRef === REWORDED_LABEL));
check("Phase C: pp25 conceptIds unique and present in ledger",
  new Set(phaseC.map((q) => q.conceptId)).size === 106 && phaseC.every((q) => ledgerById[q.conceptId]));
check("Phase C: twin conceptIds align positionally with PPT",
  phaseC.every((q, i) => phaseCB[i].conceptId === q.conceptId));

if (failures > 0) {
  console.log(`\n${failures} FAILURES`);
  process.exit(1);
}
console.log("\nAll past-papers checks passed.");
