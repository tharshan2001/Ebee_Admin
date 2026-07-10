import type React from "react"
import { cn } from "@/lib/utils"
import { Card, CardContent } from "./card"

interface MetricCardProps {
  icon: React.ElementType
  iconColor: string
  label: string
  value: string | number
  subtitle?: string
  trend?: { value: string; direction: "up" | "down" }
  size?: "default" | "sm"
  variant?: "default" | "elevated"
  action?: { label: string; href?: string; onClick?: () => void }
  className?: string
}

function MetricCard({ icon: Icon, iconColor, label, value, subtitle, trend, size = "default", variant = "default", action, className }: MetricCardProps) {
  const isElevated = variant === "elevated"

  return (
    <Card className={cn(
      isElevated && "shadow-sm hover:shadow-md transition-shadow duration-200",
      className
    )}>
      <CardContent className={cn(
        "flex items-start gap-3",
        size === "default" ? (isElevated ? "p-5 pb-3" : "p-5") : "p-4"
      )}>
        <div className={cn(
          "flex shrink-0 items-center justify-center rounded-lg",
          iconColor,
          isElevated && "bg-gradient-to-br from-white/[0.12] to-transparent",
          size === "default" ? "h-10 w-10" : "h-8 w-8"
        )}>
          <Icon className={cn("text-white", size === "default" ? "h-5 w-5" : "h-4 w-4")} aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <p className={cn("text-muted-foreground truncate", size === "default" ? (isElevated ? "text-xs font-medium" : "text-sm") : "text-xs")}>{label}</p>
          <p className={cn(
            "font-semibold tracking-tight tabular-nums text-foreground truncate",
            isElevated ? "mt-1 text-3xl" : size === "default" ? "mt-0.5 text-2xl" : "mt-0.5 text-xl"
          )}>{value}</p>
          {subtitle && (
            <p className="mt-0.5 text-[10px] text-muted-foreground truncate">{subtitle}</p>
          )}
          {trend && (
            <p className={cn(
              "mt-1.5 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium",
              trend.direction === "up"
                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400"
                : "bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-400"
            )}>
              <span>{trend.direction === "up" ? "↑" : "↓"}</span>
              <span>{trend.value}</span>
            </p>
          )}
          {action && (
            <div className="mt-3">
              {action.href ? (
                <a
                  href={action.href}
                  className="text-xs font-medium text-primary hover:text-primary/80 transition-colors"
                >
                  {action.label} →
                </a>
              ) : (
                <button
                  type="button"
                  onClick={action.onClick}
                  className="text-xs font-medium text-primary hover:text-primary/80 transition-colors"
                >
                  {action.label} →
                </button>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

export { MetricCard }
export type { MetricCardProps }
