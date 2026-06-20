/* eslint-disable react-refresh/only-export-components */
import { mergeProps } from "@base-ui/react/merge-props"
import { useRender } from "@base-ui/react/use-render"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "group/badge inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden border border-transparent px-2 py-0.5 text-xs font-medium whitespace-nowrap transition-colors duration-150 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        default: "rounded-full bg-primary text-primary-foreground",
        secondary: "rounded-full bg-secondary text-secondary-foreground",
        destructive: "rounded-full bg-destructive/10 text-destructive",
        outline: "rounded-full border-border text-foreground",
        ghost: "rounded-sm",
        success: "rounded-full bg-emerald-50 text-emerald-700 border-emerald-200",
        warning: "rounded-full bg-amber-50 text-amber-700 border-amber-200",
        error: "rounded-full bg-red-50 text-red-700 border-red-200",
        info: "rounded-full bg-blue-50 text-blue-700 border-blue-200",
        neutral: "rounded-full bg-gray-50 text-gray-700 border-gray-200",
        discount: "rounded-full bg-brand-green text-black text-xs font-semibold",
        required: "rounded-sm bg-destructive text-destructive-foreground text-[11px] font-semibold uppercase tracking-wider",
        type: "rounded-sm bg-surface text-muted-foreground font-mono text-xs",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  render,
  ...props
}: useRender.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return useRender({
    defaultTagName: "span",
    props: mergeProps<"span">(
      {
        className: cn(badgeVariants({ variant }), className),
      },
      props
    ),
    render,
    state: {
      slot: "badge",
      variant,
    },
  })
}

export { Badge, badgeVariants }
