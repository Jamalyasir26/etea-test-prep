// AppShell — UI/UX5 v2 "The Arch" shell. Desktop: opaque 248px
// sidebar + content max 1080. Mobile: opaque top bar + bottom nav
// in-flow reserved space (sticky, never overlaying content) + Ask /
// More sheets. Exam/session surfaces (/practice, /mock/*, /tutor,
// /flashcards) get no bottom nav and no Ask; the top bar remains.
//
// Preserved exactly: PwaProvider + QuranAudioProvider wrapping,
// storage-safety banners (quiet restyle, role="alert" kept), skip
// link, PageFade (calm on exam routes), StickyPlayer above the
// bottom nav with reserved spacer, ToastHost above the bottom nav.
// The old sidebar-collapse preference key (etea_sidebar_collapsed)
// is ignored gracefully — never read, never deleted.
"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { useLang } from "@/lib/i18n";
import {
  download,
  exportProgress,
  getStorageWarnings,
  isManagedStorageKey,
} from "@/lib/tracking";
import Footer from "./Footer";
import { AskSheet, BottomNav, MoreSheet, askBarVisible } from "./AskBar";
import Sidebar from "./Sidebar";
import ShellTopbar from "./ShellTopbar";
import PwaProvider from "./PwaProvider";
import PwaUpdateBanner from "./PwaUpdateBanner";
import QuranAudioProvider from "./QuranAudioProvider";
import StickyPlayer from "./StickyPlayer";
import { PageFade } from "./motion";
import { ToastHost } from "./Toast";

export default function AppShell({ children }: { children: ReactNode }) {
  const { t } = useLang();
  const pathname = usePathname();
  const [askOpen, setAskOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const chromeVisible = askBarVisible(pathname);
  const sheetOpen = askOpen || moreOpen;

  // Storage safety banners, shown on every page. (1) A failed write
  // anywhere wakes the banner via "etea-storage-warning" — never
  // silently lost; dismissing hides it until the NEXT failure.
  // (2) A `storage` event for a managed key means another tab
  // changed study data; warn to reload before overwriting it.
  const [storageFailed, setStorageFailed] = useState(false);
  const [otherTabChanged, setOtherTabChanged] = useState(false);
  useEffect(() => {
    const hasFailure = () =>
      getStorageWarnings().some((w) => w.type === "write-failed" || w.type === "write-conflict");
    if (hasFailure()) setStorageFailed(true);
    const onWarning = () => {
      if (hasFailure()) setStorageFailed(true);
    };
    const onStorage = (e: StorageEvent) => {
      if (isManagedStorageKey(e.key)) setOtherTabChanged(true);
    };
    window.addEventListener("etea-storage-warning", onWarning);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("etea-storage-warning", onWarning);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  // Sheets never survive navigation.
  useEffect(() => {
    setAskOpen(false);
    setMoreOpen(false);
  }, [pathname]);

  return (
    <PwaProvider>
      <QuranAudioProvider>
        <div className="tw:flex tw:min-h-screen tw:font-sans">
          <a href="#shell-main" className="shell-skip-link">
            {t("skipToContent")}
          </a>
          {/* While a sheet is open the page behind is inert (no tab
              stops, no clicks, hidden from assistive tech); the
              sheets themselves render outside this region. */}
          <div inert={sheetOpen} className="tw:flex tw:min-w-0 tw:flex-1">
            <Sidebar onOpenAsk={() => setAskOpen(true)} />
            <div className="tw:flex tw:min-h-screen tw:min-w-0 tw:flex-1 tw:flex-col">
              <ShellTopbar onOpenAsk={() => setAskOpen(true)} askHidden={!chromeVisible} />
              <main
                id="shell-main"
                className="tw:mx-auto tw:w-full tw:max-w-[1080px] tw:flex-1 tw:px-5 tw:py-6 tw:md:px-10 tw:md:py-10"
              >
                <PwaUpdateBanner />
                {storageFailed && (
                  <div className="arch-note arch-note-error" role="alert">
                    <p className="tw:mt-0">{t("storageSaveFailed")}</p>
                    <div className="tw:flex tw:flex-wrap tw:gap-2">
                      <button
                        type="button"
                        className="arch-btn-quiet"
                        onClick={() =>
                          download(
                            `etea-prep-progress-${new Date().toISOString().slice(0, 10)}.json`,
                            exportProgress(),
                          )
                        }
                      >
                        {t("export")}
                      </button>
                      <button type="button" className="arch-btn-quiet" onClick={() => setStorageFailed(false)}>
                        {t("storageDismiss")}
                      </button>
                    </div>
                  </div>
                )}
                {otherTabChanged && (
                  <div className="arch-note arch-note-warning" role="alert">
                    <p className="tw:mt-0">{t("storageOtherTab")}</p>
                    <div className="tw:flex tw:flex-wrap tw:gap-2">
                      <button
                        type="button"
                        className="arch-btn-primary"
                        onClick={() => window.location.reload()}
                      >
                        {t("storageReload")}
                      </button>
                      <button type="button" className="arch-btn-quiet" onClick={() => setOtherTabChanged(false)}>
                        {t("storageDismiss")}
                      </button>
                    </div>
                  </div>
                )}
                <PageFade
                  key={pathname}
                  calm={
                    pathname !== null &&
                    (pathname === "/practice" ||
                      pathname.startsWith("/mock/") ||
                      pathname === "/flashcards")
                  }
                >
                  {children}
                </PageFade>
              </main>
              <Footer />
              {chromeVisible && (
                <BottomNav
                  onAsk={() => setAskOpen(true)}
                  onMore={() => setMoreOpen(true)}
                  moreOpen={moreOpen}
                />
              )}
            </div>
          </div>
        </div>
        {chromeVisible && (
          <>
            <AskSheet
              open={askOpen}
              onOpen={() => setAskOpen(true)}
              onClose={() => setAskOpen(false)}
            />
            <MoreSheet open={moreOpen} onClose={() => setMoreOpen(false)} />
          </>
        )}
        <StickyPlayer />
        <ToastHost dismissLabel={t("close")} />
      </QuranAudioProvider>
    </PwaProvider>
  );
}
