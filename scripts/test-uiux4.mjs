// UI/UX Program 4 suite — SUPERSEDED by UI/UX5 v2 "The Arch"
// (owner-approved 2026-12-27). The p4 navy/violet gradient/glass
// system is deleted; its token/contrast pins are replaced by
// absence pins (no --p4-*, no p4-* classes, no decorative
// gradients/glass/glow) plus the v2 token/contrast suite in
// test-contrast.mjs + test-uiux5.mjs. Every NON-design invariant
// this suite pinned is retained at the same strength: reduced-
// motion guards, no new dependency, generated content-split
// integrity, counts frozen, AskBar hidden routes + no NOTES
// import, motion/react importer allow-list, wrong-answer colour
// semantics (never green), SW cache version, ToastHost mounted
// once, flashcard keyboard 1-4 with typing guard.
// Run: node scripts/test-uiux4.mjs (exit 0 = all pass)
import fs from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

let failures = 0;
let total = 0;
function check(name, cond, detail = "") {
  total += 1;
  if (cond) {
    console.log(`PASS  ${name}`);
  } else {
    failures += 1;
    console.log(`FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}
function read(rel) {
  return fs.readFileSync(join(ROOT, rel), "utf8");
}
function count(src, re) {
  return (src.match(re) ?? []).length;
}
function fnBody(src, fnName) {
  const start = src.indexOf(`function ${fnName}(`);
  if (start < 0) return "";
  const rest = src.slice(start);
  const next = rest.indexOf("\nfunction ", 10);
  const nextExport = rest.indexOf("\nexport function ", 10);
  const ends = [next, nextExport].filter((i) => i > 0);
  return ends.length ? rest.slice(0, Math.min(...ends)) : rest;
}
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}
const stripComments = (s) =>
  s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const css = read("src/app/globals.css");
const cssCode = stripComments(css);

// ---------- p4 system deleted (supersession pins) ----------
check("globals.css: no --p4-* tokens remain", !cssCode.includes("--p4-"));
check("globals.css: no .p4-* classes remain", !/\.p4-/.test(cssCode));
const srcCode = walk(join(ROOT, "src"))
  .filter((p) => /\.(ts|tsx|css)$/.test(p))
  .map((p) => [relative(ROOT, p), stripComments(fs.readFileSync(p, "utf8"))]);
const p4Hits = srcCode.filter(([, s]) => /\bp4-/.test(s)).map(([p]) => p);
check("src: no p4-* class/var usage remains", p4Hits.length === 0, p4Hits.join(", "));
check("globals.css: no backdrop-filter (glass) remains", !cssCode.includes("backdrop-filter"));
check("globals.css: no glow shadow token remains", !/--[\w-]*glow/.test(cssCode));
// Decorative multi-colour gradients are gone; the only
// linear-gradient left is the same-colour option fill-sweep
// (identical stops), asserted stop-by-stop.
const gradientCount = (cssCode.match(/linear-gradient\(/g) ?? []).length;
const sweeps = [...cssCode.matchAll(/linear-gradient\((var\(--[\w-]+\))\s*,\s*(var\(--[\w-]+\))\)/g)];
check(
  "globals.css: every linear-gradient is a same-colour fill-sweep",
  gradientCount > 0 && sweeps.length === gradientCount &&
    sweeps.every((m) => m[1] === m[2]),
  `${sweeps.length}/${gradientCount} sweeps`,
);
check("globals.css: no radial/conic gradients", !cssCode.includes("radial-gradient") && !cssCode.includes("conic-gradient"));
// v2 token home: one :root + one dark block carry the Arch tokens.
check("globals.css: v2 light tokens present", css.includes("--paper: #fafaf8;") && css.includes("--teal: #0b5f56;"));
check("globals.css: v2 dark tokens present", css.includes("--paper: #0d100e;") && css.includes("--teal: #4fb3a9;"));

// ---------- reduced-motion guards (retained) ----------
const rmAt = css.indexOf("@media (prefers-reduced-motion: reduce)");
function braceBlock(src, openAt) {
  let depth = 0;
  for (let i = openAt; i < src.length; i += 1) {
    if (src[i] === "{") depth += 1;
    else if (src[i] === "}") {
      depth -= 1;
      if (depth === 0) return src.slice(openAt, i + 1);
    }
  }
  return "";
}
const rmBlock = rmAt > 0 ? braceBlock(css, css.indexOf("{", rmAt)) : "";
check(
  "reduced-motion CSS: media block kills arch animation + transition",
  [".arch-card", ".arch-btn-primary", ".arch-chip", ".arch-bar > i",
    ".arch-skeleton", ".arch-progress > i", ".arch-option", ".arch-sheet",
    ".arch-toast", ".arch-typing > i"].every((s) => rmBlock.includes(s)) &&
    rmBlock.includes("animation: none !important") &&
    rmBlock.includes("transition: none !important"),
);
check(
  "reduced-motion CSS: streak/path pulse off, transforms neutralised",
  rmBlock.includes(".arch-streak-dot.today::after") &&
    rmBlock.includes(".arch-path-node.current::after") &&
    rmBlock.includes("transform: none"),
);
const motion = read("src/components/motion.tsx");
for (const helper of ["PageFade", "FadeIn", "Reveal", "Counter"]) {
  const body = fnBody(motion, helper);
  check(
    `reduced-motion motion.tsx: ${helper} uses useReducedMotion + plain render`,
    body.includes("useReducedMotion()") &&
      (body.includes("if (reduce) return") || body.includes("reduce ? finalText")),
  );
}
check("motion.tsx: Tilt/Magnetic effects removed", !motion.includes("export function Tilt") && !motion.includes("export function Magnetic"));
check(
  "reduced-motion skeleton: ui Skeleton is .arch-skeleton, no animate-pulse",
  read("src/components/ui/skeleton.tsx").includes('cn("arch-skeleton", className)') &&
    !read("src/components/ui/skeleton.tsx").includes("animate-pulse"),
);

// ---------- no new dependency (retained) ----------
const pkg = JSON.parse(read("package.json"));
const EXPECTED_DEPS = {
  "@google/genai": "^3.2.0",
  "class-variance-authority": "^0.7.1",
  clsx: "^2.1.1",
  "groq-sdk": "0.32.0",
  "lucide-react": "^1.72.0",
  motion: "^14.12.0",
  next: "16.4.6",
  react: "19.3.1",
  "react-dom": "19.3.1",
  recharts: "^3.10.1",
  "tailwind-merge": "^3.7.0",
  "ts-fsrs": "6.0.0",
};
const EXPECTED_DEV_DEPS = {
  "@tailwindcss/postcss": "^4.3.5",
  "@types/node": "22.20.5",
  "@types/react": "19.3.0",
  "@types/react-dom": "19.3.0",
  tailwindcss: "^4.3.5",
  typescript: "5.9.3",
};
check(
  "package.json: dependencies unchanged (no new deps)",
  JSON.stringify(pkg.dependencies) === JSON.stringify(EXPECTED_DEPS),
  JSON.stringify(pkg.dependencies),
);
check(
  "package.json: devDependencies unchanged",
  JSON.stringify(pkg.devDependencies) === JSON.stringify(EXPECTED_DEV_DEPS),
  JSON.stringify(pkg.devDependencies),
);

// ---------- generated content split integrity (retained) ----------
const content = JSON.parse(read("src/data/content.json"));
const core = JSON.parse(read("src/data/generated/content-core.json"));
const notes = JSON.parse(read("src/data/generated/notes.json"));
check(
  "split: content-core keys = content.json minus notes + bySubject",
  JSON.stringify(Object.keys(core).sort()) ===
    JSON.stringify(Object.keys(content).filter((k) => k !== "notes" && k !== "bySubject").sort()),
  Object.keys(core).join(","),
);
check(
  "split: every content-core section deep-equals content.json",
  Object.keys(core).every((k) => JSON.stringify(core[k]) === JSON.stringify(content[k])),
  Object.keys(core).filter((k) => JSON.stringify(core[k]) !== JSON.stringify(content[k])).join(","),
);
check(
  "split: generated notes deep-equal content.json notes",
  JSON.stringify(notes) === JSON.stringify(content.notes),
);
const meta = read("src/lib/content-meta.ts");
function metaJson(name) {
  const at = meta.indexOf(`export const ${name}`);
  const eq = meta.indexOf("=", at);
  const end = meta.indexOf(";\n", eq);
  return JSON.parse(meta.slice(eq + 1, end).trim().replace(/,\s*([\]}])/g, "$1"));
}
const metaSubjects = metaJson("NOTE_SUBJECTS");
const metaCounts = metaJson("NOTE_COUNTS");
const metaTitles = metaJson("NOTE_TITLES");
check(
  "split: meta NOTE_SUBJECTS order = content.json notes order",
  JSON.stringify(metaSubjects) === JSON.stringify(Object.keys(content.notes)),
);
check(
  "split: meta NOTE_COUNTS match content.json per subject (301 total)",
  metaSubjects.every((s) => metaCounts[s] === content.notes[s].length) &&
    Object.values(metaCounts).reduce((a, b) => a + b, 0) === 301,
);
check(
  "split: meta NOTE_TITLES match content.json trilingual titles for all 301 notes",
  metaSubjects.every((s) =>
    metaTitles[s].length === content.notes[s].length &&
    metaTitles[s].every((m, i) => {
      const n = content.notes[s][i];
      return m.title === n.title &&
        (m.title_ur ?? undefined) === (n.title_ur ?? undefined) &&
        (m.title_roman ?? undefined) === (n.title_roman ?? undefined);
    })),
);
check(
  "counts frozen: 8212 MCQs / 301 notes / 70 flashcards",
  content.counts.total === 8212 && content.counts.notes === 301 && content.counts.cards === 70 &&
    Object.values(notes).flat().length === 301 && core.flashcards.length === 70,
);
const dataTs = read("src/lib/data.ts");
const teachingIds = [...dataTs.match(/TEACHING_TRACK_IDS[^=]*=\s*\[([\s\S]*?)\]/)[1]
  .matchAll(/"([^"]+)"/g)].map((m) => m[1]);
const visibleTracks = core.tracks.filter((t) => teachingIds.includes(t.id));
const visibleMocks = core.mocks.filter((m) => teachingIds.includes(m.track));
check(
  "counts frozen: 12 visible tracks / 26 visible mocks",
  visibleTracks.length === 12 && visibleMocks.length === 26,
  `${visibleTracks.length}/${visibleMocks.length}`,
);
check(
  "split: data.ts does not import content.json; core sync + notes lazy",
  !dataTs.includes('from "../data/content.json"') &&
    dataTs.includes('from "../data/generated/content-core.json"') &&
    dataTs.includes('import("../data/generated/notes.json")'),
);

// ---------- AskBar: no NOTES import, hidden routes (retained) ----------
const askBar = read("src/components/AskBar.tsx");
const askImports = askBar.split("\n").filter((l) => /^\s*import\b/.test(l) || /^\s{2}\w+,?$/.test(l)).join("\n");
check(
  "AskBar: does not import NOTES (search index from content-meta NOTE_TITLES)",
  !/\bNOTES\b/.test(askImports) && askBar.includes("NOTE_TITLES") &&
    !askBar.includes("loadNotes"),
);
const visibleBody = askBar.match(/export function askBarVisible\([^)]*\)[^{]*\{([\s\S]*?)\n\}/)[1];
const askBarVisible = new Function("pathname", visibleBody);
check(
  "AskBar: hidden on /practice, /mock/*, /tutor, /flashcards; visible on /mock list + home; null hidden",
  askBarVisible("/practice") === false &&
    askBarVisible("/mock/zam1") === false &&
    askBarVisible("/tutor") === false &&
    askBarVisible("/flashcards") === false &&
    askBarVisible("/mock") === true &&
    askBarVisible("/") === true &&
    askBarVisible(null) === false,
);

// ---------- motion/react importer allow-list (retained + Arch) ----------
const motionImporters = walk(join(ROOT, "src"))
  .filter((p) => /\.(ts|tsx)$/.test(p))
  .filter((p) => fs.readFileSync(p, "utf8").includes('from "motion/react"'))
  .map((p) => relative(ROOT, p))
  .sort();
check(
  "motion/react importers = motion.tsx + Arch.tsx + flashcards page only",
  JSON.stringify(motionImporters) ===
    JSON.stringify(["src/app/flashcards/page.tsx", "src/components/Arch.tsx", "src/components/motion.tsx"]),
  motionImporters.join(", "),
);

// ---------- wrong-answer colour semantics (retained) ----------
check(
  "verdict: .arch-option.picked teal, picked-correct green, picked-wrong red",
  css.includes(".arch-option.picked { border-color: var(--teal);") &&
    /\.arch-option\.picked-correct \{[^}]*border-color: var\(--green\);/.test(css) &&
    /\.arch-option\.picked-wrong \{[^}]*border-color: var\(--red\);/.test(css),
);
check(
  "verdict: no green on .arch-option.picked-wrong or .arch-note-error",
  !/\.arch-option\.picked-wrong \{[^}]*(green|#1e7d46|#4cc38a)/.test(css) &&
    !/\.arch-note-error \{[^}]*(green|#1e7d46|#4cc38a)/.test(css) &&
    css.includes(".arch-note-error { border-inline-start-color: var(--red);") &&
    css.includes(".arch-note-success { border-inline-start-color: var(--green);"),
);
check(
  "verdict: --red/--green token values unchanged both themes",
  css.includes("--green: #1e7d46;") && css.includes("--red: #b3261e;") &&
    css.includes("--green: #4cc38a;") && css.includes("--red: #ff8a80;"),
);
check(
  "selection semantics stay teal: .arch-chip-selected uses selected tokens + teal border",
  /\.arch-chip-selected \{\s*background: var\(--selected-bg\);\s*color: var\(--selected-text\);\s*border-color: var\(--teal\);/.test(css),
);

// ---------- SW + ToastHost once + flashcard keyboard (retained) ----------
check(
  "SW: CACHE_VERSION is etea-prep-v5 (UI/UX5 bump)",
  read("public/sw.js").includes('const CACHE_VERSION = "etea-prep-v5";'),
);
const toastMounts = walk(join(ROOT, "src"))
  .filter((p) => /\.(ts|tsx)$/.test(p))
  .flatMap((p) => {
    const n = count(fs.readFileSync(p, "utf8"), /<ToastHost[\s>]/g);
    return n ? [`${relative(ROOT, p)} x${n}`] : [];
  });
check(
  "Toast: <ToastHost/> mounted exactly once, in AppShell",
  JSON.stringify(toastMounts) === JSON.stringify(["src/components/AppShell.tsx x1"]),
  toastMounts.join(", "),
);
const flashcards = read("src/app/flashcards/page.tsx");
check(
  "flashcard keyboard: keys 1-4 grade again/hard/good/easy when flipped",
  flashcards.includes('const grades: FlashGrade[] = ["again", "hard", "good", "easy"];') &&
    flashcards.includes("const g = grades[Number(e.key) - 1];") &&
    flashcards.includes("if (!flipped || !card || done || !previews) return;") &&
    flashcards.includes('window.addEventListener("keydown", onKey)'),
);
check(
  "flashcard keyboard: typing guard (input/textarea/select/editable) + modifier/repeat guard",
  flashcards.includes('target.tagName === "INPUT"') &&
    flashcards.includes('target.tagName === "TEXTAREA"') &&
    flashcards.includes('target.tagName === "SELECT"') &&
    flashcards.includes("target.isContentEditable") &&
    flashcards.includes("e.repeat || e.metaKey || e.ctrlKey || e.altKey"),
);
check(
  "flashcard keyboard: hint text via flashcardKeysHint key",
  flashcards.includes('t("flashcardKeysHint")'),
);

if (failures > 0) {
  console.log(`\n${failures} FAILURES (${total} checks)`);
  process.exit(1);
}
console.log(`\nAll UI/UX4 (superseded) checks passed (${total} checks).`);
