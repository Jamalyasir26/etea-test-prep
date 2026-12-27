// Library — notes with "Recall first" prompts.
// Stage 1 P0.3 — owner annotations: a private text field on each note,
// stored locally only. Annotations are NEVER sent to the AI tutor unless
// the owner enables the opt-in below (default OFF).
//
// Step 2b — scoped search with a matching count + an explicit "Search
// all subjects" option; subject/query preserved in the URL (?subject=
// & ?q=) so tutor citations deep-link here; an "English source text"
// label where no translation exists; related MCQ / flashcard / plan
// deep links on every note.
//
// Note bodies load lazily (loadNotes chunk) with a skeleton/status
// state and a failure/retry state; subjects and counts come from the
// generated meta in the shell bundle.
//
// UI/UX5 v2 — chip subject selector, note list rows, and a 680px
// reading panel per expanded note (annotation field lives in the
// reading panel only; audio examples stay visible on the row).
"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  flashcardCategoryForNote,
  loadNotes,
  noteBankKey,
  NOTE_COUNTS,
  NOTE_SUBJECTS,
  resolveNoteView,
  type Note,
  type Notes,
} from "@/lib/data";
import { Skeleton } from "@/components/ui/skeleton";
import { planDayForSubject } from "@/lib/plan";
import { lri, useLang } from "@/lib/i18n";
import { ChevronDown, Search } from "lucide-react";
import { Eyebrow } from "@/components/Arch";
import { toast } from "@/components/Toast";
import NoteAudioExamples from "@/components/NoteAudioExamples";
import ProvenanceBadge from "@/components/ProvenanceBadge";
import {
  loadAnnotationOptIn,
  loadAnnotations,
  saveAnnotation,
  setAnnotationOptIn,
} from "@/lib/tracking";

// Step 2b — the "Search all subjects" select value. Also the ?subject=
// URL value for the all-subjects scope.
const ALL_SUBJECTS = "all";

