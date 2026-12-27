// shadcn/ui Skeleton (new-york style), adapted for this codebase.
// UI/UX Program 4 (DESIGN.md §3.2): the old tw:animate-pulse had NO
// reduced-motion guard (a real defect); it is replaced by the
// .p4-skeleton shimmer in globals.css, which becomes a static
// muted-surface block under prefers-reduced-motion. Call sites keep
// aria-hidden as before.
import { cn } from "@/lib/utils";

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="skeleton" className={cn("p4-skeleton", className)} {...props} />;
}

export { Skeleton };
