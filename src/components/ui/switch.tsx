import * as React from "react"

import { cn } from "@/lib/utils"

interface SwitchProps extends Omit<React.ComponentProps<"input">, "type" | "onChange"> {
  onCheckedChange?: (checked: boolean) => void
}

function Switch({ className, onCheckedChange, ...props }: SwitchProps) {
  return (
    <label
      data-slot="switch"
      className={cn(
        "inline-flex items-center cursor-pointer",
        props.disabled && "cursor-not-allowed opacity-50",
        className
      )}
    >
      <input
        type="checkbox"
        className="sr-only peer"
        onChange={(e) => onCheckedChange?.(e.target.checked)}
        {...props}
      />
      <div className="flex h-5 w-9 items-center rounded-full bg-input ring-offset-background transition-colors peer-checked:bg-primary peer-checked:*:translate-x-4.5 peer-focus-visible:outline-hidden peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 peer-disabled:cursor-not-allowed peer-disabled:opacity-50">
        <div className="h-4 w-4 translate-x-0.5 rounded-full bg-white shadow-sm transition-transform duration-150 ease-[var(--ease-out)]" />
      </div>
    </label>
  )
}

export { Switch }
