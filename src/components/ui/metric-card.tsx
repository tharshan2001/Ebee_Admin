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
  className?: string
  bgDecor?: React.ReactNode
}

function MetricCard({ icon: Icon, iconColor, label, value, subtitle, trend, className, size = "default", bgDecor }: MetricCardProps) {
  return (
    <Card className={cn(bgDecor && "relative", className)}>
      {bgDecor && (
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          {bgDecor}
        </div>
      )}
      {bgDecor && (
        <div className="absolute inset-0 bg-white/70 z-[1] pointer-events-none" aria-hidden="true" />
      )}
      <CardContent className={cn("relative z-10 flex items-start gap-3", size === "default" ? "p-5" : "p-4")}>
        <div className={cn("flex shrink-0 items-center justify-center rounded-lg", iconColor, size === "default" ? "h-10 w-10" : "h-8 w-8")}>
          <Icon className={cn("text-white", size === "default" ? "h-5 w-5" : "h-4 w-4")} aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <p className={cn("text-muted-foreground truncate", size === "default" ? "text-sm" : "text-xs")}>{label}</p>
          <p className={cn("font-semibold tracking-tight tabular-nums text-foreground truncate", size === "default" ? "mt-0.5 text-2xl" : "mt-0.5 text-xl")}>{value}</p>
          {subtitle && (
            <p className="mt-0.5 text-[10px] text-muted-foreground truncate">{subtitle}</p>
          )}
          {trend && (
            <p className={cn("mt-0.5 flex items-center gap-1 text-xs", trend.direction === "up" ? "text-emerald-600" : "text-destructive")}>
              <span>{trend.direction === "up" ? "↑" : "↓"}</span>
              <span>{trend.value}</span>
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

export { MetricCard }
export type { MetricCardProps }
