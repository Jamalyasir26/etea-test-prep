// Arch — UI/UX Program 5 v2 identity primitives (SPEC-v2 §1).
// Pure presentational: all data is passed in, nothing is read from
// storage or derived from app state here. Motion is used only for
// the gauge sweep/count-up and bar/column growth, always behind
// useReducedMotion (reduced = final state immediately).
"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import { animate, motion, useReducedMotion } from "motion/react";
import { Check, ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const EASE = [0.22, 1, 0.36, 1] as const;
const clamp01 = (v: number) => Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0));

/** Arch mark: rounded-top doorway outline + amber keystone dot.
 *  Stroke follows currentColor; set colour via className/style. */
export function ArchMark({
  size = 26,
  className,
  title,
}: {
  size?: number;
  className?: string;
  title?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <path d="M5 21V11a7 7 0 0 1 14 0v10" />
      <path d="M2.5 21h19" />
      <circle cx="12" cy="7.4" r="1.6" fill="var(--amber)" stroke="none" />
    </svg>
  );
}

/** Arch gauge: progress along an arch path, big tabular % inside.
 *  `value` is 0..1. `label` is the accessible name (also rendered by
 *  the caller as an eyebrow if wanted); `caption` sits under the %;
 *  `lines` are quiet label/value rows under the arch. */
