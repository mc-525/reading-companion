"use client"

import { useState, useEffect, useMemo } from "react"
import {
  LayoutGrid, Table2, CalendarDays, BarChart3, GalleryVerticalEnd,
  BookOpen, Hash, Loader2, ChevronLeft, ChevronRight, Search,
  ArrowUpDown, ArrowUp, ArrowDown, Trash2, Brain, Heart, Zap, Film, FileText,
  Eye, Edit3, Save, X, ExternalLink, MessageCircle,
} from "lucide-react"
import { Button } from "@/components/ui/button"

type ViewMode = "dashboard" | "table" | "calendar" | "gallery"

interface AllRecord {
  id: string
  category: string
  type: string
  content: string
  title: string
  createdAt: string
  fullContent?: string
  sourceUrl?: string
  rawData?: any
}

const VIEWS: { key: ViewMode; label: string; icon: any }[] = [
  { key: "dashboard", label: "仪表盘", icon: BarChart3 },
  { key: "table", label: "表格", icon: Table2 },
  { key: "calendar", label: "日历", icon: CalendarDays },
  { key: "gallery", label: "画册", icon: GalleryVerticalEnd },
]

const CATEGORY_META: Record<string, { label: string; icon: any; color: string; tag: string; grad: string }> = {
  reading: { label: "阅读", icon: BookOpen, color: "var(--sage)", tag: "tag-sage", grad: "var(--sage)" },
  reflection: { label: "思考", icon: Brain, color: "var(--indigo)", tag: "tag-lavender", grad: "var(--indigo)" },
  emotion: { label: "情绪", icon: Heart, color: "var(--rose)", tag: "tag-rose", grad: "var(--rose)" },
  video: { label: "视频", icon: Film, color: "var(--slate)", tag: "tag-slate", grad: "var(--slate)" },
  idea: { label: "灵感", icon: Zap, color: "var(--amber)", tag: "tag-amber", grad: "var(--amber)" },
  article: { label: "文章", icon: FileText, color: "var(--teal)", tag: "tag-sage", grad: "var(--teal)" },
  theme: { label: "主题", icon: Hash, color: "var(--terracotta)", tag: "tag-amber", grad: "var(--terracotta)" },
}

function catMeta(cat: string) {
  return CATEGORY_META[cat] || { label: cat, icon: Hash, color: "var(--sand)", tag: "tag-sand", grad: "var(--sand)" }
}

