// UI/UX Program 4 — DESIGN.md §9 suite. Pins the additive navy/
// indigo/violet system (§2.2 tokens inside the Step-2a blocks, §2.3
// contrast pairs RECOMPUTED from globals.css values with the WCAG
// formula, gradient worst-stop, both themes), reduced-motion guards
// (CSS media block + motion.tsx helpers + skeleton), no new
// dependency, generated content-split integrity (§7), motion/react
// importer allow-list, AskBar hidden routes + no NOTES import,
// wrong-answer colour semantics (never green/violet), SW v4,
// ToastHost mounted once, flashcard keyboard 1-4 with typing guard.
// Negative assertions pin the OLD pattern as gone where relevant.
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
// Body of `function fnName(` up to the next top-level-ish function.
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

const css = read("src/app/globals.css");

// ---------- §2.2 tokens inside the Step-2a blocks ----------
// The Step-2a :root / [data-theme="dark"] blocks must stay the token
// home (test-contrast pins them as the last such blocks); --p4-*
// tokens live INSIDE them, never in a new trailing block.
const step2aAt = css.indexOf("Step 2a — semantic token system");
check("globals.css: Step-2a token blocks found", step2aAt > 0);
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
const lightRootAt = css.indexOf(":root {", step2aAt);
const lightBlock = braceBlock(css, css.indexOf("{", lightRootAt));
const darkAt = css.indexOf('[data-theme="dark"] {', lightRootAt);
const darkBlock = braceBlock(css, css.indexOf("{", darkAt));
function tokens(block) {
  const out = {};
  for (const m of block.matchAll(/(--[\w-]+):\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}
const light = tokens(lightBlock);
const dark = tokens(darkBlock);

const LIGHT_P4 = {
  "--p4-navy-900": "#0f1b3d",
  "--p4-navy-800": "#16265c",
  "--p4-indigo-800": "#3730a3",
  "--p4-indigo-700": "#4338ca",
  "--p4-violet-700": "#5b21b6",
  "--p4-violet-600": "#7c3aed",
  "--p4-violet-100": "#ede9fe",
  "--p4-indigo-100": "#e0e7ff",
  "--p4-accent-text": "#5b21b6",
  "--p4-on-gradient": "#ffffff",
  "--p4-on-gradient-2": "#ddd6fe",
  "--p4-gradient-hero": "linear-gradient(135deg, #0f1b3d 0%, #312e81 52%, #5b21b6 100%)",
  "--p4-gradient-cta": "linear-gradient(135deg, #3730a3 0%, #6d28d9 100%)",
  "--p4-gradient-page": "linear-gradient(180deg, #fdfbf1 0%, #eef0fb 55%, #e9f2f1 100%)",
  "--p4-glass-bg": "color-mix(in srgb, #ffffff 78%, transparent)",
  "--p4-glass-border": "color-mix(in srgb, #5b21b6 16%, #dfe7e5)",
  "--p4-shadow-card": "0 1px 2px rgb(15 27 61 / 0.06), 0 10px 28px -14px rgb(49 46 129 / 0.22)",
  "--p4-shadow-lift": "0 2px 4px rgb(15 27 61 / 0.08), 0 18px 38px -16px rgb(49 46 129 / 0.30)",
  "--p4-shadow-pop": "0 24px 56px -20px rgb(15 27 61 / 0.38)",
  "--p4-glow": "0 0 0 1px rgb(124 58 237 / 0.18), 0 8px 32px -8px rgb(124 58 237 / 0.35)",
  "--p4-radius-card": "20px",
  "--p4-radius-hero": "28px",
  "--p4-radius-control": "14px",
};
for (const [name, value] of Object.entries(LIGHT_P4)) {
  check(`token light ${name}: ${value}`, light[name] === value, `got ${light[name]}`);
}
const DARK_P4 = {
  "--p4-accent-text": "#c4b5fd",
  "--p4-gradient-hero": "linear-gradient(135deg, #0b1020 0%, #1e1b4b 52%, #4c1d95 100%)",
  "--p4-gradient-cta": "linear-gradient(135deg, #4338ca 0%, #7c3aed 100%)",
  "--p4-gradient-page": "linear-gradient(180deg, #0b1020 0%, #10191c 55%, #1a1033 100%)",
  "--p4-glass-bg": "color-mix(in srgb, #16213a 72%, transparent)",
  "--p4-glass-border": "color-mix(in srgb, #a78bfa 22%, #2c3f42)",
  "--p4-shadow-card": "inset 0 1px 0 rgb(255 255 255 / 0.05), 0 12px 30px -16px rgb(0 0 0 / 0.65)",
  "--p4-shadow-lift": "inset 0 1px 0 rgb(255 255 255 / 0.07), 0 20px 42px -18px rgb(0 0 0 / 0.75)",
  "--p4-shadow-pop": "0 28px 60px -20px rgb(0 0 0 / 0.80)",
  "--p4-glow": "0 0 0 1px rgb(167 139 250 / 0.28), 0 8px 36px -8px rgb(139 92 246 / 0.45)",
};
for (const [name, value] of Object.entries(DARK_P4)) {
  check(`token dark ${name}: ${value}`, dark[name] === value, `got ${dark[name]}`);
}
check(
  "tokens: Tailwind theme maps --color-p4-navy/violet",
  css.includes("--color-p4-navy: #0f1b3d;") && css.includes("--color-p4-violet: #5b21b6;"),
);
check(
  "tokens: glass opacity not below 78% light / 72% dark (contrast floor)",
  light["--p4-glass-bg"].includes("#ffffff 78%") && dark["--p4-glass-bg"].includes("#16213a 72%"),
);

// ---------- §2.3 contrast pairs, recomputed from globals.css ----------
// WCAG 2.x relative luminance, full precision (as test-contrast).
function luminance(hex) {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = rgb.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
const stops = (gradient) => gradient.match(/#[0-9a-f]{6}/gi) ?? [];
const worst = (fg, bgs) => Math.min(...bgs.map((bg) => contrast(fg, bg)));
function pair(name, fg, bgs, threshold) {
  const ratio = worst(fg, bgs);
  check(`contrast §2.3 ${name} >= ${threshold}:1 (worst stop)`, ratio >= threshold, `${ratio.toFixed(2)}:1`);
}

// Legacy brand values parsed from the @theme block (not re-typed).
const brand = Object.fromEntries(
  [...css.matchAll(/--color-brand-(\w+):\s*(#[0-9a-f]{6});/gi)].map((m) => [m[1], m[2]]),
);
const heroLight = stops(light["--p4-gradient-hero"]);
const heroDark = stops(dark["--p4-gradient-hero"]);
const ctaLight = stops(light["--p4-gradient-cta"]);
const ctaDark = stops(dark["--p4-gradient-cta"]);
const pageLight = stops(light["--p4-gradient-page"]);
const pageDark = stops(dark["--p4-gradient-page"]);

pair("white on hero gradient (light)", light["--p4-on-gradient"], heroLight, 4.5);
pair("white on hero gradient (dark)", light["--p4-on-gradient"], heroDark, 4.5);
pair("on-gradient-2 on hero gradient (light)", light["--p4-on-gradient-2"], heroLight, 4.5);
pair("on-gradient-2 on hero gradient (dark)", light["--p4-on-gradient-2"], heroDark, 4.5);
// Amber on hero: DESIGN.md §2.3 table claims 5.21:1 light worst
// stop, but recomputation gives 4.27:1 on #5b21b6 (5.21 is the DARK
// worst stop, #4c1d95). Amber is used on the hero ONLY as
// aria-hidden icons (Flame/Target in page.tsx), i.e. non-text, so
// the AA threshold is 3:1 — pinned as such; amber TEXT on the light
// hero violet end would NOT pass 4.5:1 and must not be introduced.
pair("amber icon (non-text) on hero gradient (light)", brand.amber, heroLight, 3);
pair("amber icon (non-text) on hero gradient (dark)", brand.amber, heroDark, 3);
pair("white on CTA gradient (light)", light["--p4-on-gradient"], ctaLight, 4.5);
pair("white on CTA gradient (dark)", light["--p4-on-gradient"], ctaDark, 4.5);
// Page wash: text sits directly on the wash on some surfaces, so
// ink/muted/link must pass at EVERY wash stop, both themes.
pair("ink on page wash (light)", brand.ink, pageLight, 4.5);
pair("muted on page wash (light)", brand.muted, pageLight, 4.5);
pair("link teal on page wash (light)", light["--link"], pageLight, 4.5);
pair("ink on page wash (dark)", "#e8efef", pageDark, 4.5);
pair("muted on page wash (dark)", "#9fb3b5", pageDark, 4.5);
pair("link on page wash (dark)", dark["--link"], pageDark, 4.5);
// Accent text on card/paper/glass (opaque glass fallback values per
// DESIGN.md §2.3: light glass ≈ #f7f8fd, dark glass #16213a).
pair("accent-text on card/paper/glass (light)", light["--p4-accent-text"], ["#ffffff", brand.paper, "#f7f8fd"], 4.5);
pair("accent-text on card/glass/navy (dark)", dark["--p4-accent-text"], ["#182628", "#16213a", light["--p4-navy-900"]], 4.5);
pair("ink+muted on light glass", brand.muted, ["#f7f8fd"], 4.5);
check(
  "contrast §2.3 ink on light glass + ink/muted on dark glass >= 4.5:1",
  contrast(brand.ink, "#f7f8fd") >= 4.5 &&
    contrast("#e8efef", "#16213a") >= 4.5 &&
    contrast("#9fb3b5", "#16213a") >= 4.5,
  `${contrast(brand.ink, "#f7f8fd").toFixed(2)}/${contrast("#e8efef", "#16213a").toFixed(2)}/${contrast("#9fb3b5", "#16213a").toFixed(2)}`,
);
// Non-text (border/glow/chart series): >= 3:1. Dark glow rgb(139 92
// 246) = #8b5cf6, parsed from the token so a value change re-checks.
const darkGlowHex = `#${dark["--p4-glow"].match(/rgb\((\d+) (\d+) (\d+) \//).slice(1)
  .map((n) => Number(n).toString(16).padStart(2, "0")).join("")}`;
check(
  "contrast §2.3 violet border/glow non-text >= 3:1 both themes",
  contrast(light["--p4-violet-600"], "#ffffff") >= 3 && contrast(darkGlowHex, "#182628") >= 3,
  `${contrast(light["--p4-violet-600"], "#ffffff").toFixed(2)}/${contrast(darkGlowHex, "#182628").toFixed(2)}`,
);
check(
  "contrast §2.3 chart violet series >= 3:1 both themes",
  contrast(ctaLight[ctaLight.length - 1], "#ffffff") >= 3 &&
    contrast(dark["--p4-glass-border"].match(/#[0-9a-f]{6}/i)[0], "#182628") >= 3,
);
// Focus ring: unchanged teal pair (purple focus was rejected, §1.4).
check(
  "contrast §2.3 focus ring unchanged (teal light / #7fd4d8 dark, >= 3:1)",
  light["--focus-ring"] === "#09555e" && dark["--focus-ring"] === "#7fd4d8" &&
    contrast(light["--focus-ring"], brand.paper) >= 3 &&
    contrast(dark["--focus-ring"], "#182628") >= 3,
);

// ---------- reduced-motion guards ----------
// CSS: one media block kills every .p4-* animation/transition.
const rmAt = css.indexOf("@media (prefers-reduced-motion: reduce)");
const rmBlock = rmAt > 0 ? braceBlock(css, css.indexOf("{", rmAt)) : "";
check(
  "reduced-motion CSS: media block kills .p4-* animation + transition",
  [".p4-card", ".p4-hero", ".p4-hero-orb", ".p4-btn-primary", ".p4-btn-ghost", ".p4-chip",
    ".p4-progress > i", ".p4-panel", ".p4-typing > i"].every((s) => rmBlock.includes(s)) &&
    rmBlock.includes("animation: none !important") &&
    rmBlock.includes("transition: none !important"),
);
check(
  "reduced-motion CSS: skeleton static (shimmer ::after hidden), toast opacity-only",
  rmBlock.includes(".p4-skeleton::after { display: none; }") &&
    rmBlock.includes(".p4-toast { animation: p4-fade-in"),
);
check(
  "reduced-motion CSS: hover/press transforms neutralised",
  rmBlock.includes(".p4-card:hover") && rmBlock.includes("transform: none"),
);
// motion.tsx: every helper consults useReducedMotion and plain-renders.
const motion = read("src/components/motion.tsx");
for (const helper of ["PageFade", "FadeIn", "Reveal", "Counter", "Magnetic", "Tilt"]) {
  const body = fnBody(motion, helper);
  check(
    `reduced-motion motion.tsx: ${helper} uses useReducedMotion + plain render`,
    body.includes("useReducedMotion()") &&
      (body.includes("if (reduce) return") || body.includes("reduce ? finalText")),
  );
}
check(
  "reduced-motion skeleton: ui Skeleton is .p4-skeleton, no animate-pulse",
  read("src/components/ui/skeleton.tsx").includes('cn("p4-skeleton", className)') &&
    !/className=\{cn\("[^"]*animate-pulse/.test(read("src/components/ui/skeleton.tsx")),
);

// ---------- no new dependency (DESIGN.md §5) ----------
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
  "package.json: dependencies unchanged (Motion + CSS only, no new deps)",
  JSON.stringify(pkg.dependencies) === JSON.stringify(EXPECTED_DEPS),
  JSON.stringify(pkg.dependencies),
);
check(
  "package.json: devDependencies unchanged",
  JSON.stringify(pkg.devDependencies) === JSON.stringify(EXPECTED_DEV_DEPS),
  JSON.stringify(pkg.devDependencies),
);

// ---------- §7 generated content split integrity ----------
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
  "split: generated notes deep-equal content.json notes (core+notes reconstruct minus bySubject)",
  JSON.stringify(notes) === JSON.stringify(content.notes),
);
// content-meta.ts: subjects/counts/titles must match content.json.
const meta = read("src/lib/content-meta.ts");
function metaJson(name) {
  const at = meta.indexOf(`export const ${name}`);
  const eq = meta.indexOf("=", at);
  const end = meta.indexOf(";\n", eq);
  // Generated TS literal: strip trailing commas for JSON.parse.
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
  "counts frozen: 8000 MCQs / 301 notes / 70 flashcards",
  content.counts.total === 8000 && content.counts.notes === 301 && content.counts.cards === 70 &&
    Object.values(notes).flat().length === 301 && core.flashcards.length === 70,
);
// Visible tracks/mocks (12/26): TEACHING_TRACK_IDS parsed from data.ts.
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

// ---------- AskBar: no NOTES import, hidden routes intact ----------
const askBar = read("src/components/AskBar.tsx");
const askImports = askBar.split("\n").filter((l) => /^\s*import\b/.test(l) || /^\s{2}\w+,?$/.test(l)).join("\n");
check(
  "AskBar: does not import NOTES (search index from content-meta NOTE_TITLES)",
  !/\bNOTES\b/.test(askImports) && askBar.includes("NOTE_TITLES") &&
    !askBar.includes("loadNotes"),
);
// Evaluate the real askBarVisible body (types stripped) — behaviour,
// not just source shape.
const visibleBody = askBar.match(/export function askBarVisible\([^)]*\)[^{]*\{([\s\S]*?)\n\}/)[1];
const askBarVisible = new Function("pathname", visibleBody);
check(
  "AskBar: hidden on /practice, /mock/*, /tutor; visible on /mock list + home; null hidden",
  askBarVisible("/practice") === false &&
    askBarVisible("/mock/zam1") === false &&
    askBarVisible("/tutor") === false &&
    askBarVisible("/mock") === true &&
    askBarVisible("/") === true &&
    askBarVisible(null) === false,
);

// ---------- motion/react importer allow-list ----------
const motionImporters = walk(join(ROOT, "src"))
  .filter((p) => /\.(ts|tsx)$/.test(p))
  .filter((p) => fs.readFileSync(p, "utf8").includes('from "motion/react"'))
  .map((p) => relative(ROOT, p))
  .sort();
check(
  "motion/react importers = motion.tsx + flashcards page only",
  JSON.stringify(motionImporters) ===
    JSON.stringify(["src/app/flashcards/page.tsx", "src/components/motion.tsx"]),
  motionImporters.join(", "),
);

// ---------- wrong-answer colour semantics (never green/violet) ----------
check(
  "verdict: .opt.picked teal, picked-correct green, picked-wrong red (exact rules)",
  css.includes(".opt.picked { border-color: var(--teal); border-width: 2px; }") &&
    css.includes(".opt.picked-correct { border-color: var(--green);") &&
    css.includes(".opt.picked-wrong { border-color: var(--red);"),
);
check(
  "verdict: no green/violet/purple on .opt.picked-wrong or .alert.red",
  !/\.opt\.picked-wrong \{[^}]*(green|violet|purple|#5b21b6|#7c3aed|#6d28d9)/.test(css) &&
    !/\.alert\.red \{[^}]*(green|violet|purple|#5b21b6|#7c3aed|#6d28d9)/.test(css) &&
    css.includes(".alert.red { border-color: var(--red);") &&
    css.includes(".alert.green { border-color: var(--green);"),
);
check(
  "verdict: --red/--green token values unchanged both themes",
  css.includes("--green: #1e7d46;") && css.includes("--red: #b3261e;") &&
    css.includes("--green: #4cc38a;") && css.includes("--red: #ff8a80;"),
);
check(
  "selection semantics stay teal: .p4-chip-selected uses selected tokens + teal border",
  /\.p4-chip-selected \{\s*background: var\(--selected-bg\);\s*color: var\(--selected-text\);\s*border-color: var\(--teal\);/.test(css),
);

// ---------- SW v4 + ToastHost once + flashcard keyboard ----------
check(
  "SW: CACHE_VERSION is etea-prep-v4",
  read("public/sw.js").includes('const CACHE_VERSION = "etea-prep-v4";'),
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
console.log(`\nAll UI/UX4 checks passed (${total} checks).`);
