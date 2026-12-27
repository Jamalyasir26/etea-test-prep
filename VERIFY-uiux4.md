# UI/UX Program 4 — Premium Transformation — Verification Report

**Date:** 27 Dec 2026 · **Owner authorization:** 2026-12-27 ~09:01 PKT (after technical audit review)
**Baseline:** remote HEAD `9844ec4e` (UI/UX3), battery 4979 checks / 72 suites, counts 8000/301/70/12/26
**Status:** complete locally. **NOT pushed/deployed** — production deploy reserved to owner approval (parent pushes).
**Design contract:** `~/workspace/uiux4/DESIGN.md` (631 lines; §1–5 paused memo reviewed + §6–9 coordinator completion)
**Audit:** `~/workspace/etea-technical-audit-2026-12-27.md` (Vercel Hobby kept, no migration, no paid services)

## What was redesigned (per surface)

Additive premium system over the proven teal/paper/amber identity: `--p4-*` navy→indigo→violet
tokens (exact values in DESIGN §2.2), gradient hero surfaces, pale/deep page wash, selective
glass (blur budget: 2 steady layers/viewport, 8px mobile), 20px card radius, layered shadows/glow,
type scale classes. **No existing token value changed**; all UI/UX2 AA fixes intact (test-contrast
156/156). Teal stays primary/link/focus/selected; violet is never a status/verdict colour;
wrong answers never green (suite-pinned).

