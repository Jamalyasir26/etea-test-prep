// shadcn/ui Skeleton (new-york style), adapted for this codebase.
// UI/UX5 v2: .arch-skeleton quiet pulse in globals.css, static
// under prefers-reduced-motion. Call sites keep aria-hidden.
import { cn } from "@/lib/utils";

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="skeleton" className={cn("arch-skeleton", className)} {...props} />;
}

export { Skeleton };
