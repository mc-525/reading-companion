"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import {
  Search, BookOpen, Brain, Heart, Video, Library, Tag,
  Loader2, CornerDownLeft, FileText,
} from "lucide-react"

interface SearchResult {
  id: string
  type: "reading" | "reflection" | "emotion" | "video" | "book" | "theme"
  title: string
  snippet: string
  date: string
  tags?: string[]
  url: string
}

const TYPE_META: Record<string, { label: string; icon: typeof Search; color: string; bg: string }> = {
  reading:    { label: "阅读", icon: BookOpen, color: "var(--sage-dark)", bg: "var(--sage-light)" },
  reflection: { label: "思考", icon: Brain, color: "var(--lavender)", bg: "var(--lavender-light)" },
  emotion:    { label: "情绪", icon: Heart, color: "var(--rose)", bg: "var(--rose-light)" },
  video:      { label: "视频", icon: Video, color: "var(--slate)", bg: "var(--slate-light)" },
  book:       { label: "书架", icon: Library, color: "var(--sage-dark)", bg: "var(--sage-light)" },
  theme:      { label: "主题", icon: Tag, color: "var(--amber)", bg: "var(--amber-light)" },
}

export function GlobalSearch() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [results, setResults] = useState<SearchResult[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const abortRef = useRef<AbortController | null>(null)
  const router = useRouter()

  // Open/close with Cmd+K / Ctrl+K
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault()
        setOpen(o => !o)
      }
      if (e.key === "Escape" && open) {
        setOpen(false)
      }
    }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [open])

  // Focus input when opened
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50)
      setQuery("")
      setResults([])
      setSelectedIndex(0)
    }
  }, [open])

  // Debounced search
  useEffect(() => {
    if (!query.trim()) {
      setResults([])
      setTotal(0)
      return
    }

    if (abortRef.current) abortRef.current.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setLoading(true)
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query.trim())}`, {
          signal: controller.signal,
        })
        const data = await res.json()
        if (data.success) {
          setResults(data.results || [])
          setTotal(data.total || 0)
          setSelectedIndex(0)
        }
      } catch {
        if ((controller.signal as any)?.aborted) return
      } finally {
        setLoading(false)
      }
    }, 200)

    return () => clearTimeout(timer)
  }, [query])

  // Keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "ArrowDown") {
        e.preventDefault()
        setSelectedIndex(i => Math.min(i + 1, results.length - 1))
      } else if (e.key === "ArrowUp") {
        e.preventDefault()
        setSelectedIndex(i => Math.max(i - 1, 0))
      } else if (e.key === "Enter") {
        e.preventDefault()
        const item = results[selectedIndex]
        if (item) {
          setOpen(false)
          router.push(item.url)
        }
      }
    },
    [results, selectedIndex, router]
  )

  // Scroll selected into view
  useEffect(() => {
    const el = listRef.current?.children[selectedIndex] as HTMLElement | undefined
    el?.scrollIntoView({ block: "nearest" })
  }, [selectedIndex])

  const handleSelect = (item: SearchResult) => {
    setOpen(false)
    router.push(item.url)
  }

  if (!open) return null

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-[90]"
        style={{ background: "rgba(26, 21, 16, 0.3)" }}
        onClick={() => setOpen(false)}
      />

      {/* Dialog */}
      <div className="fixed left-1/2 top-[15%] z-[91] w-full max-w-xl -translate-x-1/2">
        <div
          className="mx-4 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200"
          style={{ background: "var(--bg-card)", border: "1px solid var(--sage-light)" }}
        >
          {/* Search input */}
          <div className="flex items-center gap-3 px-5 py-4 border-b" style={{ borderColor: "var(--border-light)" }}>
            <Search className="h-5 w-5 shrink-0" style={{ color: "var(--text-light)" }} />
            <input
              ref={inputRef}
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="搜索阅读笔记、思考、情绪、书籍..."
              className="flex-1 text-sm bg-transparent border-none outline-none"
              style={{ color: "var(--text)" }}
            />
            <kbd
              className="hidden sm:flex items-center gap-0.5 rounded-lg border px-2 py-0.5 text-[10px] font-medium"
              style={{ borderColor: "var(--border-light)", color: "var(--text-light)", background: "var(--bg-soft)" }}
            >
              <CornerDownLeft className="h-3 w-3" /> 选择
            </kbd>
          </div>

          {/* Results */}
          <div className="max-h-[400px] overflow-y-auto" ref={listRef}>
            {loading && (
              <div className="flex items-center justify-center py-12 gap-2 text-sm" style={{ color: "var(--text-light)" }}>
                <Loader2 className="h-4 w-4 animate-spin" />
                搜索中...
              </div>
            )}

            {!loading && query && results.length === 0 && (
              <div className="flex flex-col items-center justify-center py-12">
                <FileText className="h-8 w-8 mb-2" style={{ color: "var(--text-light)", opacity: 0.4 }} />
                <p className="text-sm" style={{ color: "var(--text-light)" }}>没有找到相关记录</p>
                <p className="text-xs mt-1" style={{ color: "var(--text-light)", opacity: 0.7 }}>
                  试试其他关键词
                </p>
              </div>
            )}

            {!query && (
              <div className="flex flex-col items-center justify-center py-12">
                <Search className="h-8 w-8 mb-2" style={{ color: "var(--text-light)", opacity: 0.4 }} />
                <p className="text-sm" style={{ color: "var(--text-light)" }}>输入关键词搜索你的所有记录</p>
                <p className="text-xs mt-1" style={{ color: "var(--text-light)", opacity: 0.7 }}>
                  覆盖阅读笔记、思考、情绪、书架、主题
                </p>
              </div>
            )}

            {results.map((item, i) => {
              const meta = TYPE_META[item.type]
              const Icon = meta.icon
              const selected = i === selectedIndex
              return (
                <button
                  key={item.id}
                  onClick={() => handleSelect(item)}
                  onMouseEnter={() => setSelectedIndex(i)}
                  className="w-full text-left px-5 py-3 flex items-start gap-3 transition-colors"
                  style={{
                    background: selected ? "var(--bg-soft)" : "transparent",
                  }}
                >
                  <div
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg mt-0.5"
                    style={{ background: meta.bg }}
                  >
                    <Icon className="h-4 w-4" style={{ color: meta.color }} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="text-[10px] font-medium rounded-full px-1.5 py-0.5"
                        style={{ background: meta.bg, color: meta.color }}
                      >
                        {meta.label}
                      </span>
                      <span className="text-sm font-medium truncate" style={{ color: "var(--text)" }}>
                        {item.title}
                      </span>
                    </div>
                    {item.snippet && (
                      <p
                        className="text-xs mt-0.5 line-clamp-2 leading-relaxed"
                        style={{ color: "var(--text-muted)" }}
                      >
                        {item.snippet}
                      </p>
                    )}
                    {item.tags && item.tags.length > 0 && (
                      <div className="flex gap-1 mt-1.5 flex-wrap">
                        {item.tags.map((tag, j) => (
                          <span
                            key={j}
                            className="text-[9px] px-1.5 py-0.5 rounded-full"
                            style={{ background: "var(--sage-light)", color: "var(--sage-dark)" }}
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  {item.date && (
                    <span className="text-[10px] shrink-0 mt-1" style={{ color: "var(--text-light)" }}>
                      {item.date.slice(0, 10)}
                    </span>
                  )}
                </button>
              )
            })}

            {total > 20 && (
              <div
                className="text-center py-3 text-[10px] border-t"
                style={{ borderColor: "var(--border-light)", color: "var(--text-light)" }}
              >
                显示前 20 条，共 {total} 条匹配
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
