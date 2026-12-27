// PwaUpdateBanner — Stage 4A (PWA). Shown in the shell's main area
// (next to the storage banners) ONLY while a new service worker
// version is waiting. Refresh posts SKIP_WAITING and reloads on
// controllerchange; Later hides it for this visit. Nothing here ever
// reloads the page on its own — the user stays in control mid-quiz.
"use client";

import { useLang } from "@/lib/i18n";
import { usePwa } from "./PwaProvider";

export default function PwaUpdateBanner() {
  const { t } = useLang();
  const { updateWaiting, applyUpdate, dismissUpdate } = usePwa();

  if (!updateWaiting) return null;

  return (
    // UI/UX5 v2: quiet arch note (role="status" kept).
    <div className="arch-note" role="status">
      <p className="tw:mt-0">{t("pwaUpdateAvailable")}</p>
      <div className="tw:flex tw:flex-wrap tw:gap-2">
        <button type="button" className="arch-btn-primary" onClick={applyUpdate}>{t("pwaUpdateRefresh")}</button>
        <button type="button" className="arch-btn-quiet" onClick={dismissUpdate}>
          {t("pwaUpdateDismiss")}
        </button>
      </div>
    </div>
  );
}
