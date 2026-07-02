"use client"

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react"
import { Check, X, AlertTriangle, Info } from "lucide-react"

type ToastType = "success" | "error" | "info" | "warning"

interface Toast {
  id: string
  type: ToastType
  message: string
  leaving: boolean
}

interface ToastContextValue {
  toast: (message: string, type?: ToastType) => void
  success: (message: string) => void
  error: (message: string) => void
  info: (message: string) => void
  warning: (message: string) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error("useToast must be used within ToastProvider")
  return ctx
}

const ICONS: Record<ToastType, typeof Check> = {
  success: Check,
  error: X,
  info: Info,
  warning: AlertTriangle,
}

const COLORS: Record<ToastType, { bg: string; border: string; text: string; icon: string }> = {
  success: {
    bg: "var(--sage-light)",
    border: "var(--sage)",
    text: "var(--sage-dark)",
    icon: "var(--sage-dark)",
  },
  error: {
    bg: "var(--terracotta-light)",
    border: "var(--terracotta)",
    text: "var(--terracotta)",
    icon: "var(--terracotta)",
  },
  info: {
    bg: "var(--lavender-light)",
    border: "var(--lavender)",
    text: "var(--text)",
    icon: "var(--lavender)",
  },
  warning: {
    bg: "var(--amber-light)",
    border: "var(--amber)",
    text: "var(--amber)",
    icon: "var(--amber)",
  },
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map())

  const remove = useCallback((id: string) => {
    setToasts(prev => prev.map(t => t.id === id ? { ...t, leaving: true } : t))
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 300)
  }, [])

  const add = useCallback((message: string, type: ToastType = "info") => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    setToasts(prev => [...prev, { id, type, message, leaving: false }])
    const timer = setTimeout(() => remove(id), 3500)
    timers.current.set(id, timer)
  }, [remove])

  const success = useCallback((msg: string) => add(msg, "success"), [add])
  const error = useCallback((msg: string) => add(msg, "error"), [add])
  const info = useCallback((msg: string) => add(msg, "info"), [add])
  const warning = useCallback((msg: string) => add(msg, "warning"), [add])

  useEffect(() => {
    return () => timers.current.forEach(t => clearTimeout(t))
  }, [])

  return (
    <ToastContext.Provider value={{ toast: add, success, error, info, warning }}>
      {children}
      {/* Toast container */}
      <div
        className="fixed bottom-6 right-6 z-[100] flex flex-col-reverse gap-2 pointer-events-none"
        aria-live="polite"
      >
        {toasts.map(t => {
          const Icon = ICONS[t.type]
          const c = COLORS[t.type]
          return (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-center gap-3 rounded-2xl px-4 py-3 text-sm shadow-lg border max-w-sm animate-in ${t.leaving ? "slide-out-to-right fade-out duration-300" : "slide-in-from-right fade-in duration-300"}`}
              style={{
                background: c.bg,
                borderColor: c.border,
                color: c.text,
              }}
            >
              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full" style={{ background: "rgba(255,255,255,0.6)" }}>
                <Icon className="h-3.5 w-3.5" style={{ color: c.icon }} />
              </div>
              <span className="flex-1">{t.message}</span>
              <button
                onClick={() => remove(t.id)}
                className="ml-1 rounded-full p-0.5 hover:bg-black/5 transition-colors"
              >
                <X className="h-3.5 w-3.5 opacity-50" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}
