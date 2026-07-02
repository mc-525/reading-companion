"use client"

import { cn } from "@/lib/utils"

function shimmerClass() {
  return "relative overflow-hidden bg-[var(--bg-hover)] before:absolute before:inset-0 before:-translate-x-full before:animate-[shimmer_1.5s_infinite] before:bg-gradient-to-r before:from-transparent before:via-white/30 before:to-transparent"
}

// ─── Card Skeleton ────────────────────────────

export function SkeletonCard({ className }: { className?: string }) {
  return (
    <div className={cn("card-sm p-5 space-y-3", className)}>
      <div className={cn("h-4 w-2/3 rounded-lg", shimmerClass())} />
      <div className={cn("h-3 w-full rounded-lg", shimmerClass())} />
      <div className={cn("h-3 w-4/5 rounded-lg", shimmerClass())} />
    </div>
  )
}

// ─── Text block Skeleton ─────────────────────

export function SkeletonText({ lines = 3, className }: { lines?: number; className?: string }) {
  return (
    <div className={cn("space-y-2", className)}>
      {Array.from({ length: lines }).map((_, i) => (
        <div
          key={i}
          className={cn("h-3 rounded-lg", shimmerClass())}
          style={{ width: i === lines - 1 ? "60%" : "100%" }}
        />
      ))}
    </div>
  )
}

// ─── List item Skeleton ──────────────────────

export function SkeletonList({ count = 5, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("space-y-2", className)}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-xl p-3">
          <div className={cn("h-8 w-8 shrink-0 rounded-lg", shimmerClass())} />
          <div className="flex-1 space-y-1.5">
            <div className={cn("h-3 w-2/5 rounded-lg", shimmerClass())} />
            <div className={cn("h-2.5 w-3/4 rounded-lg", shimmerClass())} />
          </div>
        </div>
      ))}
    </div>
  )
}

// ─── Stat cards Skeleton ─────────────────────

export function SkeletonStats({ count = 4, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("grid grid-cols-2 md:grid-cols-4 gap-3", className)}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card-sm p-5 space-y-2">
          <div className={cn("h-7 w-12 rounded-lg", shimmerClass())} />
          <div className={cn("h-3 w-16 rounded-lg", shimmerClass())} />
        </div>
      ))}
    </div>
  )
}

// ─── Page skeleton (reading page) ────────────

export function SkeletonReadingPage() {
  return (
    <div className="min-h-screen p-6 md:p-8" style={{ background: "var(--bg-page)" }}>
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8 flex items-center gap-3">
          <div className={cn("h-11 w-11 rounded-xl", shimmerClass())} />
          <div className="space-y-2">
            <div className={cn("h-6 w-32 rounded-lg", shimmerClass())} />
            <div className={cn("h-3 w-48 rounded-lg", shimmerClass())} />
          </div>
        </div>

        <div className="grid grid-cols-5 gap-6">
          <div className="col-span-3 space-y-6">
            {/* Input card */}
            <div className="card-sm p-5 space-y-4">
              <div className={cn("h-4 w-40 rounded-lg", shimmerClass())} />
              <div className={cn("h-[180px] w-full rounded-xl", shimmerClass())} />
              <div className={cn("h-9 w-28 rounded-xl", shimmerClass())} />
            </div>
            {/* Result cards */}
            <SkeletonCard />
            <SkeletonCard />
          </div>
          <div className="col-span-2 space-y-4">
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonList count={4} />
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Dashboard skeleton ──────────────────────

export function SkeletonDashboard() {
  return (
    <div className="min-h-screen p-6 md:p-10 max-w-6xl mx-auto" style={{ background: "var(--bg-page)" }}>
      {/* Hero */}
      <div className="mb-10 space-y-3">
        <div className={cn("h-3 w-24 rounded-lg", shimmerClass())} />
        <div className={cn("h-9 w-72 rounded-lg", shimmerClass())} />
        <div className={cn("h-4 w-60 rounded-lg", shimmerClass())} />
      </div>

      {/* Stats */}
      <SkeletonStats className="mb-8" />

      {/* Module cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
        {Array.from({ length: 7 }).map((_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    </div>
  )
}