export default function ReadingViewsPage() {
  const [view, setView] = useState<ViewMode>("dashboard")
  const [records, setRecords] = useState<AllRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [sortKey, setSortKey] = useState<string>("created_at")
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc")
  const [deleting, setDeleting] = useState<string | null>(null)
  const [viewing, setViewing] = useState<AllRecord | null>(null)
  const [editing, setEditing] = useState<AllRecord | null>(null)
  const [editForm, setEditForm] = useState({ title: "", content: "" })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetch("/api/quick-capture?limit=500").then(r => r.json()).then(d => {
      if (d.success) { setRecords(d.items || []) }
      setLoading(false)
    }).catch(() => setLoading(false))
  }, [])

  const stats = useMemo(() => {
    const byCategory: Record<string, number> = {}
    const byDate: Record<string, number> = {}
    let thisMonth = 0
    const now = new Date()
    const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`

    for (const r of records) {
      byCategory[r.category] = (byCategory[r.category] || 0) + 1
      const date = (r.createdAt || "").slice(0, 10)
      if (date) {
        byDate[date] = (byDate[date] || 0) + 1
        if (date >= monthStart) thisMonth++
      }
    }

    return {
      total: records.length,
      thisMonth,
      categories: byCategory,
      byDate,
      days: Object.keys(byDate).length,
      types: Object.keys(byCategory).length,
    }
  }, [records])

  const handleDelete = async (r: AllRecord) => {
    if (!confirm("确定要删除这条记录吗？此操作不可撤销。")) return
    setDeleting(r.id)
    try {
      const res = await fetch(`/api/quick-capture?id=${encodeURIComponent(r.id)}&category=${r.category}`, { method: "DELETE" })
      const json = await res.json()
      if (json.success) setRecords(prev => prev.filter(item => item.id !== r.id))
    } catch {} finally { setDeleting(null) }
  }

  const openView = async (r: AllRecord) => {
    if (!r.fullContent) {
      try {
        const res = await fetch(`/api/quick-capture?limit=500&full=1`)
        const json = await res.json()
        if (json.success) {
          const found = (json.items || []).find((x: AllRecord) => x.id === r.id)
          if (found) {
            setViewing(found)
            return
          }
        }
      } catch {}
    }
    setViewing(r)
  }

  const openEdit = (r: AllRecord) => {
    setEditing(r)
    setEditForm({
      title: r.title || "",
      content: r.fullContent || r.content || "",
    })
  }

  const saveEdit = async () => {
    if (!editing) return
    setSaving(true)
    try {
      const res = await fetch("/api/quick-capture", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editing.id,
          category: editing.category,
          patch: { title: editForm.title, content: editForm.content, name: editForm.title },
        }),
      })
      const json = await res.json()
      if (json.success) {
        setRecords(prev => prev.map(item => item.id === editing.id ? {
          ...item,
          title: editForm.title,
          content: editForm.content.slice(0, 120),
          fullContent: editForm.content,
        } : item))
        setEditing(null)
      }
    } catch {} finally { setSaving(false) }
  }

  const filtered = useMemo(() => {
    let items = [...records]
    if (search) {
      const q = search.toLowerCase()
      items = items.filter(r =>
        (r.title || "").toLowerCase().includes(q) ||
        (r.content || "").toLowerCase().includes(q) ||
        (r.type || "").toLowerCase().includes(q) ||
        (r.category || "").toLowerCase().includes(q)
      )
    }
    items.sort((a, b) => {
      const getVal = (r: AllRecord, k: string) => {
        if (k === "created_at") return r.createdAt || ""
        if (k === "title") return r.title || ""
        if (k === "category") return r.category || ""
        return (r as any)[k] || ""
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

    const barColors = ["var(--sage)", "var(--rose)", "var(--indigo)", "var(--amber)", "var(--slate)", "var(--terracotta)", "var(--teal)", "var(--sand)"]

    const statCards = [
      { label: "总记录", value: stats.total, bg: "var(--sage-light)", text: "var(--sage-dark)", icon: BookOpen },
      { label: "本月新增", value: stats.thisMonth, bg: "var(--rose-light)", text: "var(--rose)", icon: Hash },
      { label: "内容类型", value: stats.types, bg: "var(--indigo-light)", text: "var(--indigo)", icon: LayoutGrid },
      { label: "覆盖天数", value: stats.days, bg: "var(--amber-light)", text: "var(--amber)", icon: CalendarDays },
    ]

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
            <h3 className="text-sm font-semibold mb-4" style={{ color: "var(--text)" }}>内容类型分布</h3>
            <div className="space-y-3">
              {topCategories.map(([cat, count]: [string, any], i: number) => {
                const meta = catMeta(cat)
                const pct = Math.round((count as number) / stats.total * 100)
                return (
                  <div key={cat}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span style={{ color: "var(--text-muted)" }}>{meta.label}</span>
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
            <h3 className="text-sm font-semibold mb-4" style={{ color: "var(--text)" }}>记录时间线</h3>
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
              const title = r.title || r.content?.slice(0, 40) || r.id || "无标题"
              const date = (r.createdAt || "").slice(0, 10)
              const meta = catMeta(r.category)
              return (
                <div key={i} className="flex items-center gap-3 text-xs py-2 border-b last:border-0" style={{ color: "var(--text-muted)", borderColor: "var(--border-light)" }}>
                  <span className="w-16 shrink-0" style={{ color: "var(--text-light)" }}>{date}</span>
                  <span className={meta.tag} style={{ fontSize: "9px" }}>{meta.label}</span>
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
              {["日期", "标题", "类型", "摘要", "操作"].map((h, i) => {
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
              const title = r.title || r.content?.slice(0, 50) || "无标题"
              const date = (r.createdAt || "").slice(0, 10)
              const meta = catMeta(r.category)
              const summary = (r.content || "").slice(0, 80)
              return (
                <tr key={i} className="border-b hover:bg-[var(--bg-hover)]/50 transition-colors cursor-pointer" style={{ borderColor: "var(--border-light)" }}
                  onClick={() => openView(r)}>
                  <td className="px-4 py-3 text-xs whitespace-nowrap" style={{ color: "var(--text-light)" }}>{date}</td>
                  <td className="px-4 py-3 text-xs font-medium max-w-[180px] truncate" style={{ color: "var(--text)" }}>{title}</td>
                  <td className="px-4 py-3"><span className={meta.tag} style={{ fontSize: "10px" }}>{meta.label}</span></td>
                  <td className="px-4 py-3 text-[11px] max-w-[250px] truncate" style={{ color: "var(--text-light)" }}>{summary}</td>
                  <td className="px-4 py-3 text-right" onClick={e => e.stopPropagation()}>
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => openView(r)} className="p-1 rounded hover:bg-[var(--bg-soft)]" title="查看">
                        <Eye className="h-3.5 w-3.5" style={{ color: "var(--text-muted)" }} />
                      </button>
                      <button onClick={() => openEdit(r)} className="p-1 rounded hover:bg-[var(--bg-soft)]" title="编辑">
                        <Edit3 className="h-3.5 w-3.5" style={{ color: "var(--olive)" }} />
                      </button>
                      <button onClick={() => handleDelete(r)} disabled={deleting === r.id}
                        className="p-1 rounded hover:bg-red-50 transition-colors" title="删除">
                        <Trash2 className="h-3.5 w-3.5" style={{ color: "var(--terracotta)" }} />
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
    const weekdays = ["日", "一", "二", "三", "四", "五", "六"]

    const recordsByDate: Record<string, AllRecord[]> = {}
    for (const r of filtered) {
      const d = (r.createdAt || "").slice(0, 10)
      if (!recordsByDate[d]) recordsByDate[d] = []
      recordsByDate[d].push(r)
    }

    const cells: { day: number; date: string; records: AllRecord[] }[] = []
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
            const hasRecords = cell.records.length > 0
            const catColors = cell.records.slice(0, 3).map(r => catMeta(r.category).color)
            return (
              <div key={i} className={`min-h-[70px] rounded-lg p-1 border ${cell.day === 0 ? "border-transparent" : isToday ? "border-[var(--sage)]" : "border-[var(--border-light)]"}`}
                style={isToday ? { background: "var(--sage-light)" } : undefined}>
                {cell.day > 0 && (<>
                  <div className="text-[9px] font-medium mb-0.5" style={{ color: isToday ? "var(--sage-dark)" : "var(--text-light)" }}>{cell.day}</div>
                  {hasRecords && (
                    <div className="flex gap-0.5 flex-wrap">
                      {catColors.map((c, j) => (
                        <div key={j} className="w-1.5 h-1.5 rounded-full" style={{ background: c }} />
                      ))}
                    </div>
                  )}
                  {cell.records.length > 0 && <div className="text-[8px] mt-0.5" style={{ color: "var(--text-muted)" }}>{cell.records.length}条</div>}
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
        const title = r.title || r.content?.slice(0, 30) || "无标题"
        const date = (r.createdAt || "").slice(0, 10)
        const content = (r.content || "无内容").slice(0, 100)
        const meta = catMeta(r.category)
        return (
          <div key={i} className="card-sm overflow-hidden group hover:shadow-md transition-all cursor-pointer"
            onClick={() => openView(r)}>
            <div className="h-2" style={{ background: meta.grad }} />
            <div className="p-4">
              <div className="flex items-center justify-between">
                <span className={meta.tag} style={{ fontSize: "9px" }}>{meta.label}</span>
                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={(e) => { e.stopPropagation(); openEdit(r) }} className="p-1 rounded hover:bg-[var(--bg-soft)]" title="编辑">
                    <Edit3 className="h-3 w-3" style={{ color: "var(--olive)" }} />
                  </button>
                </div>
              </div>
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
          <h1 className="text-xl font-bold" style={{ color: "var(--text)" }}>多维视图</h1>
          <p className="text-xs mt-1" style={{ color: "var(--text-light)" }}>
            {stats.total} 条记录 / {stats.types} 种类型 / 覆盖 {stats.days} 天
          </p>
        </div>
        <div className="flex items-center gap-2 w-48 rounded-lg border px-3 py-2"
            style={{ borderColor: "var(--border)", background: "var(--bg-card)" }}>
          <Search className="h-4 w-4 shrink-0" style={{ color: "var(--text-light)" }} />
          <input value={search} onChange={e => setSearch(e.target.value)}
            className="flex-1 min-w-0 bg-transparent text-xs outline-none"
            style={{ color: "var(--text)" }}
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

      {/* 查看 Modal */}
      {viewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
          onClick={() => setViewing(null)}>
          <div className="w-full max-w-3xl max-h-[85vh] rounded-2xl shadow-2xl overflow-hidden flex flex-col"
            style={{ background: "var(--bg-card)" }} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5 border-b" style={{ borderColor: "var(--border-light)" }}>
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <span className={catMeta(viewing.category).tag} style={{ fontSize: "10px" }}>{catMeta(viewing.category).label}</span>
                <h2 className="text-sm font-semibold truncate" style={{ color: "var(--text)" }}>{viewing.title || "无标题"}</h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {viewing.sourceUrl && (
                  <a href={viewing.sourceUrl} target="_blank" rel="noopener noreferrer"
                    className="p-1.5 rounded hover:bg-[var(--bg-soft)]" title="打开源链接">
                    <ExternalLink className="h-3.5 w-3.5" style={{ color: "var(--text-muted)" }} />
                  </a>
                )}
                <button onClick={() => setViewing(null)} className="p-1.5 rounded hover:bg-[var(--bg-soft)]">
                  <X className="h-4 w-4" style={{ color: "var(--text-muted)" }} />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="text-[10px]" style={{ color: "var(--text-light)" }}>
                {viewing.createdAt && new Date(viewing.createdAt).toLocaleString("zh-CN")}
              </div>
              <div className="text-sm leading-relaxed whitespace-pre-wrap" style={{ color: "var(--text)" }}>
                {viewing.fullContent || viewing.content || "(无内容)"}
              </div>
              {viewing.rawData && Object.keys(viewing.rawData).length > 0 && (
                <details className="text-xs">
                  <summary className="cursor-pointer" style={{ color: "var(--text-muted)" }}>查看原始数据</summary>
                  <pre className="mt-2 p-3 rounded-lg text-[10px] overflow-auto" style={{ background: "var(--bg-soft)", color: "var(--text-muted)" }}>
                    {JSON.stringify(viewing.rawData, null, 2)}
                  </pre>
                </details>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 编辑 Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
          onClick={() => setEditing(null)}>
          <div className="w-full max-w-2xl max-h-[85vh] rounded-2xl shadow-2xl overflow-hidden flex flex-col"
            style={{ background: "var(--bg-card)" }} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5 border-b" style={{ borderColor: "var(--border-light)" }}>
              <div className="flex items-center gap-2">
                <Edit3 className="h-4 w-4" style={{ color: "var(--olive)" }} />
                <h2 className="text-sm font-semibold" style={{ color: "var(--text)" }}>编辑记录</h2>
                <span className={catMeta(editing.category).tag} style={{ fontSize: "10px" }}>{catMeta(editing.category).label}</span>
              </div>
              <button onClick={() => setEditing(null)} className="p-1.5 rounded hover:bg-[var(--bg-soft)]">
                <X className="h-4 w-4" style={{ color: "var(--text-muted)" }} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-3">
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--text-muted)" }}>标题</label>
                <input
                  value={editForm.title}
                  onChange={e => setEditForm(f => ({ ...f, title: e.target.value }))}
                  className="w-full rounded-lg border px-3 py-2 text-sm outline-none"
                  style={{ borderColor: "var(--border)", background: "var(--bg-soft)", color: "var(--text)" }}
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--text-muted)" }}>内容</label>
                <textarea
                  value={editForm.content}
                  onChange={e => setEditForm(f => ({ ...f, content: e.target.value }))}
                  className="w-full rounded-lg border px-3 py-2 text-sm outline-none min-h-[280px] leading-relaxed"
                  style={{ borderColor: "var(--border)", background: "var(--bg-soft)", color: "var(--text)" }}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 p-4 border-t" style={{ borderColor: "var(--border-light)" }}>
              <Button onClick={() => setEditing(null)} variant="ghost" size="sm">取消</Button>
              <Button onClick={saveEdit} disabled={saving} size="sm" className="gap-1">
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                保存
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
