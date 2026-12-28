"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"
import { StatusMark } from '@/components/ui/status-mark'
import { InfoIcon, TriangleAlertIcon } from '@animateicons/react/lucide'

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      position="top-center"
      className="toaster group"
      icons={{
        success: (
          <StatusMark mark="done" className="text-green-600" />
        ),
        info: (
          <InfoIcon className="size-4 text-violet-500" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4 text-yellow-500" />
        ),
        error: (
          <StatusMark mark="failed" className="text-destructive" />
        ),
        loading: (
          <StatusMark mark="busy" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
