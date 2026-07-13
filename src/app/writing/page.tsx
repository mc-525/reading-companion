"use client"

import { useState, useEffect } from "react"
import { getWritingDraft, saveWritingDraft } from "@/lib/store"
import { readPendingPdfExcerpt, formatExcerptAsQuote, type PendingPdfExcerpt } from "@/lib/pdf-excerpt"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import {
  PenLine, Edit3, Save, BookOpen, Sparkles, Lightbulb, Check, Library,
  Loader2, Download, ArrowRight, Wand2, ListChecks, Scissors,
} from "lucide-react"

type AIAction = "continue" | "expand" | "summarize" | "polish" | "outline"

const AI_TOOLS: { action: AIAction; label: string; icon: typeof Sparkles; desc: string }[] = [
  { action: "continue", label: "续写", icon: ArrowRight, desc: "从最后一句话接下去" },
  { action: "expand", label: "扩写", icon: Wand2, desc: "丰富细节，扩展至2-3倍" },
  { action: "polish", label: "润色", icon: Sparkles, desc: "优化句式，提升流畅度" },
  { action: "summarize", label: "摘要", icon: Scissors, desc: "提炼3-5个要点" },
  { action: "outline", label: "大纲", icon: ListChecks, desc: "生成文章大纲" },
]

