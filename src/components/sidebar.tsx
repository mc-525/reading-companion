"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useState, useRef, useCallback } from "react"
import {
  BookOpen, Video, Brain, Heart, PenLine, FlaskConical, LayoutDashboard,
  User, Library, Tag, LayoutGrid, Zap, Sun, Moon, Search, Loader2,
  GraduationCap, Globe, Home,
} from "lucide-react"

const navGroups = [
  {
    label: "导航",
    items: [
      { href: "/", label: "首页", icon: Home, color: "sage" },
      { href: "/reading/views", label: "多维视图", icon: LayoutGrid, color: "cyan" },
    ],
  },
  {
    label: "学习",
    items: [
      { href: "/exam", label: "考试中心", icon: GraduationCap, color: "olive" },
      { href: "/reading", label: "阅读中心", icon: BookOpen, color: "teal" },
      { href: "/bookshelf", label: "我的书架", icon: Library, color: "sienna" },
    ],
  },
  {
    label: "探索",
    items: [
      { href: "/videos", label: "视频中心", icon: Video, color: "lavender" },
      { href: "/blog", label: "博客收藏", icon: Globe, color: "terracotta" },
      { href: "/research", label: "研究中心", icon: FlaskConical, color: "mauve" },
      { href: "/writing", label: "写作中心", icon: PenLine, color: "sage" },
    ],
  },
  {
    label: "内心",
    items: [
      { href: "/reflections", label: "思考中心", icon: Brain, color: "indigo" },
      { href: "/emotions", label: "情绪中心", icon: Heart, color: "rose" },
      { href: "/inspiration", label: "灵感火花", icon: Zap, color: "amber" },
      { href: "/themes", label: "主题分类", icon: Tag, color: "slate" },
    ],
  },
]

const navItems = navGroups.flatMap(g => g.items)

const bottomItems = [
  { href: "/profile", label: "成长档案", icon: User },
]

const typeMeta: Record<string, { label: string; icon: string; color: string }> = {
  reading: { label: "阅读", icon: "📖", color: "var(--sage-dark)" },
  video: { label: "视频", icon: "🎬", color: "var(--lavender)" },
  reflection: { label: "思考", icon: "💭", color: "var(--slate)" },
  emotion: { label: "情绪", icon: "💗", color: "var(--rose)" },
  book: { label: "书架", icon: "📚", color: "var(--amber)" },
  theme: { label: "主题", icon: "🏷️", color: "var(--sage)" },
  blog: { label: "博客", icon: "📝", color: "var(--terracotta)" },
  treehole: { label: "树洞", icon: "🌳", color: "var(--sage-dark)" },
  writing: { label: "写作", icon: "✍️", color: "var(--slate)" },
}

interface SearchResult {
  id: string
  type: string
  title: string
  snippet: string
  date: string
  tags?: string[]
  url: string
}

