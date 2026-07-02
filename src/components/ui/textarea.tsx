import * as React from "react"
import { cn } from "@/lib/utils"

const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          "flex min-h-[120px] w-full rounded-lg border border-[#e0dcd2] bg-[#f0ede6] px-3 py-2 text-sm text-[#3a3530] placeholder:text-[#b0aba0] focus-visible:outline-none focus-visible:border-[#9aaba0] focus-visible:ring-1 focus-visible:ring-[#9aaba0] disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Textarea.displayName = "Textarea"

export { Textarea }