export default function WritingPage() {
  const [content, setContent] = useState("")
  const [saved, setSaved] = useState(false)
  const [stats, setStats] = useState({ readingCount: 0 })
  const [recent, setRecent] = useState<any[]>([])
  const [aiLoading, setAiLoading] = useState<AIAction | null>(null)
  const [aiResult, setAiResult] = useState<string | null>(null)
  const [aiError, setAiError] = useState("")
  const [pdfExcerpt, setPdfExcerpt] = useState<PendingPdfExcerpt | null>(null)

  useEffect(() => {
    fetch("/api/stats").then(r => r.json()).then(d => {
      if (d.success) setStats({ readingCount: d.data.total || 0 })
    })
    fetch("/api/reading/list").then(r => r.json()).then(d => {
      if (d.success && d.data) setRecent(d.data.slice(0, 20))
    }).catch(() => {})
  }, [])

  useEffect(() => {
    const saved = getWritingDraft()
    if (saved) setContent(saved)

    // 读取来自书架 PDF 阅读器的摘录
    const excerpt = readPendingPdfExcerpt()
    if (excerpt) {
      setPdfExcerpt(excerpt)
      const quote = formatExcerptAsQuote(excerpt)
      setContent(prev => (prev ? `${prev}\n\n${quote}` : quote))
    }
  }, [])

  const handleSave = () => {
    if (!content.trim()) return
    saveWritingDraft(content)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const handleExport = (format: "md" | "txt") => {
    if (!content.trim()) return
    const ext = format === "md" ? "md" : "txt"
    const mime = format === "md" ? "text/markdown" : "text/plain"
    const blob = new Blob([content], { type: mime })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `林间随笔-${new Date().toISOString().slice(0, 10)}.${ext}`
    a.click()
    URL.revokeObjectURL(url)
  }

  const handleAI = async (action: AIAction) => {
    if (!content.trim() || aiLoading) return
    setAiLoading(action)
    setAiError("")
    setAiResult(null)
    try {
      const res = await fetch("/api/writing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: content.trim(), action }),
      })
      const data = await res.json()
      if (data.success) {
        setAiResult(data.data)
      } else {
        setAiError(data.error || "AI 暂不可用")
      }
    } catch {
      setAiError("网络错误，请稍后重试")
    } finally {
      setAiLoading(null)
    }
  }

  const handleApplyResult = () => {
    if (!aiResult) return
    setContent(prev => prev + "\n\n" + aiResult)
    setAiResult(null)
  }

  const prompts = [
    "最近读到的哪句话让你最有感触？",
    "如果用一句话总结你最近的想法，会是什么？",
    "今天有什么想写下来的观察？",
    "给未来的自己写一段话",
  ]

  return (
    <div className="min-h-screen p-8" style={{ background: "var(--bg-page)" }}>
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl shadow-md" style={{ background: "var(--sand)" }}>
              <PenLine className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold" style={{ color: "var(--text)" }}>写作中心</h1>
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>记录灵感，AI 辅助写作，积累和输出</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-5 gap-6">
          {/* Main writer */}
          <div className="col-span-3 space-y-6">
            {/* AI Tools bar */}
            <div className="flex flex-wrap gap-2">
              {AI_TOOLS.map(tool => {
                const loading = aiLoading === tool.action
                return (
                  <button
                    key={tool.action}
                    onClick={() => handleAI(tool.action)}
                    disabled={!!aiLoading || !content.trim()}
                    className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium border transition-all hover:scale-105 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                    style={{
                      borderColor: "var(--sand-light)",
                      background: "var(--bg-card)",
                      color: "var(--text)",
                    }}
                    title={tool.desc}
                  >
                    {loading ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <tool.icon className="h-3 w-3" style={{ color: "var(--amber)" }} />
                    )}
                    {tool.label}
                  </button>
                )
              })}
            </div>

            {/* Editor */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm">
                  <Edit3 className="h-4 w-4" style={{ color: "var(--amber)" }} /> 自由写作
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {pdfExcerpt && (
                  <div
                    className="flex items-start justify-between gap-2 rounded-xl px-3 py-2 text-xs border"
                    style={{ background: "var(--sienna-light)", borderColor: "var(--sienna)", color: "var(--sienna-dark)" }}
                  >
                    <span className="flex items-center gap-1.5">
                      <BookOpen className="h-3.5 w-3.5 shrink-0" />
                      来自书架摘录：《{pdfExcerpt.bookTitle}》第 {pdfExcerpt.page} 页
                    </span>
                    <button onClick={() => setPdfExcerpt(null)} className="shrink-0 hover:underline">清除</button>
                  </div>
                )}
                <Textarea
                  placeholder="写下你的想法、灵感或草稿...\n\n💡 选中文字后使用上方的 AI 工具栏辅助写作"
                  className="min-h-[350px] text-sm leading-relaxed"
                  value={content}
                  onChange={(e) => { setContent(e.target.value); setSaved(false) }}
                />
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs" style={{ color: "var(--text-light)" }}>
                    {content.length} 字
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleExport("md")}
                      disabled={!content.trim()}
                      className="gap-1 text-xs"
                      style={{ color: "var(--text-muted)" }}
                    >
                      <Download className="h-3.5 w-3.5" /> .md
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleExport("txt")}
                      disabled={!content.trim()}
                      className="gap-1 text-xs"
                      style={{ color: "var(--text-muted)" }}
                    >
                      <Download className="h-3.5 w-3.5" /> .txt
                    </Button>
                    <Button
                      onClick={handleSave}
                      disabled={!content.trim()}
                      className="gap-2"
                      variant="default"
                    >
                      {saved ? (
                        <><Check className="h-4 w-4" /> 已保存</>
                      ) : (
                        <><Save className="h-4 w-4" /> 保存草稿</>
                      )}
                    </Button>
                  </div>
                </div>

                {aiError && (
                  <div
                    className="rounded-xl px-4 py-2.5 text-xs"
                    style={{ background: "var(--terracotta-light)", color: "var(--terracotta)" }}
                  >
                    {aiError}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* AI Result */}
            {aiResult && (
              <Card style={{ borderColor: "var(--amber-light)", background: "var(--amber-light)" }}>
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2" style={{ color: "var(--text)" }}>
                      <Sparkles className="h-4 w-4" style={{ color: "var(--amber)" }} /> AI 生成结果
                    </span>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setAiResult(null)}
                        className="text-xs"
                      >
                        丢弃
                      </Button>
                      <Button
                        variant="default"
                        size="sm"
                        onClick={handleApplyResult}
                        className="gap-1 text-xs"
                      >
                        <Check className="h-3 w-3" /> 插入文档
                      </Button>
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div
                    className="whitespace-pre-wrap text-sm leading-relaxed rounded-xl p-4"
                    style={{ background: "var(--bg-card)", color: "var(--text)" }}
                  >
                    {aiResult}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

          {/* Sidebar */}
          <div className="col-span-2 space-y-4">
            {/* Inspiration */}
            <Card style={{ borderColor: "var(--sand-light)", background: "var(--sand-light)" }}>
              <CardContent className="flex items-start gap-3 py-4">
                <Lightbulb className="mt-0.5 h-5 w-5 shrink-0" style={{ color: "var(--amber)" }} />
                <div>
                  <p className="text-sm font-medium" style={{ color: "var(--text)" }}>写作灵感</p>
                  <p className="mt-0.5 text-xs" style={{ color: "var(--text-muted)" }}>
                    {stats.readingCount > 0
                      ? prompts[Math.floor(Math.random() * prompts.length)]
                      : "去阅读中心分析内容，积累素材再来写作"}
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Stats */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm" style={{ color: "var(--text)" }}>写作素材</CardTitle>
              </CardHeader>
              <CardContent>
                <div
                  className="flex items-center justify-between rounded-lg p-4 mb-3"
                  style={{ background: "var(--sand-light)" }}
                >
                  <BookOpen className="h-5 w-5" style={{ color: "var(--sand)" }} />
                  <span className="text-2xl font-bold" style={{ color: "var(--amber)" }}>{stats.readingCount}</span>
                  <span className="text-xs" style={{ color: "var(--text-muted)" }}>篇阅读分析</span>
                </div>
                <p className="text-xs" style={{ color: "var(--text-light)" }}>
                  阅读分析和思考记录会自动汇集到这里，可作为写作素材引用
                </p>
              </CardContent>
            </Card>

            {/* Material library */}
            <Card style={{ borderColor: "var(--border-light)" }}>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm" style={{ color: "var(--text)" }}>
                  <Library className="h-4 w-4" style={{ color: "var(--terracotta)" }} /> 素材库（{recent.length}）
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {recent.length === 0 ? (
                  <div className="py-6 text-center text-xs" style={{ color: "var(--text-light)" }}>
                    去阅读中心分析内容，素材会出现在这里
                  </div>
                ) : (
                  <div className="max-h-[350px] overflow-y-auto divide-y" style={{ borderColor: "var(--border-light)" }}>
                    {recent.map((item, i) => (
                      <button
                        key={i}
                        onClick={() => {
                          const quote = item.key_quotes?.[0]
                            || item.content_summary?.slice(0, 100)
                            || item._meta?.source_text?.slice(0, 100)
                            || ""
                          setContent(prev =>
                            prev + (prev ? "\n\n" : "") + "> " + quote
                          )
                        }}
                        className="w-full text-left p-3 hover:bg-[var(--bg-soft)] transition-colors"
                      >
                        <p className="text-xs line-clamp-2" style={{ color: "var(--text)" }}>
                          {item.key_quotes?.[0]
                            || item.content_summary?.slice(0, 80)
                            || item._meta?.source_text?.slice(0, 80)
                            || "未命名"}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[10px]" style={{ color: "var(--text-light)" }}>
                            {item._meta?.created_at?.slice(0, 10)}
                          </span>
                          {item.core_topics?.slice(0, 2).map((t: string, j: number) => (
                            <span
                              key={j}
                              className="text-[9px] px-1.5 py-0.5 rounded-full"
                              style={{ background: "var(--terracotta-light)", color: "var(--terracotta-dark)" }}
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Tip */}
            <Card style={{ borderColor: "var(--sand-light)", background: "var(--sand-light)" }}>
              <CardContent className="py-4">
                <Sparkles className="h-4 w-4" style={{ color: "var(--amber)" }} />
                <p className="mt-1 text-xs" style={{ color: "var(--text)" }}>
                  写作小贴士：先写完再修改。不要边写边改，会打断思路。
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}
