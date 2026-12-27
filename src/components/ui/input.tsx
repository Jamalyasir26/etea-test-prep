// shadcn/ui Input (new-york style), adapted for this codebase: every
// utility carries the `tw:` prefix (see globals.css). The border color
// is explicit (tw:border-input): without preflight there is no default
// border color. The utilities layer wins over the legacy `input`
// rule (base layer) for padding/background, so the shadcn metrics
// apply where this component is used.
import * as React from "react";

import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        // UI/UX Program 4 (DESIGN.md §3.2): 14px radius, structural
        // 44px height, opaque card background (transparent inputs lose
        // boundary contrast over the page wash). Focus ring unchanged.
        "tw:file:text-foreground tw:placeholder:text-muted-foreground tw:selection:bg-primary tw:selection:text-primary-foreground tw:flex tw:min-h-11 tw:w-full tw:min-w-0 tw:rounded-[14px] tw:border tw:border-input tw:bg-card tw:px-3 tw:py-1 tw:text-base tw:shadow-xs tw:transition-[color,box-shadow] tw:outline-none tw:file:inline-flex tw:file:h-7 tw:file:border-0 tw:file:bg-transparent tw:file:text-sm tw:file:font-medium tw:disabled:pointer-events-none tw:disabled:cursor-not-allowed tw:disabled:opacity-50 tw:md:text-sm",
        "tw:focus-visible:border-ring tw:focus-visible:ring-ring/50 tw:focus-visible:ring-[3px]",
        "tw:aria-invalid:ring-destructive/20 tw:aria-invalid:border-destructive",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
