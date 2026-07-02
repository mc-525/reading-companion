"use client"

import { useState, useEffect, useMemo } from "react"
import {
  LayoutGrid, Table2, CalendarDays, BarChart3, GalleryVerticalEnd,
  BookOpen, Hash, Loader2, ChevronLeft, ChevronRight, Search,
  ArrowUpDown, ArrowUp, ArrowDown, Trash2,
} from "lucide-react"

type ViewMode = "dashboard" | "table" | "calendar" | "gallery"

interface ReadingRecord {
  _file: string
  _meta?: { id: string; created_at: string; source_text?: string; type?: string }
  id?: string; created_at?: string; title?: string; author?: string
  content?: string; raw?: string; category?: string; type?: string
  rating?: number; tags?: string[]; [key: string]: any
}

const VIEWS: { key: ViewMode; label: string; icon: any }[] = [
  { key: "dashboard", label: "仪表盘", icon: BarChart3 },
  { key: "table", label: "表格", icon: Table2 },
  { key: "calendar", label: "日历", icon: CalendarDays },
  { key: "gallery", label: "画册", icon: GalleryVerticalEnd },
]

export default function ReadingViewsPage() {
  const [view, setView] = useState<ViewMode>("dashboard")
  const [records, setRecords] = useState<ReadingRecord[]>([])
  const [stats, setStats] = useState<any>({})
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [sortKey, setSortKey] = useState<string>("created_at")
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc")
  const [deleting, setDeleting] = useState<string | null>(null)

  useEffect(() => {
    fetch("/api/reading/list").then(r => r.json()).then(d => {
      if (d.success) { setRecords(d.data); setStats(d.stats) }
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [])

  const handleDelete = async (r: ReadingRecord) => {
    const id = r._meta?.id || r.id || r._file?.replace(".json", "")
    const cat = (r.category || r.type || r._meta?.type || "reading").toLowerCase()
    if (!id) return
    setDeleting(id)
    try {
      const res = await fetch(`/api/quick-capture?id=${encodeURIComponent(id)}&category=${cat}`, { method: "DELETE" })
      const json = await res.json()
      if (json.success) setRecords(prev => prev.filter(item => item._file !== r._file))
    } catch {} finally { setDeleting(null) }
  }

  const filtered = useMemo(() => {
    let items = [...records]
    if (search) {
      const q = search.toLowerCase()
      items = items.filter(r =>
        (r.title || "").toLowerCase().includes(q) ||
        (r.raw || "").toLowerCase().includes(q) ||
        (r.content || "").toLowerCase().includes(q) ||
        (r.author || "").toLowerCase().includes(q) ||
        (r.category || r.type || "").toLowerCase().includes(q)
      )
    }
    items.sort((a, b) => {
      const getVal = (r: any, k: string) => {
        if (k === "created_at") return r._meta?.created_at || r.created_at || ""
        if (k === "title") return r.title || r.raw?.slice(0, 50) || ""
        if (k === "category") return r.category || r.type || r._meta?.type || ""
        return r[k] || ""
      }
      const va = getVal(a, sortKey); const vb = getVal(b, sortKey)
      const cmp = typeof va === "string" ? va.localeCompare(vb) : va - vb
      return sortDir === "asc" ? cmp : -cmp
    })
    return items
  }, [records, search, sortKey, sortDir])

  const toggleSort = (key: string) => {
    if (sortKey === key) setSortDir(d => d === "asc" ? "desc" : "asc")
    else { setSortKey(key); setSortDir("desc") }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--bg-page)" }}>
        <Loader2 className="h-6 w-6 animate-spin" style={{ color: "var(--sage)" }} />
      </div>
    )
  }

  const SortIcon = ({ k }: { k: string }) => {
    if (sortKey !== k) return <ArrowUpDown className="h-3 w-3 opacity-30" />
    return sortDir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />
  }

  const DashboardView = () => {
    const topCategories = Object.entries(stats.categories || {}).sort((a: any, b: any) => b[1] - a[1]).slice(0, 8)
    const dates = Object.keys(stats.byDate || {}).sort()
    const maxCount = Math.max(...Object.values(stats.byDate || {}) as number[], 1)

    const statCards = [
      { label: "总记录", value: stats.total, bg: "var(--sage-light)", text: "var(--sage-dark)", icon: BookOpen },
      { label: "本月新增", value: stats.thisMonth, bg: "var(--rose-light)", text: "var(--rose)", icon: Hash },
      { label: "分类数", value: Object.keys(stats.categories || {}).length, bg: "var(--lavender-light)", text: "var(--lavender)", icon: LayoutGrid },
      { label: "覆盖天数", value: Object.keys(stats.byDate || {}).length, bg: "var(--amber-light)", text: "var(--amber)", icon: CalendarDays },
    ]

    const barColors = ["var(--sage)", "var(--rose)", "var(--lavender)", "var(--terracotta)", "var(--slate)", "var(--amber)", "var(--sage-dark)", "var(--sand)"]

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-4 gap-4">
          {statCards.map((card, i) => (
            <div key={i} className="rounded-xl p-5 shadow-sm" style={{ background: card.bg }}>
              <card.icon className="h-5 w-5 mb-2" style={{ color: card.text, opacity: 0.6 }} />
              <div className="text-3xl font-bold" style={{ color: card.text }}>{card.value}</div>
              <div className="text-xs mt-1" style={{ color: card.text, opacity: 0.7 }}>{card.label}</div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div className="card-sm p-5">
            <h3 className="text-sm font-semibold mb-4" style={{ color: "var(--text)" }}>分类分布</h3>
            <div className="space-y-3">
              {topCategories.map(([cat, count]: [string, any], i: number) => {
                const pct = Math.round((count as number) / stats.total * 100)
                return (
                  <div key={cat}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span style={{ color: "var(--text-muted)" }}>{cat}</span>
                      <span style={{ color: "var(--text-light)" }}>{count} ({pct}%)</span>
                    </div>
                    <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--bg-hover)" }}>
                      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: barColors[i % barColors.length] }} />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          <div className="card-sm p-5">
            <h3 className="text-sm font-semibold mb-4" style={{ color: "var(--text)" }}>阅读时间线</h3>
            <div className="flex items-end gap-1 h-32">
              {dates.slice(-30).map((date) => {
                const count = stats.byDate[date] || 0
                const height = Math.max(4, count / maxCount * 100)
                return (
                  <div key={date} className="flex-1 flex flex-col items-center gap-1 group relative">
                    <div className="w-full rounded-t transition-all" style={{ height: `${height}%`, background: "var(--sage)" }} />
                    <div className="hidden group-hover:block absolute -top-8 text-[9px] text-white px-2 py-0.5 rounded whitespace-nowrap" style={{ background: "var(--text)" }}>
                      {date.slice(5)}: {count}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>

        <div className="card-sm p-5">
          <h3 className="text-sm font-semibold mb-3" style={{ color: "var(--text)" }}>最近记录</h3>
          <div className="space-y-2">
            {filtered.slice(0, 5).map((r, i) => {
              const title = r.title || (r.raw || "").slice(0, 40) || r._file || "无标题"
              const date = (r._meta?.created_at || r.created_at || "").slice(0, 10)
              const cat = r.category || r.type || "笔记"
              const catStyle: Record<string, string> = {
                "reading": "tag-sage", "emotion": "tag-rose", "reflection": "tag-lavender", "video": "tag-slate",
              }
              return (
                <div key={i} className="flex items-center gap-3 text-xs py-2 border-b last:border-0" style={{ color: "var(--text-muted)", borderColor: "var(--border-light)" }}>
                  <span className="w-16 shrink-0" style={{ color: "var(--text-light)" }}>{date}</span>
                  <span className={catStyle[cat] || "tag-sand"} style={{ fontSize: "9px" }}>{cat}</span>
                  <span className="truncate flex-1">{title}</span>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    )
  }

  const TableView = () => (
    <div className="card-sm overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b" style={{ borderColor: "var(--border-light)", background: "var(--bg-page)" }}>
              {["日期", "标题", "分类", "摘要", "操作"].map((h, i) => {
                const keys = ["created_at", "title", "category", "", ""]
                return (
                  <th key={i} className={`${i === 4 ? "text-right" : "text-left"} px-4 py-3 text-[10px] font-semibold uppercase tracking-wider cursor-pointer select-none`}
                    style={{ color: "var(--text-light)" }}
                    onClick={() => keys[i] && toggleSort(keys[i])}>
                    <div className="flex items-center gap-1">{h}{keys[i] && <SortIcon k={keys[i]} />}</div>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && <tr><td colSpan={5} className="text-center py-12 text-sm" style={{ color: "var(--text-light)" }}>暂无记录</td></tr>}
            {filtered.map((r, i) => {
              const title = r.title || (r.raw || "").slice(0, 50) || r._file || "无标题"
              const date = (r._meta?.created_at || r.created_at || "").slice(0, 10)
              const cat = r.category || r.type || "笔记"
              const summary = (r.content || r.raw || "").slice(0, 80)
              const catStyle: Record<string, string> = { "reading": "tag-sage", "emotion": "tag-rose", "reflection": "tag-lavender", "video": "tag-slate" }
              return (
                <tr key={i} className="border-b hover:bg-[var(--bg-hover)]/50 transition-colors" style={{ borderColor: "var(--border-light)" }}>
                  <td className="px-4 py-3 text-xs whitespace-nowrap" style={{ color: "var(--text-light)" }}>{date}</td>
                  <td className="px-4 py-3 text-xs font-medium max-w-[180px] truncate" style={{ color: "var(--text)" }}>{title}</td>
                  <td className="px-4 py-3"><span className={catStyle[cat] || "tag-sand"} style={{ fontSize: "10px" }}>{cat}</span></td>
                  <td className="px-4 py-3 text-[11px] max-w-[250px] truncate" style={{ color: "var(--text-light)" }}>{summary}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button className="text-[10px]" style={{ color: "var(--sage-dark)" }}>查看</button>
                      <button onClick={() => handleDelete(r)} disabled={deleting === (r._meta?.id || r.id || r._file?.replace(".json",""))}
                        className="p-1 rounded hover:bg-red-50 transition-colors" title="删除">
                        <Trash2 className="h-3 w-3" style={{ color: "var(--terracotta)" }} />
                      </button>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )

  const CalendarView = () => {
    const [month, setMonth] = useState(() => { const d = new Date(); return d.getFullYear() * 12 + d.getMonth() })
    const year = Math.floor(month / 12); const mon = month % 12
    const firstDay = new Date(year, mon, 1).getDay()
    const daysInMonth = new Date(year, mon + 1, 0).getDate()
    const weekdays = ["(placeholder)", "(placeholder)", "(placeholder)", "(placeholder)", "(placeholder)", "(placeholder)", "(placeholder)"]

    const recordsByDate: Record<string, ReadingRecord[]> = {}
    for (const r of filtered) {
      const d = (r._meta?.created_at || r.created_at || "").slice(0, 10)
      if (!recordsByDate[d]) recordsByDate[d] = []
      recordsByDate[d].push(r)
    }

    const cells: { day: number; date: string; records: ReadingRecord[] }[] = []
    for (let i = 0; i < firstDay; i++) cells.push({ day: 0, date: "", records: [] })
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(mon + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`
      cells.push({ day: d, date: dateStr, records: recordsByDate[dateStr] || [] })
    }

    return (
      <div className="card-sm p-5">
        <div className="flex items-center justify-between mb-4">
          <button onClick={() => setMonth(m => m - 1)} className="p-2 rounded-lg" style={{ color: "var(--text-light)" }}><ChevronLeft className="h-4 w-4" /></button>
          <h3 className="text-sm font-semibold" style={{ color: "var(--text)" }}>{year}年{mon + 1}月</h3>
          <button onClick={() => setMonth(m => m + 1)} className="p-2 rounded-lg" style={{ color: "var(--text-light)" }}><ChevronRight className="h-4 w-4" /></button>
        </div>
        <div className="grid grid-cols-7 mb-2">
          {weekdays.map(w => <div key={w} className="text-center text-[10px] font-medium py-1" style={{ color: "var(--text-light)" }}>{w}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((cell, i) => {
            const isToday = cell.date === new Date().toISOString().slice(0, 10)
            return (
              <div key={i} className={`min-h-[70px] rounded-lg p-1 border ${cell.day === 0 ? "border-transparent" : isToday ? "border-[var(--sage)]" : "border-[var(--border-light)]"}`}
                style={isToday ? { background: "var(--sage-light)" } : undefined}>
                {cell.day > 0 && (<>
                  <div className="text-[9px] font-medium mb-0.5" style={{ color: isToday ? "var(--sage-dark)" : "var(--text-light)" }}>{cell.day}</div>
                  {cell.records.slice(0, 3).map((r, j) => (
                    <div key={j} className="text-[7px] truncate rounded px-0.5 mb-0.5 leading-tight" style={{ background: "var(--bg-page)", color: "var(--text-muted)" }}>
                      {r.title || (r.raw || "").slice(0, 15)}
                    </div>
                  ))}
                  {cell.records.length > 3 && <div className="text-[7px]" style={{ color: "var(--sage)" }}>+{cell.records.length - 3}</div>}
                </>)}
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  const GalleryView = () => (
    <div className="grid grid-cols-3 gap-4">
      {filtered.length === 0 && <div className="col-span-3 text-center py-12 text-sm" style={{ color: "var(--text-light)" }}>暂无记录</div>}
      {filtered.map((r, i) => {
        const title = r.title || (r.raw || "").slice(0, 30) || "无标题"
        const date = (r._meta?.created_at || r.created_at || "").slice(0, 10)
        const cat = r.category || r.type || "笔记"
        const content = (r.content || r.raw || "无内容").slice(0, 100)
        const catGrad: Record<string, string> = { reading: "var(--sage)", emotion: "var(--rose)", reflection: "var(--lavender)", video: "var(--slate)" }
        const catTag: Record<string, string> = { reading: "tag-sage", emotion: "tag-rose", reflection: "tag-lavender", video: "tag-slate" }
        return (
          <div key={i} className="card-sm overflow-hidden group hover:shadow-md transition-all">
            <div className="h-2" style={{ background: catGrad[cat] || "var(--border)" }} />
            <div className="p-4">
              <span className={catTag[cat] || "tag-sand"} style={{ fontSize: "9px" }}>{cat}</span>
              <h4 className="text-sm font-semibold mt-2 leading-snug" style={{ color: "var(--text)" }}>{title}</h4>
              <p className="text-[10px] mt-2 line-clamp-3 leading-relaxed" style={{ color: "var(--text-light)" }}>{content}</p>
              <div className="text-[9px] mt-3" style={{ color: "var(--text-light)" }}>{date}</div>
            </div>
          </div>
        )
      })}
    </div>
  )

  return (
    <div className="min-h-screen p-6" style={{ background: "var(--bg-page)" }}>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold" style={{ color: "var(--text)" }}>阅读多维视图</h1>
          <p className="text-xs mt-1" style={{ color: "var(--text-light)" }}>
            {stats.total} 条记录 / {Object.keys(stats.categories || {}).length} 个分类 / 覆盖 {Object.keys(stats.byDate || {}).length} 天
          </p>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "var(--text-light)" }} />
          <input value={search} onChange={e => setSearch(e.target.value)}
            className="w-48 rounded-lg border pl-8 pr-3 py-2 text-xs outline-none transition-all"
            style={{ borderColor: "var(--border)", background: "var(--bg-card)", color: "var(--text)" }}
            placeholder="搜索..." />
        </div>
      </div>

      <div className="flex items-center gap-1 mb-6 rounded-xl border p-1 w-fit" style={{ background: "var(--bg-card)", borderColor: "var(--border-light)" }}>
        {VIEWS.map(v => {
          const active = view === v.key
          return (
            <button key={v.key} onClick={() => setView(v.key)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium transition-all"
              style={active ? { background: "var(--sage-dark)", color: "white" } : { color: "var(--text-muted)" }}>
              <v.icon className="h-3.5 w-3.5" /> {v.label}
            </button>
          )
        })}
      </div>

      {view === "dashboard" && <DashboardView />}
      {view === "table" && <TableView />}
      {view === "calendar" && <CalendarView />}
      {view === "gallery" && <GalleryView />}
    </div>
  )
}
