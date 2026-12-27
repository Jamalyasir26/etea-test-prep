// Phase 4A tests: (1) the 196-item translation-verification queue is
// REMOVED from /review (owner decision — personal use, no manual
// verification needed) while the pending labels, bank data, and
// displayExplanation() logic stay; (2) the Home stats loading skeleton
// renders while stats/plan/due data loads and the real values replace
// it after mount. Plain node, no dependencies; source-level assertions
// (the repo's suites cannot mount React — the live browser check
// confirms the visual swap). Run: node scripts/test-phase4a.mjs
// (exit 0 = all pass)
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import fs from "node:fs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => fs.readFileSync(join(ROOT, p), "utf8");

let failures = 0;
function check(name, cond, detail = "") {
  if (cond) {
    console.log(`PASS  ${name}`);
  } else {
    failures += 1;
    console.log(`FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

// --------------------------------- §1 queue removal (/review)
const review = read("src/app/review/page.tsx");
check("4A queue section gone: no heading key", !review.includes("pendingEnglishHeading"));
check("4A queue section gone: no intro key", !review.includes("pendingEnglishIntro"));
check("4A queue section gone: no show-more key", !review.includes("pendingEnglishShowMore"));
check("4A queue section gone: no paging state", !review.includes("pendingVisible"));
check("4A queue section gone: no helper call", !review.includes("pendingEnglishExplanations()"));
check("4A queue section gone: no pendingShown list", !review.includes("pendingShown"));
check("4A review still renders displayExplanation on cards", review.includes("displayExplanation(q, lang)"));
check("4A review cards still show the pending label", review.includes("explanationPendingLabel"));
check("4A review still lists durable flags", review.includes("loadFlags()") && review.includes("flagsHeading") && review.includes("flagsRemove") && review.includes("flagsClearAll"));
check("4A review heading + filters intact", review.includes("reviewTitle") && review.includes("mockFilterLabel") && review.includes("postFilterLabel"));

// --------------------------------- §2 labels + data + logic kept
const data = read("src/lib/data.ts");
check("4A displayExplanation kept", data.includes("export function displayExplanation"));
check("4A pendingEnglishExplanations helper kept (tests)", data.includes("export async function pendingEnglishExplanations"));
check("4A helper comment notes the Phase 4A removal", data.includes("Phase 4A: the /review queue UI"));
const qr = read("src/components/QuizRunner.tsx");
check("4A QuizRunner still renders displayExplanation + pending label", qr.includes("displayExplanation(p.question, lang)") && qr.includes("explanationPendingLabel"));
const i18n = read("src/lib/i18n.tsx");
check("4A explanationPendingLabel key kept", i18n.includes("explanationPendingLabel:"));
check("4A queue keys removed from i18n", !i18n.includes("pendingEnglishHeading:") && !i18n.includes("pendingEnglishIntro:") && !i18n.includes("pendingEnglishShowMore:"));

// --------------------------------- §3 Home stats skeleton
const home = read("src/app/page.tsx");
// UI/UX5 — DELIBERATE: home skeleton is .arch-skeleton blocks in
// the hero geometry (2 cards) + mastery rows; no numbers, announced.
check("4A home uses arch-skeleton blocks", home.includes('className="arch-skeleton tw:mx-auto tw:mt-6 tw:h-44 tw:w-44 tw:max-w-full"'));
check("4A skeleton renders only while stats is null", home.includes("{stats && nextAction ? (") && home.includes("aria-busy=\"true\""));
check("4A skeleton has a status announcement", home.includes('role="status"') && home.includes('t("statsLoading")'));
check("4A skeleton hero mirrors the 2-card hero shape", home.includes("{[0, 1].map((i) => (") && home.includes('aria-hidden="true"'));
check("4A skeleton bars are arch-skeleton blocks, not numbers", home.includes('className="arch-skeleton tw:h-4 tw:w-36 tw:max-w-full"') && home.includes('className="arch-skeleton tw:mt-6 tw:h-4 tw:w-48 tw:max-w-full"'));
check("4A real dashboard still gated on loaded stats", home.includes("stats.streakDays") && home.includes("value: `${planDone} / 63`") && home.includes("questionsToday"));
check("4A skeleton branch carries no computed values", (() => {
  const start = home.indexOf("aria-busy=\"true\"");
  const branch = home.slice(start, home.indexOf("3 · Today strip", start));
  return branch.length > 0 && !branch.includes("stats.") && !branch.includes("planDone") && !branch.includes("dueCards") && !branch.includes("buckets");
})());
check("4A statsLoading key present (en + ur)", i18n.includes("statsLoading:") && i18n.includes('en: "Loading..."') && i18n.includes('ur: "لوڈ ہو رہا ہے…"')); // U1: ellipsis char for "..."
// UI/UX3: the next-step card gate gained the recommendation.
// UI/UX4 — DELIBERATE: gate is a ternary inside the hero
// (`{stats && nextAction ? (`) with a same-geometry skeleton else
// branch; intent unchanged — no wrong-variant flash.
// UI/UX5: hero (gauge + next action) gated the same way.
check("4A hero still gated (no wrong-variant flash)",
  home.includes("Skeletons reserve the geometry before stats") && home.includes("{stats && nextAction ? ("));

// --------------------------------- §4 bank data: Phase 4A added none;
// Phase 4B1 added 56 MCQs (30 IT + 26 PE) and Phase 4B2 added 62
// (30 Drawing + 32 Tajweed) to the 645 F02-audited items.
// (drawing_pe.json is the legacy combined file data.ts does not load;
// excluding it, the banks hold exactly the 8212 items.)
const bankFiles = fs.readdirSync(join(ROOT, "src/data/banks")).filter((f) => f.endsWith(".json") && f !== "drawing_pe.json");
let bankQs = [];
for (const f of bankFiles) bankQs = bankQs.concat(JSON.parse(fs.readFileSync(join(ROOT, "src/data/banks", f), "utf8")));
check("4A bank total still 8212 questions", bankQs.length === 8212, String(bankQs.length));
check("4A explanationEn count now 1296 (Phase A: 124 legacy + 480 pastpapers; Phase B: +480 reworded; Phase C: +212)", bankQs.filter((q) => q.explanationEn).length === 1296);
check("4A roman-marker count still 196", bankQs.filter((q) => q.explanationLang === "roman").length === 196);

if (failures > 0) {
  console.log(`\n${failures} FAILURES`);
  process.exit(1);
} else {
  console.log("\nAll Phase 4A tests passed.");
}
