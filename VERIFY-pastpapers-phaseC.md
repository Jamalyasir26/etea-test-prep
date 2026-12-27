# Past Papers Concept Expansion — Phase C (2025 papers) — VERIFY

**Status:** complete locally. **NOT pushed/deployed** — parent verifies, owner approves deploy.
**Owner order:** 2026-12-27 ~12:27 PKT — "Past papers ke concepts nikaal kar practice mein add karo", esp. Apr–Jul 2025 TT/AT/Qari papers from latest research (`~/workspace/research_notes/etea-latest-past-papers-material-20261227-0718/report.md`).
**Base:** remote HEAD `b098c324` (UI/UX5). Battery baseline 5200 checks / 74 suites (parent count).

## Copyright discipline

Concept extraction only: short concept phrases (topic/fact/skill) recorded in the ledger; every question/option/explanation authored in original words. No exact copies, no PDF downloads/hosting, no source answer keys trusted or recorded — every fact independently verified as standard knowledge before authoring. Labels byte-identical to Phases A/B:
- PPT: `Original practice question based on past-paper topics — not the actual paper`
- PPR: `Same concept as a past-paper question, reworded in a different style — not the actual paper`

## Inventory (worker report: `~/workspace/pastpapers/phaseC-inventory.md`)

- EduDesk full index inventoried (46 files, ~50 papers, 5,388 Qs, 2019–2025; TT 5/600, AT 2/170, Qari 1/53, bulk Apr–Jul 2025, 6 CBT recalls, newest PST recall 6 Dec 2025) — metadata only; scans not downloaded/read.
- Readable typed papers sampled: EducationInKarachi TT 26 Apr 2025, TT 30 May 2025, AT 13 Apr 2025, Qari 13 Apr 2025, PST 9 Jul 2025, CT-IT 12 Apr 2025; PakExamMCQs TT 26 Apr + Qari 13 Apr (subject breakdowns); TestKaro recalls (TT ×2, Qari, CT-IT, PST). Same dated paper across sites counted once. YouTube HTN/MK title/description level only, no concepts extracted.
- Dedup basis: concept ledger (319) + bank conceptIds incl. 151 `tb-*` textbook concepts. **159 distinct concepts classified in the readable sample → 107 NEW, 52 already covered.**
- NEW by subject: Islamiyat 31, Urdu 12, Tajweed/Quran 10, Science 10, Pedagogy 9, Maths 8, Pak Studies 7, Arabic 6, English 6, GK 3, IT 3, Social Studies 2. List: `~/workspace/pastpapers/phaseC-new-concepts.json`.

## Authored

