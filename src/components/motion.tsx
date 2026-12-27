// Motion helpers — UI/UX Program 5 v2 catalogue (SPEC-v2 §4).
// All animation goes through here so the reduced-motion rule is
// enforced in exactly one place: when the user prefers reduced
// motion, every helper renders a plain element with NO animation.
// The one documented exception is the flashcards page, which imports
// motion/react directly for the 3D flip.
//
// Catalogue: entrance rise 8px/420ms cubic-bezier(.22,1,.36,1),
// stagger via delay (40ms steps at call sites, capped 320ms);
// exam routes calm opacity-only; counters count up with tabular
// numerals. Tilt/Magnetic are REMOVED as effects (v2: no tilt, no
// magnetic, no parallax) but kept as deprecated no-op wrappers
// because src/app/page.tsx still imports them — the home worker
// (W2) deletes those imports, after which the wrappers can go.
"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { animate, motion, useInView, useReducedMotion } from "motion/react";

const EASE = [0.22, 1, 0.36, 1] as const;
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
    <motion.div initial={ENTER} animate={SHOWN} transition={{ duration: 0.42, ease: EASE }}>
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
      initial={ENTER}
      animate={SHOWN}
      transition={{ duration: 0.42, delay: Math.min(delay, 0.32), ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

// Scroll reveal: rise 8px once when the section enters the viewport.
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
  if (reduce) return <div className={className}>{children}</div>;
  return (
    <motion.div
      className={className}
      initial={ENTER}
      whileInView={SHOWN}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.42, delay: Math.min(delay, 0.32), ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

// Number counter: counts 0 -> value over 700ms the first time it
// scrolls into view. Animated digits are aria-hidden; assistive
// tech gets the final value via aria-label. Tabular numerals
// (.arch-num) prevent layout shift while counting.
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
      duration: 0.7,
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
    <span ref={ref} role="img" aria-label={finalText} className={className ? `arch-num ${className}` : "arch-num"}>
      <span aria-hidden="true">{text}</span>
    </span>
  );
}
