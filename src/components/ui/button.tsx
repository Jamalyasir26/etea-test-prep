// shadcn/ui Button (new-york style), adapted for this codebase:
// - Every utility carries the `tw:` prefix (see globals.css — the
//   prefix keeps generated utilities from colliding with the legacy
//   class names .container/.grid/.card/.badge).
// - NO preflight is loaded, so the legacy `button` rule (base layer)
//   still sets border/background/padding. The base classes below
//   therefore carry an explicit transparent border: without it the
//   legacy teal border would show through the ghost/secondary/link
//   variants. The utilities layer wins over the base layer wherever
//   both set the same property.
// - No `asChild` / Radix Slot tonight: links that look like buttons
//   use the exported buttonVariants() directly (see Sidebar). Adding
//   @radix-ui/react-slot is a one-line change for a later batch if a
//   primitive ever needs it.
import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

// UI/UX Program 4 (DESIGN.md §3.2): 14px control radius, structural
// 44px minimum height on every size, press scale with a reduced-motion
// guard. Focus-ring utilities are unchanged.
const buttonVariants = cva(
  "tw:inline-flex tw:items-center tw:justify-center tw:gap-2 tw:whitespace-nowrap tw:rounded-[14px] tw:border tw:border-transparent tw:text-sm tw:font-medium tw:transition-[transform,background-color,box-shadow] tw:active:scale-[.98] tw:motion-reduce:transition-none tw:motion-reduce:active:scale-100 tw:disabled:pointer-events-none tw:disabled:opacity-50 tw:[&_svg]:pointer-events-none tw:[&_svg:not([class*='size-'])]:tw:size-4 tw:shrink-0 tw:outline-none tw:focus-visible:border-ring tw:focus-visible:ring-ring/50 tw:focus-visible:ring-[3px] tw:aria-invalid:ring-destructive/20 tw:aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        default: "tw:bg-primary tw:text-primary-foreground tw:shadow-xs tw:hover:bg-primary/90",
        destructive:
          "tw:bg-destructive tw:text-destructive-foreground tw:shadow-xs tw:hover:bg-destructive/90 tw:focus-visible:ring-destructive/20",
        outline:
          "tw:border-input tw:bg-background tw:shadow-xs tw:hover:bg-accent tw:hover:text-accent-foreground",
        secondary: "tw:bg-secondary tw:text-secondary-foreground tw:shadow-xs tw:hover:bg-secondary/80",
        ghost: "tw:hover:bg-accent tw:hover:text-accent-foreground",
        link: "tw:text-primary tw:underline-offset-4 tw:hover:underline",
      },
      size: {
        default: "tw:min-h-11 tw:px-4 tw:py-2 tw:has-[>svg]:tw:px-3",
        sm: "tw:min-h-11 tw:rounded-[14px] tw:gap-1.5 tw:px-3 tw:has-[>svg]:tw:px-2.5",
        lg: "tw:min-h-11 tw:rounded-[14px] tw:px-6 tw:has-[>svg]:tw:px-4",
        icon: "tw:size-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant,
  size,
  type = "button",
  ...props
}: React.ComponentProps<"button"> & VariantProps<typeof buttonVariants>) {
  return (
    <button type={type} data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />
  );
}

export { Button, buttonVariants };