- 107 concepts → **106 authored** (1 skipped: "Number of Ghazwat led in person" — totals vary 25–29 between Seerat sources, no undisputed answer). Disputed-count concepts angled to the undisputed fact (e.g. first Abyssinia migration asks the leader; second Aqabah asks the two women); hedged wording where sources vary (Hilf al-Fudul "about 20", Mu'tah martyrs "commonly reported 12", kafan sheets framed as commonly taught Hanafi fiqh, distinctions narration framed as "a well-known narration… five"). No Hadith numbers/references, invented dates or quotes.
- **+106 PPT items** `PPT-501..PPT-606` + **+106 PPR twins** `PPR-501..PPR-606`, conceptIds `pp25-<code>-<nn>`, provenance `past-paper-concept`, source `Original content — concept-extracted from past-paper topic reports (research 2026-12-27)`, evidence carried in `syllabusClause`. Ledger appended 319 → 425 entries (`PP25-*`).
- Full trilingual (EN/Urdu/Roman question, options, explanation); honorifics ﷺ/رضی اللہ عنہ in Urdu, spelled-out Roman, zero Latin abbreviations; glossary held (تدریسیات, سورت, نمبر). All `verified:false`, `reviewStatus:"draft"` — owner verifies religious items himself; /review 15/200 untouched.
- Twins follow the strict Phase B contract: identical option set (all 3 languages, reordered only), identical correct option text, different question + explanation wording in all 3 languages, provenance fields inherited. (First authoring pass reworded options/inverse angles; all 106 twins rewritten to contract and re-validated.)
- Stage-5G verbatim rules applied to new items: Arabic-script runs copied verbatim into Urdu/Roman fields (options_ur verbatim, roman transliteration + verbatim in parentheses), digit runs preserved (PPT/PPR-531 digit options, PPT/PPR-569 "10").

## New totals

- pastpapers 500 → **606**, pastpapers_reworded 500 → **606**, site total **8000 → 8212 MCQs** (owner-authorized). Notes 301, flashcards 70, tracks 12 visible, mocks 26 visible — unchanged. Mock fixed-ID lists unaffected (no PPT/PPR ids in mocks).
- Count surfaces updated: `content.json` counts + bySubject indexes, generated `content-core.json` + `bank-manifest.ts` regenerated via prebuild, layout metadata "8212 MCQs". Home counts derive (smoke shows "8,212 MCQs").

## Verification (coordinator, independent)

- Diff vs HEAD `b098c324`: 45 files + this report + CHANGELOG = **47 push set**. No UI/logic changes except layout metadata count; bank files + content.json + generated core + manifest + 39 test scripts (pin updates).
- Build PASS, `tsc --noEmit` clean.
- **Full battery: 5,204 checks / 74 suites ALL GREEN** (1423 + 1334 + 2394 + qa-540 53/53; baseline 5200/74, +4 = new Phase C pins in test-pastpapers §10: 106 pp25 items each bank, labels, conceptId uniqueness + ledger presence, positional twin alignment).
- Pin updates deliberate-change only, none weakened: count pins 8000→8212 / 500→606 across 39 suites (phase1 ×14, stage5a–g, phase4*, step*, uiux4/5, lazy-banks, provenance twin-sharing 451→557, explanationEn 1084→1296, label counts 349→455, correctIndex balance bounds 100..140→120..170 for 586 new items, qa-540 EXPECTED map). One mechanical-replace casualty caught and reverted: test-timeouts `PROVIDER_TIMEOUT_MS === 8000` (not a count).
- Prod smoke (port 3123, killed after, port free): home/practice/mock 200, home shows 8,212 MCQs. HTTP-level only.
- Pre-existing flags untouched (PPT-119 explanation_roman="medium", PPT-034, PPR-444, PPR-384 vs PAK-415) — not worsened.

## Limitations (honest yield)

- EduDesk scanned papers unreadable as text and not downloaded — complete 2025 TT division papers / Qari 53-Q file contributed metadata only. Typed-paper sampling read ~half of each paper (pagination), so **107 NEW is a floor, not a total**; more concepts likely exist in unread portions.
- Recall lists are candidate memory; PakExamMCQs mixes disclosed practice items; EIK pagination runs past stated counts (Qari pool attribution uncertain). Concepts treated as topic evidence only; facts verified independently.
- New religious items (Islamiyat 30, Tajweed 10, Arabic 6) are draft/unverified pending owner review, like all bank content.

## Push set (47 files)

`src/data/banks/pastpapers.json`, `src/data/banks/pastpapers_reworded.json`, `src/data/content.json`, `src/data/generated/content-core.json`, `src/lib/bank-manifest.ts`, `src/app/layout.tsx`, `VERIFY-pastpapers-phaseC.md`, `CHANGELOG.md`, `scripts/qa-540.mjs` + 38 modified test suites (test-lazy-banks, test-pastpapers, test-phase1-* ×14, test-phase4-library, test-phase4a, test-phase4b1, test-phase4b2, test-provenance, test-retrieval, test-stage5a–g, test-step2b, test-step2fixes, test-step3a, test-step3b-audit1, test-step3b-audit2, test-trilanguage, test-uiux4, test-uiux5, test-zamungkor-section).

**Awaiting owner deploy approval** — parent pushes single controlled commit + live-verifies on his word.
