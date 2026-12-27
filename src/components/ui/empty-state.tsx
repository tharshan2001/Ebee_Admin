import type React from "react"
import { cn } from "@/lib/utils"
import { usePageFailed } from "@/lib/pageLoad"

interface EmptyStateProps {
  icon: React.ElementType
  title: string
  description?: string
  action?: React.ReactNode
  className?: string
  size?: "default" | "sm"
}

function EmptyState({ icon: Icon, title, description, action, className, size = "default" }: EmptyStateProps) {
  // "No orders yet" would be a guess when the orders never arrived.
  const failed = usePageFailed() && /^(no|nothing|all|everyone)\b/i.test(title)
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center",
        size === "default" ? "py-12" : "py-6",
        className
      )}
    >
      <Icon className={cn("text-muted-foreground", size === "default" ? "mb-3 h-10 w-10" : "mb-2 h-8 w-8")} aria-hidden="true" />
      <p className={cn("text-foreground", size === "default" ? "text-sm font-medium" : "text-sm")}>{failed ? "Couldn’t load this" : title}</p>
      {description && !failed && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}
      {action && !failed && <div className="mt-4">{action}</div>}
    </div>
  )
}

export { EmptyState }
export type { EmptyStateProps }