export function ArchGauge({
  value,
  label,
  caption,
  lines,
  size = 196,
  className,
}: {
  value: number;
  label: string;
  caption?: string;
  lines?: { label: string; value: string }[];
  size?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const v = clamp01(value);
  const pct = Math.round(v * 100);
  const [display, setDisplay] = useState(reduce ? pct : 0);

  useEffect(() => {
    if (reduce) {
      setDisplay(pct);
      return;
    }
    const controls = animate(0, pct, {
      duration: 0.9,
      ease: "easeOut",
      onUpdate: (n) => setDisplay(Math.round(n)),
    });
    return () => controls.stop();
  }, [pct, reduce]);

  return (
    <div className={className}>
      <div
        role="img"
        aria-label={`${label}: ${pct}%`}
        className="tw:relative tw:mx-auto"
        style={{ width: size, maxWidth: "100%" }}
      >
        <svg viewBox="0 0 200 188" aria-hidden="true" className="tw:block tw:h-auto tw:w-full tw:overflow-visible">
          <path
            d="M32 172 V84 A68 68 0 0 1 168 84 V172"
            fill="none"
            stroke="var(--teal-tint)"
            strokeWidth={9}
            strokeLinecap="round"
          />
          <motion.path
            d="M32 172 V84 A68 68 0 0 1 168 84 V172"
            fill="none"
            stroke="var(--teal)"
            strokeWidth={9}
            strokeLinecap="round"
            initial={reduce ? false : { pathLength: 0 }}
            animate={{ pathLength: v }}
            transition={reduce ? { duration: 0 } : { duration: 0.9, ease: EASE }}
          />
          <circle cx="100" cy="16" r="4" fill="var(--amber)" />
        </svg>
        <div aria-hidden="true" className="tw:absolute tw:inset-x-0 tw:bottom-4 tw:text-center">
          <p className="arch-num tw:m-0 tw:text-[46px] tw:leading-[48px] tw:font-[650] tw:tracking-[-0.03em]">
            {display}
            <span className="tw:text-2xl tw:font-semibold tw:text-[var(--muted)]">%</span>
          </p>
          {caption && <p className="tw:m-0 tw:mt-0.5 tw:text-xs tw:text-[var(--muted)]">{caption}</p>}
        </div>
      </div>
      {lines && lines.length > 0 && (
        <div className="tw:mt-4 tw:border-t tw:border-[var(--line2)] tw:pt-1.5">
          {lines.map((line) => (
            <p
              key={line.label}
              className="tw:m-0 tw:flex tw:min-h-9 tw:items-baseline tw:justify-between tw:gap-3 tw:border-b tw:border-[var(--line2)] tw:px-0.5 tw:py-1.5 tw:text-[13px] tw:text-[var(--muted)] tw:last:border-b-0"
            >
              <span>{line.label}</span>
              <b className="arch-num tw:font-semibold tw:text-[var(--ink)]">{line.value}</b>
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

export type StreakDay = "done" | "today" | "upcoming";

/** Streak chain: 7 linked dots (Mon–Sun states passed in) + count.
 *  `label` is the accessible description, e.g. "6 day streak". */
export function StreakChain({
  days,
  count,
  countLabel,
  label,
  className,
}: {
  days: StreakDay[];
  count?: number;
  countLabel?: string;
  label: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <div role="img" aria-label={label} className="tw:flex tw:h-8 tw:items-center">
        {days.map((state, i) => (
          <span key={i} className="tw:flex tw:items-center" aria-hidden="true">
            {i > 0 && <span className="arch-streak-link" />}
            <span className={cn("arch-streak-dot", state === "done" && "done", state === "today" && "today")} />
          </span>
        ))}
      </div>
      {count !== undefined && (
        <p className="tw:m-0 tw:mt-1 tw:text-xs tw:text-[var(--muted)]">
          <span className="arch-num tw:font-[650] tw:text-[var(--ink)]">{count}</span>
          {countLabel ? ` ${countLabel}` : ""}
        </p>
      )}
    </div>
  );
}

export type PathNodeState = "done" | "current" | "upcoming";
export type PathNode = {
  state: PathNodeState;
  /** Short label under/beside the node (e.g. "Day 6"). */
  label: string;
  /** Number shown inside an upcoming node. */
  number?: number;
  href?: string;
  onClick?: () => void;
  ariaLabel?: string;
};

/** The Path: dotted line with nodes. Horizontal (week) by default;
 *  `vertical` for the full plan path. Nodes are links/buttons only
 *  when href/onClick is given, otherwise plain list items. */
export function PathNodes({
  nodes,
  vertical = false,
  label,
  className,
}: {
  nodes: PathNode[];
  vertical?: boolean;
  label: string;
  className?: string;
}) {
  const renderNode = (node: PathNode) => {
    const ring = (
      <span className={cn("arch-path-node", node.state !== "upcoming" && node.state)} aria-hidden="true">
        {node.state === "done" ? (
          <Check className="tw:size-4" strokeWidth={2.4} />
        ) : node.state === "current" ? (
          <span className="tw:size-2.5 tw:rounded-full tw:bg-[var(--teal)]" />
        ) : (
          (node.number ?? "")
        )}
      </span>
    );
    const text = (
      <span
        className={cn(
          "tw:text-[11px] tw:font-medium tw:text-[var(--muted)]",
          node.state === "current" && "tw:font-[650] tw:text-[var(--ink)]",
          vertical && "tw:text-sm",
        )}
      >
        {node.label}
      </span>
    );
    const inner = vertical ? (
      <>
        {ring}
        {text}
      </>
    ) : (
      <>
        {ring}
        <span className="tw:text-center">{text}</span>
      </>
    );
    const cls = cn(
      "tw:flex tw:min-h-11 tw:rounded-xl tw:no-underline",
      vertical
        ? "tw:items-center tw:gap-3.5 tw:px-2 tw:py-2"
        : "tw:flex-col tw:items-center tw:gap-2 tw:px-0.5 tw:py-1",
    );
    if (node.href) {
      return (
        <Link
          href={node.href}
          className={cls}
          aria-label={node.ariaLabel}
          aria-current={node.state === "current" ? "step" : undefined}
        >
          {inner}
        </Link>
      );
    }
    if (node.onClick) {
      return (
        <button
          type="button"
          onClick={node.onClick}
          className={cn(cls, "tw:border-0 tw:bg-transparent tw:font-[inherit]")}
          aria-label={node.ariaLabel}
          aria-current={node.state === "current" ? "step" : undefined}
        >
          {inner}
        </button>
      );
    }
    return (
      <span className={cls} aria-current={node.state === "current" ? "step" : undefined}>
        {inner}
      </span>
    );
  };

  if (vertical) {
    return (
      <ol aria-label={label} className={cn("tw:relative tw:m-0 tw:list-none tw:p-0", className)}>
        <span
          aria-hidden="true"
          className="tw:absolute tw:top-4 tw:bottom-4 tw:start-[25px] tw:border-s-2 tw:border-dotted tw:border-[var(--line)]"
        />
        {nodes.map((node, i) => (
          <li key={i} className="tw:relative">
            {renderNode(node)}
          </li>
        ))}
      </ol>
    );
  }
  return (
    <ol
      aria-label={label}
      className={cn("tw:relative tw:m-0 tw:grid tw:list-none tw:p-0", className)}
      style={{ gridTemplateColumns: `repeat(${Math.max(nodes.length, 1)}, 1fr)` }}
    >
      <span
        aria-hidden="true"
        className="tw:absolute tw:top-[21px] tw:inset-x-[7%] tw:border-t-2 tw:border-dotted tw:border-[var(--line)]"
      />
      {nodes.map((node, i) => (
        <li key={i} className="tw:relative tw:min-w-0">
          {renderNode(node)}
        </li>
      ))}
    </ol>
  );
}

/** Mastery row: label + hairline bar + tabular %. `weak` switches
 *  the bar/end-cap to amber; `action` is an optional quiet action
 *  (e.g. a Practise link) rendered after the %. */
export function MasteryBar({
  label,
  pct,
  weak = false,
  action,
  className,
}: {
  label: string;
  pct: number;
  weak?: boolean;
  action?: ReactNode;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const v = clamp01(pct / 100);
  return (
    <div
      className={cn(
        "tw:flex tw:min-h-[52px] tw:items-center tw:gap-3.5 tw:border-b tw:border-[var(--line2)] tw:px-0.5 tw:py-2",
        className,
      )}
    >
      <span className="tw:w-[118px] tw:flex-none tw:text-sm tw:font-medium tw:max-[480px]:w-[102px]">{label}</span>
      <span
        role="img"
        aria-label={`${label}: ${Math.round(pct)}%`}
        className={cn("arch-bar tw:flex-1", weak && "arch-bar-weak")}
      >
        <motion.i
          initial={reduce ? false : { width: 0 }}
          animate={{ width: `${v * 100}%` }}
          transition={reduce ? { duration: 0 } : { duration: 0.7, ease: EASE }}
          style={{ "--arch-bar-value": v } as CSSProperties}
        />
      </span>
      <span className="arch-num tw:w-[46px] tw:flex-none tw:text-end tw:text-sm tw:font-semibold">
        {Math.round(pct)}
        <span className="tw:text-xs tw:font-medium tw:text-[var(--muted)]">%</span>
      </span>
      {action}
    </div>
  );
}

export type ForecastDay = { label: string; value: number; today?: boolean };

/** Revision forecast: 7 mini-columns, today highlighted teal.
 *  `loading` renders layout-stable skeleton columns instead. */
export function ForecastColumns({
  days,
  label,
  loading = false,
  className,
}: {
  days: ForecastDay[];
  label: string;
  loading?: boolean;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const max = Math.max(1, ...days.map((d) => d.value));
  if (loading) {
    return (
      <div aria-hidden="true" className={cn("tw:grid tw:h-[158px] tw:grid-cols-7 tw:items-end tw:gap-2 tw:pb-6", className)}>
        {[104, 44, 34, 54, 28, 22, 32].map((h, i) => (
          <span key={i} className="arch-skeleton tw:mx-auto tw:w-[min(26px,72%)]" style={{ height: h }} />
        ))}
      </div>
    );
  }
  return (
    <div role="img" aria-label={label} className={cn("tw:grid tw:h-[158px] tw:grid-cols-7 tw:gap-2", className)}>
      {days.map((day, i) => (
        <div key={`${day.label}-${i}`} aria-hidden="true" className="tw:flex tw:h-full tw:flex-col tw:items-center tw:justify-end tw:gap-[7px]">
          <span
            className={cn(
              "arch-num tw:text-xs tw:font-semibold tw:text-[var(--muted)]",
              day.today && "tw:text-[var(--teal-strong)] tw:dark:text-[var(--teal)]",
            )}
          >
            {day.value}
          </span>
          <motion.span
            className={cn(
              "tw:w-[min(26px,72%)] tw:rounded-t-[7px] tw:rounded-b-[3px]",
              day.today ? "tw:bg-[var(--teal)]" : "tw:bg-[var(--bar-neutral)]",
            )}
            initial={reduce ? false : { height: 0 }}
            animate={{ height: Math.max(6, Math.round((day.value / max) * 104)) }}
            transition={reduce ? { duration: 0 } : { duration: 0.7, delay: i * 0.05, ease: EASE }}
          />
          <span
            className={cn(
              "tw:text-[11px] tw:font-medium tw:text-[var(--muted)]",
              day.today && "tw:font-[650] tw:text-[var(--ink)]",
            )}
          >
            {day.label}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Eyebrow label (11px uppercase letterspaced; RTL-safe via CSS). */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn("arch-eyebrow", className)}>{children}</p>;
}

/** Explore/list row: icon tile, title, meta, optional trailing
 *  content (e.g. a due chip), chevron. Link when href, button when
 *  onClick, plain row otherwise. */
export function ListRow({
  icon: Icon,
  title,
  meta,
  trailing,
  href,
  onClick,
  className,
}: {
  icon?: LucideIcon;
  title: string;
  meta?: string;
  trailing?: ReactNode;
  href?: string;
  onClick?: () => void;
  className?: string;
}) {
  const inner = (
    <>
      {Icon && (
        <span
          aria-hidden="true"
          className="tw:grid tw:size-10 tw:flex-none tw:place-items-center tw:rounded-xl tw:bg-[var(--surface2)] tw:text-[var(--teal-strong)] tw:dark:text-[var(--teal)]"
        >
          <Icon className="tw:size-5" strokeWidth={1.8} />
        </span>
      )}
      <span className="tw:min-w-0 tw:flex-1">
        <span className="tw:block tw:text-[15px] tw:leading-5 tw:font-semibold">{title}</span>
        {meta && (
          <span className="arch-num tw:mt-px tw:block tw:text-[13px] tw:text-[var(--muted)]">{meta}</span>
        )}
      </span>
      {trailing}
      <ChevronRight aria-hidden="true" className="shell-flip-rtl tw:size-[18px] tw:flex-none tw:text-[var(--muted)]" />
    </>
  );
  const cls = cn("arch-row tw:min-h-16", className);
  if (href) {
    return (
      <Link href={href} className={cls}>
        {inner}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cls}>
        {inner}
      </button>
    );
  }
  return <div className={cls}>{inner}</div>;
}