- **Shell:** sidebar gradient + violet active bar (teal selected + aria-current kept), due card
  with Counter; glass topbar, account menu glass panel + gradient segmented pill; AskBar glass
  pill + focus glow + gradient send (logic/search/prefill-only untouched, hidden routes intact);
  footer gradient hairline; StickyPlayer/PWA glass; ToastHost mounted once; PageFade calm
  (opacity-only) on /practice + /mock/*.
- **Home dashboard:** `.p4-hero` (greeting, pinned h1, exact derived counts line
  "8000 MCQs · 301 notes · 70 flashcards · 12 teaching post tracks · 26 mocks", streak chip,
  next-action gradient CTA + Magnetic desktop, orbs desktop, gradient drift). 8 cards
  `.p4-card` + Tilt desktop + violet icon tiles (ZamungKor gradient-border featured).
  **New real-data panels:** daily progress (MCQ questions attempted today from stored attempts;
  no invented daily goal/bar), overall preparation (plan done/63 % + distinct mocks attempted
  /26), upcoming revision (due now + tomorrow + next-7-days from stored FSRS dueAt via existing
  forecastDue, read-only). Stat Counters, animated plan progress, Reveal below fold.
- **Exam surfaces (calm contract):** practice/mock/zamungkor segmented chips (44px, teal
  selected), `.p4-card-static`, `.opt` 14px radius with verified zero layout shift on picked
  border, progress scaleX, skeleton loading, results static (no counters), verdict semantics
  byte-identical. ZamungKor hero-lite. Flashcards: flip preserved exactly, gradient border when
  flipped, grade buttons teal/secondary (not green/red), **keyboard 1–4** with typing/modifier/
  repeat guards + trilingual hint, `.p4-empty` states.
- **Remaining pages:** library (opaque filter card, h3→h2, toast-only save feedback, honest
  notesLoadFailed strings), plan (segmented toggle, Counter, today gradient-border, Reveal cap 6),
  analysis (Counters, tables wrapped, charts `next/dynamic`, animation reduced-motion aware,
  audited fills unchanged, no invented series), tutor (radius-20 bubbles, typing dots, glass
  composer, no mic, prefill-never-autosends), tracks hero-lite, vacancies sticky-header tables,
  review/issues/topics/links consistent cards/empty states/heading fixes.
- **Primitives:** Button 44px structural + press feedback, Card 20px + p4 shadow, Input 14px,
  Skeleton shimmer with reduced-motion guard (fixes pre-existing defect). OpenGraph metadata
  added; noindex posture preserved.

## Animations (Motion 14.12.0 existing + CSS; zero new dependencies)

Page transitions (calm on exam routes), staggered entrances (cap 8), scroll Reveal
(whileInView once), hero gradient drift + orb float/parallax (desktop), number Counters
(tabular, aria-label final), progress scaleX, card hover lift + Tilt ≤4° + Magnetic ≤6px
(desktop pointer:fine only), press feedback, panel entrances, skeleton shimmer, icon
micro-motion, flashcard flip (existing), chart entrance 600ms, toast slide. **prefers-reduced-motion
respected everywhere** (helpers plain-render, one CSS media block, skeleton static, counters
final instantly). GSAP/Lenis/Lottie evaluated and rejected (DESIGN §5) — duplicate weight/risk.

## Performance — content.json split (measured, prod build + local serve)

Method: fetch route HTML, sum referenced `/_next/static` script bytes raw+gzip from `.next`
(`~/workspace/uiux4/measure-routes.mjs`). BEFORE at HEAD 9844ec4e; AFTER final tree.

| Route | JS raw before → after | JS gzip before → after |
|---|---|---|
| `/` | 2,178,838 → **1,450,404** (−728,434) | 621,339 → **420,541** (−200,798, −32%) |
| `/practice` | 2,183,855 → 1,454,889 | 622,890 → 422,072 |
| `/mock` | 2,156,129 → 1,424,110 | 614,629 → 413,380 |
| `/zamungkor` | 2,152,831 → 1,421,328 | 613,369 → 412,124 |
| `/flashcards` | 2,153,306 → 1,422,696 | 613,418 → 412,450 |
| `/library` | 2,160,794 → 1,429,602 | 616,252 → 415,261 |
| `/plan` | 2,156,767 → 1,425,217 | 614,724 → 413,707 |
| `/analysis` | 2,559,286 → **1,440,842** (−1,118,444) | 727,454 → **416,505** (−310,949, −43%) |
| `/tutor` | 2,159,933 → 1,428,202 | 615,763 → 414,619 |
| `/tracks` | 2,150,624 → 1,418,149 | 612,634 → 411,242 |

CSS: 49,926/9,138 → 64,367/12,023 gzip (+2,885 gzip design system, repaid ~70× by JS savings).
Total static JS 16,075,395/58 files → 16,124,794/59 (notes lazy chunk is the +1 file).
Home HTML 60,806 → 68,081 (dashboard panels SSR).

How: `content.json` stays source of truth (content byte-identical). Prebuild generator
(`scripts/generate-content-split.mjs`, committed outputs like bank-manifest) writes
`src/data/generated/content-core.json` (all sections except notes + dead bySubject),
`src/data/generated/notes.json` (verbatim), `src/lib/content-meta.ts` (subjects/counts/
trilingual titles). data.ts imports core sync (all sync exports identical), `loadNotes()`
dynamic-import promise-cached (banks pattern); library + tutor `retrieve()` await it
(ranking verified identical); AskBar index from meta (still exactly 390 entries); home/ledger
counts from meta. AnalysisCharts via `next/dynamic` (Recharts out of first load).
Flashcards stay in core (43 KB; Sidebar due-count needs them every page — documented trade-off).
No Lighthouse scores claimed (no CLI/field data — audit §5); bundle numbers above are measured.

**Offline/PWA:** SW `CACHE_VERSION` v3→v4, header comment honest: notes chunk cache-first after
first library/tutor fetch (same contract as MCQ banks — opened once online ⇒ offline OK);
search meta in shell so AskBar works offline without notes chunk. Manifest + SW + robots 200 in
smoke. Offline wording in tutor string corrected to match. Full offline behaviour can only be
finally verified on the owner's phone after deploy.

## Features preserved / logic untouched

8000 MCQs, practice engine, mocks, FSRS, tutor/explain/plan APIs, search (390 entries),
library, Quran audio, analysis, backup v6, PWA, trilingual (10 new keys, 760→770; reuse
noNotesMatch/annotationSaved/close), 25 localStorage keys unchanged (zero new keys), exam
logic/scoring/content/religious material untouched, counts 8000/301/70/12/26 derived.
Deliberate small changes: roman glossary fix "Waajib/Wajib dohrai" → "Dohraai ke liye tayyar"
(guide §2.A; en/ur untouched); library save feedback toast-only; heading-order h3→h2 fixes.
generateStaticParams for /mock/[id] + /tracks/[id] assessed and skipped (client routes;
would change hidden/unknown-id behaviour) — documented in code.

## Verification (coordinator, independent)

- Diff vs remote HEAD 9844ec4e (fresh clone): 76 entries; **no bank/content.json changes**.
- Build PASS (23 routes), `tsc --noEmit` clean.
- **Full battery: 5,075 checks / 73 suites ALL GREEN** (1377 + 1309 + 2336 + qa-540 53/53),
  +96/+1 vs baseline. New `test-uiux4.mjs` 90 checks (tokens, §2.3 contrast recomputed,
  reduced-motion, deps unchanged, split integrity, motion importers, AskBar routes,
  wrong-answer semantics, SW v4, ToastHost, keyboard guards), fail-proofed (temp token
  change → exactly 1 fail → byte-identical restore).
- 29 suites' pins updated as deliberate-change only, none weakened (full list in worker
  reports / COORD-LOG; includes NOTES→await loadNotes() migration in 15 suites).
- Prod smoke (port 3115, killed, port free): 20 routes 200 incl. /mock/zam4, /tracks/tt,
  manifest, sw.js (v4), robots; home h1 + exact counts line present; 0 server errors.
  HTTP-level only — no browser console access locally; live phone pass is parent's.
- Memo correction: amber on light hero worst stop is 4.27:1 (not 5.21) — aria-hidden icons
  only, non-text AA pass; amber text there is forbidden and suite-warned.

## Push set (79 files)

package.json, public/sw.js, CHANGELOG.md, VERIFY-uiux4.md,
scripts/generate-content-split.mjs, scripts/test-uiux4.mjs (new) + 29 modified suites
(test-idiomatic-urdu, test-lazy-banks, test-phase3-practice-ui, test-phase4-library,
test-phase4-organize, test-phase4a, test-phase4b1, test-phase4b2, test-provenance,
test-retrieval, test-rtl, test-stage3, test-stage4a-pwa, test-stage5a–g, test-step2a,
test-step2b, test-step2fixes, test-step3b-audit2, test-tier4, test-trilanguage,
test-uiux, test-uiux2, test-uiux3),
src/app/{page,layout,globals.css} + analysis/flashcards/issues/library/links/mock/
mock/[id]/plan/practice/review/topics/tracks/tracks/[id]/tutor/vacancies/zamungkor pages,
src/components/{AnalysisCharts,AppShell,AskBar,Footer,NoteAudioExamples,PwaInstall,
PwaUpdateBanner,QuizRunner,ShellTopbar,Sidebar,StickyPlayer,Toast(new),TutorHealth,motion}.tsx
+ ui/{button,card,input,skeleton}.tsx,
src/lib/{banks,data,i18n,ledger}.ts(x) + content-meta.ts (new),
src/data/generated/{content-core,notes}.json (new).

## Flags for owner / live phone check

- Visual identity: navy/violet premium layer over teal identity (not a full rebrand);
  light mode elegant wash, dark mode deep navy. Judge on phone in both modes + Urdu RTL.
- Check 360px: hero, dashboard panels, AskBar vs keyboard, drawer glass, cards 1-column.
- Library first open downloads notes chunk (~750 KB raw, cached after); offline notes only
  after that first load (same as practice banks). Search works before that.
- Toasts now confirm annotation save / backup / plan reset.
- Flashcard keyboard 1–4 (desktop); hint line under grade buttons.
- Roman wording change: flashcard due label now "Dohraai ke liye tayyar".
- Blur: transient third glass layer when menu/results/drawer/player open (memo-specified).
- Vercel deployment: NOT done — parent pushes on owner approval, then live-verifies.
