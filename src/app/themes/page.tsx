"use client"

import { useEffect, useState } from "react"
import { FolderOpen, Plus, Image, Palette, Bookmark, Tag, Grid3x3, X, ExternalLink } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"

interface Theme { id: string; name: string; description: string; coverUrl: string; color: string; itemCount: number; createdAt: string }
interface ThemeItem { id: string; themeId: string; type: "quote" | "note" | "reflection" | "reading"; title: string; content: string; sourceUrl: string; createdAt: string }

const TYPE_LABELS: Record<string, { label: string; icon: string }> = {
  quote: { label: "引用", icon: "💬" }, note: { label: "笔记", icon: "📝" }, reflection: { label: "思考", icon: "💡" }, reading: { label: "阅读", icon: "📋" },
}

const PRESET_COLORS = [
  "var(--sage)", "var(--rose)", "var(--amber)", "var(--lavender)", "var(--slate)", "var(--terracotta)", "var(--sand)", "var(--sage-dark)",
]

export default function ThemesPage() {
  const [themes, setThemes] = useState<Theme[]>([])
  const [items, setItems] = useState<ThemeItem[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [selectedTheme, setSelectedTheme] = useState<Theme | null>(null)
  const [formName, setFormName] = useState("")
  const [formDesc, setFormDesc] = useState("")
  const [formCover, setFormCover] = useState("")
  const [formColor, setFormColor] = useState("var(--sage)")
  // Add item form
  const [showAddItem, setShowAddItem] = useState(false)
  const [itemType, setItemType] = useState<"quote" | "note" | "reflection" | "reading">("note")
  const [itemTitle, setItemTitle] = useState("")
  const [itemContent, setItemContent] = useState("")
  const [itemSource, setItemSource] = useState("")
  const [addingItem, setAddingItem] = useState(false)

  const fetchThemes = async () => {
    try { const res = await fetch("/api/themes"); const json = await res.json(); if (json.success) setThemes(json.data) } catch {} finally { setLoading(false) }
  }
  const fetchItems = async () => {
    try { const res = await fetch("/api/themes-items"); const json = await res.json(); if (json.success) setItems(json.data) } catch {}
  }

  useEffect(() => { fetchThemes(); fetchItems() }, [])

  const createTheme = async () => {
    if (!formName.trim()) return
    try {
      const res = await fetch("/api/themes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: formName, description: formDesc, coverUrl: formCover, color: formColor }) })
      const json = await res.json()
      if (json.success) { setThemes((prev) => [json.data, ...prev]); setShowForm(false); setFormName(""); setFormDesc(""); setFormCover(""); setFormColor("var(--sage)") }
    } catch {}
  }

  const addItem = async () => {
    if (!selectedTheme || !itemContent.trim() || addingItem) return
    setAddingItem(true)
    try {
      const res = await fetch("/api/themes-items", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ themeId: selectedTheme.id, type: itemType, title: itemTitle, content: itemContent, sourceUrl: itemSource }) })
      const json = await res.json()
      if (json.success) {
        setItems((prev) => [json.data, ...prev])
        setItemTitle(""); setItemContent(""); setItemSource(""); setShowAddItem(false)
        // Update theme itemCount
        await fetch("/api/themes", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: selectedTheme.id, itemCount: themeItems.length + 1 }) })
        setThemes((prev) => prev.map((t) => (t.id === selectedTheme.id ? { ...t, itemCount: t.itemCount + 1 } : t)))
      }
    } catch {} finally { setAddingItem(false) }
  }

  const themeItems = selectedTheme ? items.filter((i) => i.themeId === selectedTheme.id) : []

  return (
    <div className="p-6 max-w-6xl mx-auto" style={{ background: "var(--bg-page)" }}>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-3" style={{ color: "var(--text)" }}>
            <Grid3x3 className="w-7 h-7" style={{ color: "var(--sage)" }} /> 主题画廓
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-muted)" }}>创建主题，收集灵感</p>
        </div>
        <Button onClick={() => setShowForm((p) => !p)} variant="default" className="gap-2">
          <Plus className="w-4 h-4" /> 新建主题
        </Button>
      </div>

      {showForm && (
        <Card className="mb-8" style={{ borderColor: "var(--sage-light)" }}>
          <CardHeader className="pb-3"><CardTitle className="text-lg flex items-center gap-2"><Palette className="w-5 h-5" style={{ color: "var(--sage)" }} /> 创建新主题</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: "var(--text-muted)" }}>主题名称 *</label>
                <input className="w-full rounded-xl border px-3 py-2 text-sm outline-none" style={{ borderColor: "var(--border)", background: "var(--bg-card)", color: "var(--text)" }}
                  placeholder="例如：存在主义、奇幻之旅..." value={formName} onChange={(e) => setFormName(e.target.value)} />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1" style={{ color: "var(--text-muted)" }}>封面图 URL</label>
                <input className="w-full rounded-xl border px-3 py-2 text-sm outline-none" style={{ borderColor: "var(--border)", background: "var(--bg-card)", color: "var(--text)" }}
                  placeholder="可选，留空自动渐变" value={formCover} onChange={(e) => setFormCover(e.target.value)} />
              </div>
              <div className="md:col-span-2">
                <label className="block text-sm font-medium mb-1" style={{ color: "var(--text-muted)" }}>描述</label>
                <input className="w-full rounded-xl border px-3 py-2 text-sm outline-none" style={{ borderColor: "var(--border)", background: "var(--bg-card)", color: "var(--text)" }}
                  placeholder="简短描述这个主题" value={formDesc} onChange={(e) => setFormDesc(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2" style={{ color: "var(--text-muted)" }}>主题色</label>
              <div className="flex items-center gap-3 flex-wrap">
                {PRESET_COLORS.map((c) => (
                  <button key={c} onClick={() => setFormColor(c)}
                    className={`w-8 h-8 rounded-full transition-all ${formColor === c ? "ring-2 ring-offset-2 scale-110" : "hover:scale-110"}`}
                    style={{ background: c, "--tw-ring-color": c } as React.CSSProperties} />
                ))}
                <div className="flex items-center gap-2 ml-2">
                  <span className="text-xs" style={{ color: "var(--text-light)" }}>自定义</span>
                  <input type="color" value={formColor} onChange={(e) => setFormColor(e.target.value)} className="w-8 h-8 rounded cursor-pointer border-0" />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setShowForm(false)}>取消</Button>
              <Button onClick={createTheme} disabled={!formName.trim()} variant="default"><Plus className="w-4 h-4 mr-1" /> 创建</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {loading ? (
        <div className="text-center py-20" style={{ color: "var(--text-light)" }}><div className="text-4xl mb-3 animate-pulse">🎨</div>加载主题中...</div>
      ) : themes.length === 0 ? (
        <div className="text-center py-20">
          <div className="text-5xl mb-4">📨</div>
          <p style={{ color: "var(--text-muted)" }} className="mb-4">还没有任何主题</p>
          <Button onClick={() => setShowForm(true)} variant="outline" style={{ borderColor: "var(--sage-light)", color: "var(--sage-dark)" }}><Plus className="w-4 h-4 mr-1" /> 创建第一个主题</Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {themes.map((theme) => (
            <Card key={theme.id} className="group overflow-hidden border-0 shadow-md hover:shadow-lg transition-all duration-300 cursor-pointer hover:-translate-y-1"
              onClick={() => setSelectedTheme(theme)}>
              <div className="h-32 relative flex items-end p-4" style={{ background: theme.coverUrl ? `url(${theme.coverUrl}) center/cover` : `${theme.color}22` }}>
                {!theme.coverUrl && <Image className="w-8 h-8 absolute top-3 right-3" style={{ color: `${theme.color}40` }} />}
                <Badge className="backdrop-blur-sm" style={{ background: "var(--bg-card)", borderColor: theme.color }} variant="outline">
                  <FolderOpen className="w-3 h-3 mr-1" /> {theme.itemCount} 项
                </Badge>
              </div>
              <CardContent className="p-4">
                <div className="flex items-start justify-between">
                  <div><h3 className="font-semibold text-base" style={{ color: "var(--text)" }}>{theme.name}</h3>
                    {theme.description && <p className="text-xs mt-1 line-clamp-2" style={{ color: "var(--text-muted)" }}>{theme.description}</p>}</div>
                  <div className="w-4 h-4 rounded-full mt-1 shrink-0" style={{ background: theme.color }} />
                </div>
                <div className="flex items-center gap-3 mt-3 text-xs" style={{ color: "var(--text-light)" }}>
                  <span>📮 {new Date(theme.createdAt).toLocaleDateString("zh-CN")}</span>
                  <span className="flex items-center gap-1"><Tag className="w-3 h-3" /> {theme.itemCount} 条内容</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {selectedTheme && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm p-4" onClick={() => setSelectedTheme(null)}>
          <div className="w-full max-w-2xl max-h-[80vh] rounded-3xl shadow-2xl overflow-hidden flex flex-col" style={{ background: "var(--bg-card)" }}
            onClick={(e) => e.stopPropagation()}>
            <div className="relative p-6" style={{ background: selectedTheme.coverUrl ? `url(${selectedTheme.coverUrl}) center/cover` : `${selectedTheme.color}44` }}>
              <button onClick={() => setSelectedTheme(null)} className="absolute top-4 right-4 w-8 h-8 rounded-full bg-black/20 hover:bg-black/40 text-white flex items-center justify-center transition-colors"><X className="w-4 h-4" /></button>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shadow-lg" style={{ background: `${selectedTheme.color}44` }}>📎</div>
                <div className="text-white"><h2 className="text-2xl font-bold drop-shadow-sm">{selectedTheme.name}</h2>
                  {selectedTheme.description && <p className="text-sm text-white/80 mt-0.5">{selectedTheme.description}</p>}</div>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-3">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-medium flex items-center gap-1" style={{ color: "var(--text-muted)" }}><Bookmark className="w-4 h-4" /> 收藏内容（{themeItems.length}）</h3>
                <Button variant="outline" size="sm" onClick={() => setShowAddItem(p => !p)} className="gap-1 text-xs" style={{ borderColor: "var(--sage-light)", color: "var(--sage-dark)" }}>
                  <Plus className="w-3 h-3" /> {showAddItem ? "取消" : "添加内容"}
                </Button>
              </div>

              {showAddItem && (
                <Card className="card-sm" style={{ borderColor: "var(--sage-light)" }}>
                  <CardContent className="p-4 space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-medium mb-1 block" style={{ color: "var(--text-muted)" }}>类型</label>
                        <select value={itemType} onChange={(e) => setItemType(e.target.value as any)}
                          style={{ width: "100%", padding: "0.5rem 0.75rem", borderRadius: "var(--radius-sm)", border: "1px solid var(--border-light)", background: "var(--bg-soft)", color: "var(--text)", fontSize: "0.875rem", outline: "none" }}>
                          {Object.entries(TYPE_LABELS).map(([k, v]) => (
                            <option key={k} value={k}>{v.icon} {v.label}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-xs font-medium mb-1 block" style={{ color: "var(--text-muted)" }}>标题（可选）</label>
                        <input placeholder="简短标题" value={itemTitle} onChange={(e) => setItemTitle(e.target.value)}
                          style={{ width: "100%", border: "1px solid var(--border-light)", borderRadius: "var(--radius-sm)", padding: "0.5rem 0.75rem", fontSize: "0.875rem", background: "var(--bg-soft)", color: "var(--text)", outline: "none" }} />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-medium mb-1 block" style={{ color: "var(--text-muted)" }}>内容 *</label>
                      <textarea placeholder="粘贴阅读笔记、思考、金句等..." value={itemContent} onChange={(e) => setItemContent(e.target.value)} rows={4}
                        style={{ width: "100%", border: "1px solid var(--border-light)", borderRadius: "var(--radius-sm)", padding: "0.5rem 0.75rem", fontSize: "0.875rem", background: "var(--bg-soft)", color: "var(--text)", outline: "none", resize: "vertical" }} />
                    </div>
                    <div>
                      <label className="text-xs font-medium mb-1 block" style={{ color: "var(--text-muted)" }}>来源链接（可选）</label>
                      <input placeholder="https://..." value={itemSource} onChange={(e) => setItemSource(e.target.value)}
                        style={{ width: "100%", border: "1px solid var(--border-light)", borderRadius: "var(--radius-sm)", padding: "0.5rem 0.75rem", fontSize: "0.875rem", background: "var(--bg-soft)", color: "var(--text)", outline: "none" }} />
                    </div>
                    <div className="flex justify-end pt-1">
                      <Button onClick={addItem} disabled={!itemContent.trim() || addingItem} variant="default" size="sm" className="gap-1">
                        {addingItem ? "添加中..." : <><Plus className="w-3 h-3" /> 添加到主题</>}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              )}

              {themeItems.length === 0 && !showAddItem ? (
                <div className="text-center py-10" style={{ color: "var(--text-light)" }}>
                  <div className="text-3xl mb-2">📯</div>
                  <p className="text-sm">这个主题还没有内容</p>
                  <p className="text-xs mt-1 mb-3">点击上方「添加内容」按钮，粘贴阅读笔记或思考</p>
                  <Button variant="outline" size="sm" onClick={() => setShowAddItem(true)} className="gap-1" style={{ borderColor: "var(--sage-light)", color: "var(--sage-dark)" }}>
                    <Plus className="w-3 h-3" /> 添加第一条内容
                  </Button>
                </div>
              ) : (
                themeItems.map((item) => (
                  <Card key={item.id} className="card-sm">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <Badge variant="secondary" className="text-[10px]">{TYPE_LABELS[item.type]?.icon} {TYPE_LABELS[item.type]?.label || item.type}</Badge>
                            {item.title && <span className="text-sm font-medium truncate" style={{ color: "var(--text)" }}>{item.title}</span>}
                          </div>
                          <p className="text-sm line-clamp-3" style={{ color: "var(--text-muted)" }}>{item.content}</p>
                          <div className="flex items-center gap-3 mt-2 text-[10px]" style={{ color: "var(--text-light)" }}>
                            <span>📮 {new Date(item.createdAt).toLocaleDateString("zh-CN")}</span>
                            {item.sourceUrl && <a href={item.sourceUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1" style={{ color: "var(--sage)" }}><ExternalLink className="w-3 h-3" />来源</a>}
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
