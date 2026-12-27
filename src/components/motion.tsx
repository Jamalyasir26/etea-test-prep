// Motion helpers — Stage 3 part 2 (motion 14.12.0, package "motion"),
// extended by UI/UX Program 4 (DESIGN.md §4).
// All animation goes through here so the reduced-motion rule is
// enforced in exactly one place: when the user prefers reduced
// motion, every helper renders a plain element with NO animation
// (no fade, no slide, no flip, counters show the final value).
// Never animate around this file. The one documented exception is
// the flashcards page, which imports motion/react directly for the
// 3D flip; no other file may import it.
//
// PageFade: the route-change entrance for the shell's <main> — a
// short fade + 8px rise, re-run on every navigation (keyed by
// pathname in AppShell). Deliberately entrance-only: no
// AnimatePresence exit (an exit would delay the new page appearing).
// The `calm` prop is the exam-route variant (/practice, /mock/*):
// opacity only, 150ms, no rise (DESIGN.md A1).
// FadeIn: the same entrance for cards/sections, with an optional
// stagger delay (capped at 320ms, DESIGN.md A2).
// Reveal: scroll-triggered entrance, once (A3).
// Counter: 600ms count-up to a real value, tabular numerals (A6).
// Magnetic / Tilt: desktop pointer:fine micro-interactions for the
// home hero CTA and quick cards only (A9/A10) — never on exam
// surfaces, never on touch.
"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import {
  animate,
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useSpring,
} from "motion/react";

const EASE = [0.22, 0.61, 0.36, 1] as const;
const ENTER = { opacity: 0, y: 8 };
const SHOWN = { opacity: 1, y: 0 };

export function PageFade({ children, calm = false }: { children: ReactNode; calm?: boolean }) {
  const reduce = useReducedMotion();
  if (reduce) return <>{children}</>;
  if (calm) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15, ease: "easeOut" }}>
        {children}
      </motion.div>
    );
  }
  return (
    <motion.div initial={ENTER} animate={SHOWN} transition={{ duration: 0.26, ease: EASE }}>
      {children}
    </motion.div>
  );
}

export function FadeIn({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 10 }}
      animate={SHOWN}
      transition={{ duration: 0.3, delay: Math.min(delay, 0.32), ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

// Scroll reveal (DESIGN.md A3): fades/rises once when the section
// enters the viewport (margin -40px so it triggers just before it is
// fully on screen). Rise is 12px desktop / 8px mobile.
export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const [rise, setRise] = useState(12);
  useEffect(() => {
    if (window.matchMedia("(max-width: 767px)").matches) setRise(8);
  }, []);
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: rise }}
      whileInView={SHOWN}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.3, delay: Math.min(delay, 0.32), ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

// Number counter (DESIGN.md A6): counts 0 -> value over 600ms the
// first time it scrolls into view. The animated digits are
// aria-hidden; assistive tech gets the final value via aria-label.
// Reduced motion (or no JS animation) shows the final value at once.
// Tabular numerals (.p4-num) prevent layout shift while counting.
// `format` renders each intermediate value (default: rounded integer,
// no locale grouping, so 8000 stays "8000").
export function Counter({
  value,
  format,
  className,
}: {
  value: number;
  format?: (n: number) => string;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-40px" });
  const [display, setDisplay] = useState(0);
  const shownRef = useRef(0);
  const render = format ?? ((n: number) => String(Math.round(n)));
  const finalText = render(value);

  useEffect(() => {
    if (reduce || !inView) return;
    const controls = animate(shownRef.current, value, {
      duration: 0.6,
      ease: "easeOut",
      onUpdate: (n) => {
        shownRef.current = n;
        setDisplay(n);
      },
    });
    return () => controls.stop();
  }, [reduce, inView, value]);

  const text = reduce ? finalText : render(display);
  return (
    <span ref={ref} role="img" aria-label={finalText} className={className ? `p4-num ${className}` : "p4-num"}>
      <span aria-hidden="true">{text}</span>
    </span>
  );
}

// True only for a precise hovering pointer (mouse/trackpad). Touch
// and pen-without-hover never trigger magnetic/tilt movement.
function finePointer(e: PointerEvent<HTMLDivElement>): boolean {
  return e.pointerType !== "touch" && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

// Magnetic wrapper (DESIGN.md A10): the wrapped CTA drifts at most
// 6px toward the pointer and springs back on leave. Desktop only;
// keyboard focus/activation are unaffected (transform only).
export function Magnetic({ children, className }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  const x = useSpring(useMotionValue(0), { stiffness: 260, damping: 20 });
  const y = useSpring(useMotionValue(0), { stiffness: 260, damping: 20 });

  if (reduce) return <div className={className}>{children}</div>;

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!finePointer(e)) return;
    const r = e.currentTarget.getBoundingClientRect();
    const dx = (e.clientX - (r.left + r.width / 2)) * 0.25;
    const dy = (e.clientY - (r.top + r.height / 2)) * 0.25;
    x.set(Math.max(-6, Math.min(6, dx)));
    y.set(Math.max(-6, Math.min(6, dy)));
  };
  const onLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      className={className}
      style={{ x, y, display: "inline-block" }}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      {children}
    </motion.div>
  );
}

// Tilt wrapper (DESIGN.md A9): rotateX/rotateY capped at 4 degrees,
// perspective 900px, spring return. Desktop pointer:fine only. The
// wrapper fills its grid cell height; the card inside should too.
export function Tilt({ children, className }: { children: ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  const rotateX = useSpring(useMotionValue(0), { stiffness: 260, damping: 22 });
  const rotateY = useSpring(useMotionValue(0), { stiffness: 260, damping: 22 });

  if (reduce) return <div className={className}>{children}</div>;

  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!finePointer(e)) return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    rotateY.set(Math.max(-4, Math.min(4, px * 8)));
    rotateX.set(Math.max(-4, Math.min(4, -py * 8)));
  };
  const onLeave = () => {
    rotateX.set(0);
    rotateY.set(0);
  };

  return (
    <motion.div
      className={className}
      style={{ rotateX, rotateY, transformPerspective: 900, height: "100%" }}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
    >
      {children}
    </motion.div>
  );
}
