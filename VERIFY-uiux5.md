# UI/UX Program 5 — "The Arch" Implementation (2026-12-27, local; NOT deployed)

Owner approved v2 visual direction 2026-12-27 ~11:24 PKT
(`~/workspace/uiux5/PROPOSAL-v2.md`, `SPEC-v2.md`, `preview-v2/`).
Deploy requires his separate approval. Parent verifies/pushes.

## Identity applied
Bab-e-Khyber arch abstracted: ArchMark (arch outline + amber keystone
dot), ArchGauge (progress along arch path), The Path (dotted nodes),
StreakChain (7 linked amber dots), hairline bars + end-cap dots,
forecast mini-columns, editorial type (30px tight greeting, eyebrows,
tabular numerals). Warm paper #FAFAF8, ink #16191D, one accent teal
#0B5F56, amber = time/streak/due only, red/green verdicts only; dark
green-tinted charcoal #0D100E, accent #4FB3A9. UI/UX4 navy/violet
gradient/glass/glow layer DELETED (tokens, classes, orbs, wash, tilt,
magnetic). Zero decorative gradients/glass/backdrop-filter (only
same-colour fill-sweep stops, suite-asserted identical).

## Per surface
- Shell: desktop opaque 248px sidebar (mark, ⌘K search, grouped nav,
  quiet due text, language/theme); mobile opaque top bar + sticky
  in-flow bottom nav (Home·Practice·Ask 48px teal circle·Mocks·More,
  safe-area, content never underlaps); Ask bottom sheet (mobile) /
  ⌘K palette (desktop), grouped results, index/behaviour unchanged
  (390 entries, tutor prefill-only); More opaque sheet; hidden on
  /practice, /mock/*, /tutor, /flashcards. Footer one line +
  disclosure (footerP1/P2/P3 verbatim). Toasts above bottom nav.
  One quiet badge system; alerts → quiet notes + disclosures verbatim.
- Home: eyebrow date + Display greeting + one-line state; ArchGauge
  overall (plan+mocks) beside solid-teal next-action card; today
  strip (StreakChain from real attempt dates, questions today,
  accuracy+denominator); subject mastery bars (weakest amber +
  Practise); 7-day revision forecast columns (FSRS due buckets);
  week Path nodes; Explore 8 ListRows real meta; corrections/pattern/
  tutor wording verbatim behind disclosures; counts derived in footer
  caption (8,000/301/70/12/26).
- Exam (QuizRunner/mock/practice): reserved sticky chrome, timer pill
  amber <5:00 red <1:00, answered-progress + keystone dot, eyebrow
  QUESTION n·SUBJECT, 60px arch-options letter chips fill-sweep, flag
  pill, reserved bottom bar, question map sheet/rail (answered/
  current/flagged, legend, submit), submit confirmation with
  unanswered summary, Restart in overflow (UI/UX3 inline confirm),
  results score once + MasteryBar subject rows + next actions,
  NO live mid-test score (grep-proven), keyboard A–D/F/arrows.
  Mock list grouped rows + quiet attempt status; scoring select moved
  to pre-start (same values/URL param/semantics). Practice subject
  rows + mastery + Continue·Round N resume, mode/timed chips.
- Flashcards: session ArchGauge, streak chain, centred 3D flip
  480ms, Urdu toggle chip (front_ur/back_ur, RTL in card), reserved
  grade bar disabled until reveal + intervals, wash+slide grading,
  keyboard 1–4/Space, session-complete full arch, deck ListRows.
- Tutor: typographic chat (no tutor bubble), sources footnote rows,
  one caption health line, arch-typing, quiet prompt chips, reserved
  sticky composer; API/fallback/prefill untouched.
- Plan: vertical Path 21 day-nodes, today expanded, task rows 44px,
  ArchGauge mini + progress, disclosure framing verbatim.
- Library: subject chips, note list rows, 680px reading panel,
  annotation only in reading view, audio preserved. Analysis: quiet
  stat numerals, token-coloured charts (teal/amber/neutral, solid
  neutral bars ≥3:1), topic mastery bars, disclosures verbatim.
  Review: calm queue, ArchGauge mini + exact 15/200 caption from live
  data. Topics/tracks/ZamungKor/issues/vacancies/links: one list-row
  language, provenance/official-syllabus wording verbatim (ZamungKor
  disclosure starts open), ≤2 quiet badges.

## Visualisations → real data (no fake stats)
ArchGauge % = (planDone + mocksAttempted)/(63 + visible mocks);
next action = existing engine; streak chain = attempt dates +
streakDays; today = attempts today/accuracy; mastery = per-subject
accuracy; forecast = FSRS dueAt buckets per day (read-only);
week path = plan completion; flashcards gauge = pos/queue;
review gauge = verified/total live.

## Animation catalogue implemented
Rise+fade entrance 420ms stagger ≤8 (calm opacity exam), gauge sweep
900ms + count-up, bars/columns grow 700ms, press scale .98, hover
pointer:fine ≤1px, sheet/palette 320ms + scrim, option fill-sweep
180ms, flashcard flip 480ms + grade wash/slide, streak/path soft
pulse (only infinite), quiet skeleton pulse. Motion 14 + CSS,
transform/opacity only, prefers-reduced-motion everywhere.
Removed: tilt, magnetic, parallax, orbs, animated gradients.

## Performance (prod serve, gzip JS first-load, before → after)
Home 417,774 → 418,379 (+605, +0.14%); mock 410,610 → 411,263;
flashcards 409,728 → 411,599; library 412,508 → 413,100; analysis
413,779 → 414,385; practice 419,233 → 423,075 (+3,842); tutor
411,882 → 412,764; plan 410,971 → 411,772. CSS gzip 11,922 → 13,299.
UI/UX4 content-split gains preserved (home ~418 KB vs pre-split
621 KB); no material regression; no new dependencies.

## Preservation checklist
Counts 8000/301/70/12/26 derived; banks/content.json/generated
byte-identical (hash-diff: no data files changed); FSRS, practice/
mock logic/scoring/deadline/resume/flags/trusted, tutor fallback,
API routes, search 390 + prefill-only, Quran audio, backup v6,
localStorage 25 keys (sidebar-collapse key ignored, not deleted),
trilingual (+21 keys, 770→791, glossary pins), RTL logical props,
AA contrast recomputed both themes (test-contrast + test-uiux5),
44px targets, focus rings, security headers, noindex. SW cache v5,
manifest colours v2. Wrong answers never green. No fake stats/name/
email, no ads/payment/external links, no mic.

## Verification (coordinator, independent)
- tsc clean; production build PASS (21 routes).
- Full battery: 5202 checks / 74 suites ALL GREEN (1394+1201+2551
  chunks + qa-540 53; one uiux2 pin updated by coordinator for solid
  chart bar and re-run green — totals unchanged). Baseline 5075/73.
- New test-uiux5.mjs 160 checks, fail-proofed (token flip → exactly
  1 failure → byte-identical restore). 22 suites pin-updated,
  deliberate-change only, none weakened.
- Prod smoke: 15 routes 200, home counts + heading present, SW v5,
  manifest #0B5F56/#FAFAF8. HTTP-level; no browser visual QA on VM.

## Push set (69 files)
package.json (test:uiux5 entry), public/manifest.webmanifest,
public/sw.js, CHANGELOG.md, VERIFY-uiux5.md,
scripts/test-uiux5.mjs (new) + 22 modified suites (contrast,
idiomatic-urdu, lazy-banks, phase2-flashcards, phase3-analysis,
phase3-practice-ui, phase3-timed, phase4-organize, phase4a, rtl,
stage3, stage4a-pwa, stage4b-audio, step2a, step2b, step2fixes,
step3b-audit1, tier4, uiux, uiux2, uiux3, uiux4),
src/app/globals.css, layout.tsx + 16 route pages (page, analysis,
flashcards, issues, library, links, mock, mock/[id], plan, practice,
review, topics, tracks, tracks/[id], tutor, vacancies, zamungkor),
src/components/Arch.tsx (new) + AnalysisCharts, AppShell, AskBar,
Footer, NoteAudioExamples, ProvenanceBadge, PwaInstall,
PwaUpdateBanner, QuizRunner, ShellTopbar, Sidebar, StatusBadges,
StickyPlayer, Toast, motion, ui/{badge,button,card,input,skeleton},
src/lib/i18n.tsx.

## Owner-visible changes / phone-check flags
Whole visual identity changes (navy/violet glass gone → warm paper/
teal arch); bottom nav replaces floating Ask pill; Ask = sheet;
sidebar collapse rail removed (desktop always expanded); mock
scoring choice now on pre-start screen; mid-test live score removed
(approved); library subject select → chips, annotation in reading
view; tutor provider list → one health caption; footer one line +
disclosure. Phone check: 360/390/430 both themes + Urdu RTL, bottom
nav vs keyboard/player/toasts, Ask sheet, exam chrome/map/submit,
flashcard grade bar, gauge/path/streak rendering, dark parity.
Topics-page QuizRunner exit goes to /practice (flagged).
