import type React from "react"
import { cn } from "@/lib/utils"

interface EmptyStateProps {
  icon: React.ElementType
  title: string
  description?: string
  action?: React.ReactNode
  className?: string
  size?: "default" | "sm"
}

function EmptyState({ icon: Icon, title, description, action, className, size = "default" }: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center text-center",
        size === "default" ? "py-12" : "py-6",
        className
      )}
    >
      <Icon className={cn("text-muted-foreground", size === "default" ? "mb-3 h-10 w-10" : "mb-2 h-8 w-8")} aria-hidden="true" />
      <p className={cn("text-foreground", size === "default" ? "text-sm font-medium" : "text-sm")}>{title}</p>
      {description && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export { EmptyState }
export type { EmptyStateProps }