export function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const [isDark, setIsDark] = useState(false)

  // 搜索状态
  const [searchQuery, setSearchQuery] = useState("")
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [searching, setSearching] = useState(false)
  const [showResults, setShowResults] = useState(false)
  const [searchHistory, setSearchHistory] = useState<string[]>([])
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const searchContainerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- 初始化主题需读取 localStorage / matchMedia，SSR 期不可用 */
    const saved = localStorage.getItem("reading-companion-theme")
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches
    const shouldBeDark = saved === "dark" || (!saved && prefersDark)
    setIsDark(shouldBeDark)
    if (shouldBeDark) {
      document.documentElement.setAttribute("data-theme", "dark")
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [])

  // 加载搜索历史
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- 初始化搜索历史需读取 localStorage，SSR 期不可用 */
    try {
      const history = JSON.parse(localStorage.getItem("search-history") || "[]")
      setSearchHistory(history.slice(0, 5))
    } catch { setSearchHistory([]) }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [])

  // 点击外部关闭搜索结果
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setShowResults(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const toggleTheme = () => {
    const newDark = !isDark
    setIsDark(newDark)
    if (newDark) {
      document.documentElement.setAttribute("data-theme", "dark")
      localStorage.setItem("reading-companion-theme", "dark")
    } else {
      document.documentElement.removeAttribute("data-theme")
      localStorage.setItem("reading-companion-theme", "light")
    }
  }

  // 防抖搜索
  const doSearch = useCallback((q: string) => {
    if (!q.trim()) {
      setSearchResults([])
      setSearching(false)
      return
    }
    setSearching(true)
    fetch(`/api/search?q=${encodeURIComponent(q.trim())}`)
      .then(r => r.json())
      .then(data => {
        setSearchResults(data.results || [])
        setSearching(false)
      })
      .catch(() => setSearching(false))
  }, [])

  const onSearchInput = (value: string) => {
    setSearchQuery(value)
    setShowResults(true)
    if (searchTimer.current) clearTimeout(searchTimer.current)
    searchTimer.current = setTimeout(() => doSearch(value), 300)
  }

  // 点击搜索结果跳转
  const onResultClick = (result: SearchResult) => {
    // 记录到搜索历史
    const history = JSON.parse(localStorage.getItem("search-history") || "[]")
    const newHistory = [searchQuery, ...history.filter((h: string) => h !== searchQuery)].slice(0, 5)
    localStorage.setItem("search-history", JSON.stringify(newHistory))
    setSearchHistory(newHistory)

    setShowResults(false)
    setSearchQuery("")
    setSearchResults([])
    router.push(result.url)
  }

  return (
    <aside style={{
      background: "var(--bg-card)",
      borderRight: "1px solid var(--border)",
      zIndex: 50,
    }} className="fixed left-0 top-0 flex h-full w-56 flex-col">
      <div className="flex h-14 items-center px-6" style={{ borderBottom: "1px solid var(--border)" }}>
        <Link href="/" className="flex items-center gap-2 font-semibold" style={{ color: "var(--text)" }}>
          <BookOpen className="h-5 w-5" style={{ color: "var(--sage-dark)" }} />
          <span>Reading and Live</span>
        </Link>
      </div>

      {/* 智能搜索框 */}
      <div className="px-3 pb-2" ref={searchContainerRef}>
        <div className="relative w-full">
          <div className="flex items-center gap-2 rounded-lg px-3 py-2 w-full" style={{
            background: "var(--bg-soft)",
            border: "1px solid var(--border)",
          }}>
            <Search className="h-3.5 w-3.5 flex-shrink-0" style={{ color: "var(--text-muted)" }} />
            <input
              type="text"
              value={searchQuery}
              onChange={e => onSearchInput(e.target.value)}
              onFocus={() => setShowResults(true)}
              placeholder="搜索内容…"
              className="flex-1 min-w-0 bg-transparent text-xs outline-none"
              style={{ color: "var(--text)" }}
            />
            {searching && <Loader2 className="h-3 w-3 animate-spin flex-shrink-0" style={{ color: "var(--text-muted)" }} />}
          </div>

          {/* 搜索结果面板 */}
          {showResults && (
            <div className="absolute left-0 right-0 top-full mt-1 rounded-xl shadow-2xl overflow-hidden z-50" style={{
              background: "var(--bg-card)",
              border: "1px solid var(--border)",
              maxHeight: "60vh",
              overflowY: "auto",
              width: "100%",
            }}>
              {/* 无搜索词时显示历史 */}
              {!searchQuery.trim() && searchHistory.length > 0 && (
                <div className="p-2">
                  <p className="text-[10px] font-medium px-2 py-1" style={{ color: "var(--text-muted)" }}>最近搜索</p>
                  {searchHistory.map((h, i) => (
                    <button
                      key={i}
                      onClick={() => { setSearchQuery(h); doSearch(h); setShowResults(true) }}
                      className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs text-left transition-colors hover:opacity-80"
                      style={{ color: "var(--text-muted)" }}
                    >
                      <Search className="h-3 w-3 opacity-50" />
                      {h}
                    </button>
                  ))}
                </div>
              )}

              {/* 搜索结果 */}
              {searchQuery.trim() && !searching && searchResults.length === 0 && (
                <div className="p-4 text-center">
                  <p className="text-xs" style={{ color: "var(--text-muted)" }}>未找到相关内容</p>
                  <p className="text-[10px] mt-1" style={{ color: "var(--text-light)" }}>试试其他关键词？</p>
                </div>
              )}

              {searchResults.length > 0 && (
                <div className="p-1.5">
                  <p className="text-[10px] font-medium px-2 py-1" style={{ color: "var(--text-muted)" }}>
                    找到 {searchResults.length} 条结果
                  </p>
                  {searchResults.map((result) => {
                    const meta = typeMeta[result.type] || typeMeta.reading
                    return (
                      <button
                        key={result.id}
                        onClick={() => onResultClick(result)}
                        className="w-full flex items-start gap-2 px-2 py-2 rounded-lg text-left transition-all hover:opacity-80"
                        style={{ borderBottom: "1px solid var(--border-light)" }}
                      >
                        <span className="text-sm flex-shrink-0 mt-0.5">{meta.icon}</span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-medium truncate" style={{ color: "var(--text)" }}>{result.title}</span>
                            <span className="text-[9px] px-1 py-0.5 rounded flex-shrink-0" style={{
                              background: "var(--bg-soft)",
                              color: meta.color,
                            }}>{meta.label}</span>
                          </div>
                          {result.snippet && (
                            <p className="text-[10px] mt-0.5 line-clamp-2" style={{ color: "var(--text-muted)" }}>{result.snippet}</p>
                          )}
                          {result.tags && result.tags.length > 0 && (
                            <div className="flex gap-1 mt-1 flex-wrap">
                              {result.tags.map((tag, i) => (
                                <span key={i} className="text-[8px] px-1 rounded" style={{
                                  background: "var(--sage-light)",
                                  color: "var(--sage-dark)",
                                }}>{tag}</span>
                              ))}
                            </div>
                          )}
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <nav className="flex-1 space-y-2 px-3 pb-3 overflow-y-auto">
        {navGroups.map((group) => (
          <div key={group.label}>
            <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--text-light)" }}>
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon
                const isActive = pathname === item.href
                const c = item.color
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    style={{
                      background: isActive ? `var(--${c}-light)` : "transparent",
                      color: isActive ? `var(--${c}-dark)` : "var(--text-muted)",
                      borderRadius: "var(--radius-sm)",
                    }}
                    className="flex items-center gap-3 px-3 py-2 text-sm font-medium transition-all hover:opacity-80"
                  >
                    <Icon className="h-4 w-4" style={isActive ? { color: `var(--${c}-dark)` } : undefined} />
                    {item.label}
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="p-3" style={{ borderTop: "1px solid var(--border)" }}>
        {bottomItems.map((item) => {
          const Icon = item.icon
          const isActive = pathname === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              style={{
                background: isActive ? "var(--sage-light)" : "transparent",
                color: isActive ? "var(--sage-dark)" : "var(--text-muted)",
                borderRadius: "var(--radius-sm)",
              }}
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:opacity-80"
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          )
        })}
        <button
          onClick={toggleTheme}
          style={{
            background: "var(--bg-soft)",
            color: "var(--text-muted)",
            borderRadius: "var(--radius-sm)",
            border: "1px solid var(--border)",
          }}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium transition-all hover:opacity-80 mt-2"
        >
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          {isDark ? "开灯" : "关灯"}
        </button>
      </div>
    </aside>
  )
}
