"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Video, Play, Link2, Sparkles, Film, Loader2, BookOpen, Heart, Lightbulb, Library, Star, Zap, X, Trash2 } from "lucide-react"

interface VideoAnalysis {
  platform?: string; content_summary?: string; core_topics?: string[]
  key_viewpoints?: string[]; key_quotes?: string[]; mind_map?: string
  deep_questions?: string[]; further_reading?: string[]; emotions_evoked?: string[]
  _meta?: { id: string; url: string; platform: string; title?: string; has_transcript?: boolean; created_at: string; user_note: string }
}

const LOADING_PHASES = ["识别视频平台...", "分析内容主题...", "提炼核心观点...", "生成思维导图...", "整理延伸阅读..."]

const PLATFORM_COLORS: Record<string, string> = {
  "抖音": "bg-[var(--sage-light)] text-[var(--sage-dark)]",
  "B站": "bg-[var(--lavender-light)] text-[var(--lavender)]",
  "YouTube": "bg-[var(--rose-light)] text-[var(--rose)]",
  "小红书": "bg-[var(--terracotta-light)] text-[var(--terracotta)]",
  "其他": "bg-[var(--slate-light)] text-[var(--slate)]",
}

export default function VideosPage() {
  const [url, setUrl] = useState("")
  const [note, setNote] = useState("")
  const [analyzing, setAnalyzing] = useState(false)
  const [result, setResult] = useState<VideoAnalysis | null>(null)
  const [error, setError] = useState("")
  const [loadingPhase, setLoadingPhase] = useState(0)
  const [history, setHistory] = useState<VideoAnalysis[]>([])
  const [showHistory, setShowHistory] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)

  const handleDelete = async (id: string) => {
    setDeleting(id)
    try {
      const res = await fetch(`/api/quick-capture?id=${id}&category=video`, { method: "DELETE" })
      const json = await res.json()
      if (json.success) setHistory(prev => prev.filter(item => item._meta?.id !== id))
    } catch {} finally { setDeleting(null) }
  }

  useEffect(() => {
    fetch("/api/video").then(r => r.json()).then(d => { if (d.success) setHistory(d.data) }).catch(() => {})
  }, [])

  useEffect(() => {
    if (!analyzing) return
    const t = setInterval(() => setLoadingPhase(p => (p + 1) % LOADING_PHASES.length), 2500)
    return () => clearInterval(t)
  }, [analyzing])

  const handleAnalyze = async () => {
    if (!url.trim() || analyzing) return
    setAnalyzing(true); setError(""); setResult(null)
    try {
      const res = await fetch("/api/video", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: url.trim(), note: note.trim() }) })
      const d = await res.json()
      if (d.success) { setResult(d.data); setHistory(prev => [d.data, ...prev]); setShowHistory(true) }
      else { setError(d.error || "分析失败") }
    } catch { setError("网络错误") }
    finally { setAnalyzing(false) }
  }

  const platform = result?.platform || ""
  const pColor = PLATFORM_COLORS[platform] || PLATFORM_COLORS["其他"]

  return (
    <div className="min-h-screen p-8" style={{ background: "var(--bg-page)" }}>
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl shadow-md" style={{ background: "var(--sage-dark)" }}>
              <Video className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold" style={{ color: "var(--text)" }}>视频中心</h1>
              <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>粘贴链接，AI 自动分析视频内容</p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => setShowHistory(p => !p)} className="gap-2" style={{ borderColor: "var(--slate)", color: "var(--slate)" }}>
            <Library className="h-4 w-4" /> {showHistory ? "收起" : `历史记录 (${history.length})`}
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-5 gap-6">
        <div className="col-span-3 space-y-4">
          <Card style={{ borderColor: "var(--slate-light)" }}>
            <div className="h-1" style={{ background: "var(--sage-dark)" }} />
            <CardHeader className="pb-3"><CardTitle className="flex items-center gap-2 text-base"><Link2 className="h-4 w-4" style={{ color: "var(--slate)" }} /> 粘贴视频链接</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <input value={url} onChange={e => setUrl(e.target.value)} placeholder="支持抖音 / B站 / YouTube / 小红书等..."
                className="w-full rounded-xl border px-4 py-2.5 text-sm outline-none transition-all" style={{ borderColor: "var(--slate-light)", background: "var(--bg-soft)", color: "var(--text)" }} />
              <textarea value={note} onChange={e => setNote(e.target.value)} placeholder="看完有什么想法？（可选）"
                className="w-full rounded-xl border px-4 py-2.5 text-sm min-h-[60px] outline-none transition-all resize-none" style={{ borderColor: "var(--slate-light)", background: "var(--bg-soft)", color: "var(--text)" }} />
              <div className="flex items-center gap-3">
                <Button onClick={handleAnalyze} disabled={analyzing || !url.trim()} className="gap-2" variant="default">
                  {analyzing ? <><Loader2 className="h-4 w-4 animate-spin" /> 分析中</> : <><Sparkles className="h-4 w-4" /> AI 分析</>}
                </Button>
                <span className="text-[10px]" style={{ color: "var(--text-light)" }}>支持多平台视频链接</span>
              </div>
              {error && <p className="text-xs" style={{ color: "var(--terracotta)" }}>{error}</p>}
            </CardContent>
          </Card>

          {analyzing && (
            <Card style={{ borderColor: "var(--slate-light)" }}>
              <CardContent className="flex flex-col items-center py-10">
                <div className="relative mb-4"><div className="w-14 h-14 rounded-full border-4 animate-spin" style={{ borderColor: "var(--slate-light)", borderTopColor: "var(--slate)" }} /><Play className="absolute inset-0 m-auto h-5 w-5 ml-0.5" style={{ color: "var(--slate)" }} /></div>
                <p className="text-sm font-medium" style={{ color: "var(--text)" }}>Video Analyst 正在分析</p>
                <p className="mt-1 text-xs animate-pulse" style={{ color: "var(--text-light)" }}>{LOADING_PHASES[loadingPhase]}</p>
              </CardContent>
            </Card>
          )}

          {result && !analyzing && (<>
            <div className="flex items-center gap-3 flex-wrap">
              <div className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 border ${pColor}`}>
                <Film className="h-4 w-4" /><span className="text-xs font-medium">{platform}</span>
                <span className="text-[10px] opacity-60 truncate max-w-[200px]">{result._meta?.url}</span>
              </div>
              {result._meta?.title && <span className="text-xs truncate max-w-[300px]" style={{ color: "var(--text-muted)" }}>{result._meta.title}</span>}
            </div>

            {result.content_summary && (
              <Card style={{ borderColor: "var(--slate-light)" }}>
                <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><BookOpen className="h-4 w-4" style={{ color: "var(--sage-dark)" }} />内容摘要</CardTitle></CardHeader>
                <CardContent><p className="text-sm leading-relaxed" style={{ color: "var(--text)" }}>{result.content_summary}</p></CardContent>
              </Card>
            )}

            <div className="grid grid-cols-2 gap-4">
              {result.core_topics && result.core_topics.length > 0 && (
                <Card style={{ borderColor: "var(--slate-light)" }}>
                  <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Star className="h-4 w-4" style={{ color: "var(--amber)" }} />核心主题</CardTitle></CardHeader>
                  <CardContent><div className="flex flex-wrap gap-1.5">{result.core_topics.map((t, i) => <Badge key={i} variant="default">{t}</Badge>)}</div></CardContent>
                </Card>
              )}
              {result.emotions_evoked && result.emotions_evoked.length > 0 && (
                <Card style={{ borderColor: "var(--rose-light)" }}>
                  <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Heart className="h-4 w-4" style={{ color: "var(--rose)" }} />情绪触发</CardTitle></CardHeader>
                  <CardContent><div className="flex flex-wrap gap-1.5">{result.emotions_evoked.map((e, i) => <Badge key={i} variant="secondary">{e}</Badge>)}</div></CardContent>
                </Card>
              )}
            </div>

            {result.key_viewpoints && result.key_viewpoints.length > 0 && (
              <Card style={{ borderColor: "var(--slate-light)" }}>
                <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Lightbulb className="h-4 w-4" style={{ color: "var(--amber)" }} />关键观点</CardTitle></CardHeader>
                <CardContent><ul className="space-y-2">{result.key_viewpoints.map((v, i) => (
                  <li key={i} className="flex gap-2 text-sm" style={{ color: "var(--text)" }}><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-medium" style={{ background: "var(--sage-light)", color: "var(--sage-dark)" }}>{i + 1}</span><span>{v}</span></li>
                ))}</ul></CardContent>
              </Card>
            )}

            {result.key_quotes && result.key_quotes.length > 0 && (
              <Card style={{ borderColor: "var(--amber-light)" }}>
                <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Star className="h-4 w-4" style={{ color: "var(--amber)" }} />金句</CardTitle></CardHeader>
                <CardContent>{result.key_quotes.map((q, i) => (
                  <blockquote key={i} className="border-l-4 py-2 pl-4 text-sm italic rounded-r-lg mb-2 last:mb-0" style={{ borderColor: "var(--sage)", background: "var(--bg-soft)", color: "var(--text-muted)" }}>{q}</blockquote>
                ))}</CardContent>
              </Card>
            )}

            {result.mind_map && (
              <Card style={{ borderColor: "var(--lavender-light)" }}>
                <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Zap className="h-4 w-4" style={{ color: "var(--lavender)" }} />思维导图</CardTitle></CardHeader>
                <CardContent><div className="rounded-xl p-4 border" style={{ background: "var(--lavender-light)", borderColor: "var(--lavender-light)" }}><pre className="font-mono text-sm whitespace-pre-wrap" style={{ color: "var(--text)" }}>{result.mind_map}</pre></div></CardContent>
              </Card>
            )}

            {result.deep_questions && result.deep_questions.length > 0 && (
              <Card style={{ borderColor: "var(--lavender-light)" }}>
                <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Lightbulb className="h-4 w-4" style={{ color: "var(--lavender)" }} />值得思考</CardTitle></CardHeader>
                <CardContent><ul className="space-y-2">{result.deep_questions.map((q, i) => (
                  <li key={i} className="flex gap-2 text-sm" style={{ color: "var(--text)" }}><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-medium" style={{ background: "var(--lavender-light)", color: "var(--lavender)" }}>{i + 1}</span><span>{q}</span></li>
                ))}</ul></CardContent>
              </Card>
            )}

            {result.further_reading && result.further_reading.length > 0 && (
              <Card style={{ borderColor: "var(--sage-light)" }}>
                <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Library className="h-4 w-4" style={{ color: "var(--sage-dark)" }} />延伸阅读</CardTitle></CardHeader>
                <CardContent><ul className="space-y-1">{result.further_reading.map((item, i) => (
                  <li key={i} className="text-sm flex items-start gap-2" style={{ color: "var(--text-muted)" }}><span style={{ color: "var(--sage-dark)" }}>📎</span> {item}</li>
                ))}</ul></CardContent>
              </Card>
            )}
          </>)}
        </div>

        <div className="col-span-2 space-y-4">
          <Card style={{ borderColor: "var(--slate-light)", background: "var(--slate-light)" }}>
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-xs" style={{ color: "var(--text)" }}><Sparkles className="h-3 w-3" /> 支持平台</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-xs" style={{ color: "var(--text-muted)" }}>
              {[{ name: "抖音", icon: "🪭" }, { name: "B站", icon: "📺" }, { name: "YouTube", icon: "▶️" }, { name: "小红书", icon: "📕" }, { name: "西瓜视频", icon: "🍉" }, { name: "快手", icon: "⚡" }].map((p) => (
                <div key={p.name} className="flex items-center gap-2"><span>{p.icon}</span> {p.name}</div>
              ))}
              <div className="mt-2 rounded-lg px-3 py-2 text-xs" style={{ background: "var(--bg-card)", color: "var(--text-muted)" }}>AI 会根据链接自动识别平台，无需手动选择</div>
            </CardContent>
          </Card>

          <Card style={{ borderColor: "var(--amber-light)", background: "var(--amber-light)" }}>
            <CardContent className="py-4"><p className="text-xs" style={{ color: "var(--text)" }}>💡 分析结果会存入思考数据库，自动关联到阅读主题</p></CardContent>
          </Card>

          {showHistory && history.length > 0 && (
            <Card className="max-h-[400px] overflow-y-auto" style={{ borderColor: "var(--slate-light)" }}>
              <CardHeader className="pb-2"><CardTitle className="text-xs" style={{ color: "var(--text-muted)" }}>分析记录</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {history.map((item, i) => (
                  <div key={i} className="w-full text-left rounded-lg border p-2.5 transition-all card-sm group relative" style={{ borderColor: "var(--border-light)" }}>
                    <button onClick={() => { setResult(item); setUrl(item._meta?.url || ""); setShowHistory(false) }} className="w-full text-left">
                      <div className="flex items-center gap-1.5"><Film className="h-3 w-3" style={{ color: "var(--slate)" }} /><span className="text-xs font-medium truncate" style={{ color: "var(--text)" }}>{item.platform || "视频"}</span>
                        <span className="text-[9px] ml-auto" style={{ color: "var(--text-light)" }}>{item._meta?.created_at ? new Date(item._meta.created_at).toLocaleDateString("zh-CN") : ""}</span></div>
                      {item.core_topics && <div className="mt-1 flex flex-wrap gap-1">{item.core_topics.slice(0, 3).map((t, j) => <span key={j} className="text-[9px] px-1.5 py-0.5 rounded" style={{ background: "var(--sage-light)", color: "var(--sage-dark)" }}>{t}</span>)}</div>}
                    </button>
                    {item._meta?.id && (
                      <button onClick={(e) => { e.stopPropagation(); handleDelete(item._meta!.id) }} disabled={deleting === item._meta.id}
                        className="absolute top-2 right-2 p-1 rounded-full opacity-0 group-hover:opacity-100 hover:bg-red-50 transition-all"
                        title="删除">
                        <Trash2 className="h-3.5 w-3.5" style={{ color: "var(--terracotta)" }} />
                      </button>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
