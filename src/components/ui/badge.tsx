import * as React from "react"
import { cn } from "@/lib/utils"

interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "outline" | "secondary"
}

function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
        {
          "bg-[var(--sage-dark)] text-white": variant === "default",
          "border border-[var(--border)] text-[var(--text-muted)]": variant === "outline",
          "bg-[var(--sage-light)] text-[var(--sage-dark)]": variant === "secondary",
        },
        className
      )}
      {...props}
    />
  )
}

export { Badge }