function LibraryInner() {
  const { lang, t, tf } = useLang();
  const params = useSearchParams();
  // Subjects/counts come from the generated meta in the
  // shell bundle; the note bodies are a lazy chunk (loadNotes below),
  // so the deep-link scope validates synchronously exactly as before.
  const subjects = useMemo(() => [...NOTE_SUBJECTS].sort(), []);
  // Step 2b — initial scope/query from the URL (tutor citations link
  // here). An unknown subject falls back to the first subject, never
  // a guessed one; "all" selects the all-subjects scope.
  const [subject, setSubject] = useState(() => {
    const s = params.get("subject") ?? "";
    if (s === ALL_SUBJECTS) return ALL_SUBJECTS;
    return s && NOTE_COUNTS[s] !== undefined ? s : (subjects[0] ?? "");
  });
  const [query, setQuery] = useState(() => params.get("q") ?? "");
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  // Stage 1 P2 (B07) — annotations + opt-in load after mount, not in the
  // state initializers: the loaders return empty/false during SSR but
  // the stored values on the client, which mismatched the prerendered
  // textarea values and the opt-in checkbox whenever stored values
  // existed. The first render matches the server HTML; stored values
  // appear immediately after mount.
  const [annotations, setAnnotations] = useState<Record<string, string>>({});
  const [optIn, setOptIn] = useState(false);
  useEffect(() => {
    setAnnotations(loadAnnotations());
    setOptIn(loadAnnotationOptIn());
  }, []);
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  // Lazy notes chunk (banks.ts pattern): skeleton +
  // role=status while loading, failure/retry state if the chunk cannot
  // load (e.g. offline before the first online library visit — the
  // chunk is service-worker cached after that first fetch). Subject
  // and query state above are untouched by the load, so tutor-citation
  // deep links land on the same scope once notes arrive.
  const [notesData, setNotesData] = useState<Notes | null>(null);
  const [loadError, setLoadError] = useState<"offline" | "error" | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  useEffect(() => {
    let live = true;
    setNotesData(null);
    setLoadError(null);
    loadNotes().then(
      (loaded) => {
        if (live) setNotesData(loaded);
      },
      () => {
        if (live)
          setLoadError(
            typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "error",
          );
      },
    );
    return () => {
      live = false;
    };
  }, [retryNonce]);

  // Step 2b — keep the scope/query in the URL (shareable state) without
  // navigating: replaceState only, so typing never reloads the page.
  useEffect(() => {
    const sp = new URLSearchParams();
    sp.set("subject", subject);
    if (query.trim()) sp.set("q", query.trim());
    window.history.replaceState(null, "", `/library?${sp.toString()}`);
  }, [subject, query]);

  const scoped = useMemo(() => {
    const scopes = subject === ALL_SUBJECTS ? subjects : [subject];
    const out: { note: Note; subject: string; key: string }[] = [];
    for (const s of scopes) {
      for (const n of notesData?.[s] ?? []) out.push({ note: n, subject: s, key: `${s}||${n.title}` });
    }
    return out;
  }, [subject, subjects, notesData]);

  const notes = useMemo(() => {
    if (!query.trim()) return scoped;
    const q = query.toLowerCase();
    return scoped.filter((e) => (e.note.title + " " + e.note.body).toLowerCase().includes(q));
  }, [scoped, query]);

  function toggleOptIn(on: boolean) {
    setOptIn(on);
    setAnnotationOptIn(on);
  }

  function saveNoteAnnotation(key: string) {
    const text = drafts[key] ?? annotations[key] ?? "";
    saveAnnotation(key, text);
    setAnnotations(loadAnnotations());
    // Save feedback is the toast ONLY (no inline "saved" span;
    // feedback must not appear twice).
    toast(t("annotationSaved"));
  }

  return (
    <div>
      <Eyebrow>{t("library")}</Eyebrow>
      <h1 className="arch-display tw:mt-1">{t("libraryTitle")}</h1>
      <p className="muted tw:mt-2">
        {t("libraryIntro1")} <b>{t("recallFirst")}</b> {t("libraryIntro2")}
      </p>
      {/* Annotation opt-in: a quiet note, not a card. The checkbox row
          is a 44px target; wording verbatim. */}
      <div className="arch-note">
        <label className="tw:flex tw:min-h-11 tw:items-center tw:gap-2">
          <input
            type="checkbox"
            className="tw:size-5 tw:shrink-0"
            checked={optIn}
            onChange={(e) => toggleOptIn(e.target.checked)}
          />
          <b>{t("optInLabel")}</b>
        </label>
        <p className="muted tw:mb-0">{t("optInDesc")}</p>
      </div>
      {/* UI/UX5 v2 — chip subject selector (same setSubject state and
          ?subject= URL sync as the old select; counts tabular) plus a
          full-width search field. Chips wrap, so nothing is hidden
          off-screen at 360px. */}
      <div role="group" aria-label={t("subjectWord")} className="tw:mt-5 tw:flex tw:flex-wrap tw:gap-2">
        <button
          type="button"
          aria-pressed={subject === ALL_SUBJECTS}
          className={`arch-chip${subject === ALL_SUBJECTS ? " arch-chip-selected" : ""}`}
          onClick={() => setSubject(ALL_SUBJECTS)}
        >
          {t("searchAllSubjects")}
        </button>
        {subjects.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={subject === s}
            className={`arch-chip${subject === s ? " arch-chip-selected" : ""}`}
            onClick={() => setSubject(s)}
          >
            <span dir="ltr">
              {s} · <span className="arch-num">{NOTE_COUNTS[s]}</span>
            </span>
          </button>
        ))}
      </div>
      <div className="tw:relative tw:mt-3">
        <Search
          size={18}
          aria-hidden="true"
          className="tw:pointer-events-none tw:absolute tw:start-3 tw:top-1/2 tw:-translate-y-1/2 tw:text-[var(--muted)]"
        />
        <input
          type="text"
          placeholder={t("searchNotesPlaceholder")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label={t("searchNotesLabel")}
          className="tw:min-h-11 tw:w-full tw:rounded-xl tw:ps-10"
        />
      </div>
      {/* Notes chunk states. Loading: status text + skeleton cards
          (aria-hidden; the status line announces). Failure: quiet
          error note + retry (loadNotes evicts its failed promise, so
          retry really re-fetches), with the dedicated
          notesLoadFailed / notesLoadFailedOffline strings. */}
      {loadError !== null ? (
        <div className="arch-note arch-note-error" role="alert">
          <p>{t(loadError === "offline" ? "notesLoadFailedOffline" : "notesLoadFailed")}</p>
          <button className="arch-btn-quiet" onClick={() => setRetryNonce((n) => n + 1)}>
            {t("retryButton")}
          </button>
        </div>
      ) : notesData === null ? (
        <div role="status">
          <p className="muted">{t("loadingNotes")}</p>
          {[0, 1, 2].map((i) => (
            <div className="arch-card-static tw:my-3" key={i} aria-hidden="true">
              <Skeleton className="tw:h-6 tw:w-2/3" />
              <Skeleton className="tw:mt-3 tw:h-4 tw:w-full" />
              <Skeleton className="tw:mt-2 tw:h-4 tw:w-1/2" />
            </div>
          ))}
        </div>
      ) : (
        <>
      {/* Step 2b — matching count, always shown: the scoped total when
          no query is typed, the match count + query when searching. */}
      <p className="muted arch-num tw:mt-4">
        {query.trim() ? (
          <span dir="auto">{tf("libraryMatchCountQuery", { n: notes.length, q: lri(query.trim()) })}</span>
        ) : (
          <span dir="auto">{tf("libraryMatchCount", { n: notes.length, total: scoped.length })}</span>
        )}
      </p>
      {/* UI/UX2 M28 — the no-match state gets an action: clear the
          query and broaden to all subjects (the existing
          searchAllSubjects string — no new wording). */}
      {notes.length === 0 && (
        <div className="arch-empty tw:my-3">
          <p>{t("noNotesMatch")}</p>
          <button
            className="arch-btn-quiet"
            onClick={() => {
              setQuery("");
              setSubject(ALL_SUBJECTS);
            }}
          >
            {t("searchAllSubjects")}
          </button>
        </div>
      )}
      <ul className="arch-list">
      {notes.map((e, noteIndex) => {
        const n = e.note;
        const isHidden = hidden[e.key] ?? true;
        const draft = drafts[e.key] ?? annotations[e.key] ?? "";
        // Stage 5 — item-level resolution of the flat _ur/_roman
        // fields: a note renders translated title/body ONLY when both
        // fields for the language exist; otherwise the full English
        // note renders (never a mix). The storage key and annotation
        // lookup stay on the ORIGINAL English title, so stored
        // annotations are unaffected by the display language.
        const shown = resolveNoteView(n, lang);
        // Step 2a — stable id for the reveal control's aria-controls:
        // the note key sanitized + the list index (the key alone can
        // contain spaces/punctuation, which are invalid in an id).
        const bodyId = `note-body-${noteIndex}-${e.key.replace(/[^a-zA-Z0-9_-]+/g, "-")}`;
        // Step 2b — related deep links: practice drill for this
        // subject's bank (omitted when no exact bank exists, e.g.
        // Drawing/PE), flashcards (category-scoped when the subject
        // IS a flashcard category, else the plain page), and the first
        // plan day mentioning the subject (omitted when none does).
        const bankKey = noteBankKey(e.subject);
        const flashCategory = flashcardCategoryForNote(e.subject);
        const planDay = planDayForSubject(e.subject);
        return (
          <li key={e.key} className="tw:border-b tw:border-[var(--line2)] tw:py-4">
            <div className="tw:flex tw:items-start tw:justify-between tw:gap-3">
              <div className="tw:min-w-0 tw:flex-1">
                {/* Note titles are h2 (page h1 -> note h2). */}
                <h2 dir="auto" className="arch-heading">{shown.title}</h2>
                {/* Meta row: subject (all-subjects scope only), source
                    as a quiet line, and at most two quiet badges —
                    provenance + translation status. */}
                <p className="muted tw:mt-1 tw:flex tw:flex-wrap tw:items-center tw:gap-x-2 tw:gap-y-1">
                  {subject === ALL_SUBJECTS && <span dir="ltr">{e.subject}</span>}
                  {n.source && <span dir="auto">{n.source}</span>}
                  {/* Provenance badge (renders only when the note
                      carries a sourceKind, e.g. the 15
                      concept-extracted notes). */}
                  <ProvenanceBadge source={n.source} sourceKind={n.sourceKind} syllabusClause={n.syllabusClause} />
                  {/* Translation status: in Urdu/Roman mode, notes
                      without a translation for that language are
                      labelled as English source text, so the English
                      is never mistaken for a missing translation.
                      Translated notes carry the literal
                      "[Auto-Translated]" badge instead (same literal
                      in all languages; accessible label via i18n;
                      Latin literal isolated LTR for RTL mode). */}
                  {lang !== "en" && !shown.translated && (
                    <span className="badge grey">{t("englishSourceText")}</span>
                  )}
                  {shown.translated && (
                    <span
                      dir="ltr"
                      className="badge grey"
                      title={t("autoTranslatedBadgeAria")}
                      aria-label={t("autoTranslatedBadgeAria")}
                    >
                      [Auto-Translated]
                    </span>
                  )}
                </p>
              </div>
              {/* ONE reveal control with aria-expanded + aria-controls;
                  the body is always rendered and hidden with the
                  `hidden` attribute. */}
              <button
                className="arch-btn-quiet tw:shrink-0"
                aria-expanded={!isHidden}
                aria-controls={bodyId}
                onClick={() => setHidden((h) => ({ ...h, [e.key]: !isHidden }))}
              >
                {isHidden ? t("recallReveal") : t("hideAgain")}
                <ChevronDown
                  size={16}
                  aria-hidden="true"
                  className="tw:transition-transform tw:duration-200 tw:motion-reduce:transition-none"
                  style={{ transform: isHidden ? undefined : "rotate(180deg)" }}
                />
              </button>
            </div>
            {/* Reading panel (680px measure): body, related links and
                the annotation field live here, shown only when the
                note is expanded. Drafts stay in parent state, so
                hiding a note never loses typed text. */}
            <div className="tw:max-w-[680px]">
              <p dir="auto" id={bodyId} hidden={isHidden} className="arch-body tw:mt-3">
                {shown.body}
              </p>
              {/* Quran audio — approved example ayahs with Play
                  buttons, on Tajweed notes only (keyed by the
                  ORIGINAL English title; renders nothing elsewhere).
                  Always visible on the row, below the recall-gated
                  body, so the audio is reachable without revealing
                  the note text. */}
              <NoteAudioExamples title={n.title} />
              {!isHidden && (
                <>
                  <p className="muted tw:mt-3 tw:flex tw:flex-wrap tw:items-center tw:gap-x-2">
                    {t("relatedLabel")}{" "}
                    {bankKey && (
                      <>
                        <Link className="tw:inline-flex tw:min-h-11 tw:items-center" href={`/practice?subject=${encodeURIComponent(bankKey)}`}>{t("relatedPractice")}</Link>
                        {" · "}
                      </>
                    )}
                    <Link
                      className="tw:inline-flex tw:min-h-11 tw:items-center"
                      href={
                        flashCategory
                          ? `/flashcards?category=${encodeURIComponent(flashCategory)}`
                          : "/flashcards"
                      }
                    >
                      {t("relatedFlashcards")}
                    </Link>
                    {planDay !== null && (
                      <>
                        {" · "}
                        <Link className="tw:inline-flex tw:min-h-11 tw:items-center" href={`/plan#plan-day-${planDay}`}>{t("relatedPlan")}</Link>
                      </>
                    )}
                  </p>
                  <div className="tw:mt-2">
                    <label>
                      <span className="muted">{t("annotationLabel")}</span>
                      <textarea
                        aria-label={tf("annotationAria", { title: lri(n.title) })}
                        value={draft}
                        onChange={(e2) => setDrafts((d) => ({ ...d, [e.key]: e2.target.value }))}
                        rows={2}
                        className="tw:mt-1 tw:block tw:w-full tw:rounded-xl"
                        placeholder={t("annotationPlaceholder")}
                      />
                    </label>
                    <div className="tw:mt-2 tw:flex tw:flex-wrap tw:items-center tw:gap-2">
                      <button className="arch-btn-quiet" onClick={() => saveNoteAnnotation(e.key)}>
                        {t("saveAnnotation")}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </li>
        );
      })}
      </ul>
        </>
      )}
    </div>
  );
}

export default function Library() {
  return (
    <Suspense>
      <LibraryInner />
    </Suspense>
  );
}
