// Toast — UI/UX5 v2 (arch-toast, above the mobile bottom nav). Hand-rolled, no new
// dependency, no context: any client code calls toast(message) and
// the single <ToastHost/> mounted in AppShell renders it.
//
// Contract: role=status, auto-dismiss after 4s, timer pauses while
// the toast is hovered or focused (remaining time is preserved, not
// restarted), entrance is a 200ms rise (opacity-only under reduced
// motion, via .arch-toast in globals.css). Use ONLY for the three
// sanctioned cases — library annotation saved, backup export/import
// result, plan reset done. No toast spam; inline status that suites
// pin stays inline. Messages arrive already localized by the caller;
// `dismissLabel` lets the shell pass its localized close label.
"use client";

import { useEffect, useRef, useState } from "react";

const TOAST_EVENT = "etea-toast";
const AUTO_DISMISS_MS = 4000;
const MAX_STACK = 3;

export function toast(message: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<string>(TOAST_EVENT, { detail: message }));
}

type ToastItem = { id: number; message: string };

function ToastRow({
  item,
  dismissLabel,
  onDismiss,
}: {
  item: ToastItem;
  dismissLabel: string;
  onDismiss: (id: number) => void;
}) {
  const [paused, setPaused] = useState(false);
  const remainingRef = useRef(AUTO_DISMISS_MS);
  const startedRef = useRef(0);

  useEffect(() => {
    if (paused) return;
    startedRef.current = Date.now();
    const timer = window.setTimeout(() => onDismiss(item.id), remainingRef.current);
    return () => {
      window.clearTimeout(timer);
      remainingRef.current = Math.max(0, remainingRef.current - (Date.now() - startedRef.current));
    };
  }, [paused, item.id, onDismiss]);

  return (
    <div
      role="status"
      className="arch-toast"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span>{item.message}</span>
      <button
        type="button"
        className="arch-toast-close"
        aria-label={dismissLabel}
        onClick={() => onDismiss(item.id)}
      >
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}

export function ToastHost({ dismissLabel = "Dismiss" }: { dismissLabel?: string }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextIdRef = useRef(1);

  useEffect(() => {
    const onToast = (e: Event) => {
      const message = (e as CustomEvent<string>).detail;
      if (typeof message !== "string" || message.length === 0) return;
      const id = nextIdRef.current++;
      setItems((prev) => [...prev.slice(-(MAX_STACK - 1)), { id, message }]);
    };
    window.addEventListener(TOAST_EVENT, onToast);
    return () => window.removeEventListener(TOAST_EVENT, onToast);
  }, []);

  const dismiss = (id: number) => setItems((prev) => prev.filter((t) => t.id !== id));

  if (items.length === 0) return null;
  return (
    <div className="arch-toast-host">
      {items.map((item) => (
        <ToastRow key={item.id} item={item} dismissLabel={dismissLabel} onDismiss={dismiss} />
      ))}
    </div>
  );
}
