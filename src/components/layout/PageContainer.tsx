import type React from "react"
import { cn } from "@/lib/utils"

function PageContainer({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("flex flex-col min-h-0 gap-6", className)}>{children}</div>
}

export { PageContainer }
