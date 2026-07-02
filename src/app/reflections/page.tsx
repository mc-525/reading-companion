"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Brain, Loader2, MessageCircle, BookOpen, Clock, Sparkles, Lightbulb, Trash2 } from "lucide-react"

interface Reflection {
  id: string; content: string; reviewType: string
  linkedNoteId: string | null; linkedTitle: string | null
  linkedAuthor: string | null; linkedQuote: string | null; createdAt: string
}

export default function ReflectionsPage() {
  const [content, setContent] = useState("")
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState("")
  const [error, setError] = useState("")
  const [reflections, setReflections] = useState<Reflection[]>([])
  const [linkedNote, setLinkedNote] = useState<{ noteId: string; title: string; quote: string } | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [viewing, setViewing] = useState<Reflection | null>(null)

  const handleDelete = async (id: string) => {
    setDeleting(id)
    try {
      const res = await fetch(`/api/quick-capture?id=${id}&category=reflection`, { method: "DELETE" })
      const json = await res.json()
      if (json.success) setReflections(prev => prev.filter(item => item.id !== id))
    } catch {} finally { setDeleting(null) }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const noteId = params.get("noteId"); const title = params.get("title"); const quote = params.get("quote")
    if (noteId) { setLinkedNote({ noteId, title: decodeURIComponent(title || ""), quote: decodeURIComponent(quote || "") }) }
    fetch("/api/reflections-save").then((r) => r.json()).then((d) => { if (d.success) setReflections(d.data) })
  }, [])

  const handleSubmit = async () => {
    if (!content.trim()) return
    setLoading(true); setError(""); setResult("")
    try { await fetch("/api/reflections-save", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content, reviewType: linkedNote ? "reading" : "personal", linkedNoteId: linkedNote?.noteId || null, linkedTitle: linkedNote?.title || null, linkedQuote: linkedNote?.quote || null }) }) } catch {}
    try {
      const res = await fetch("/api/reflection", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content: linkedNote ? "【阅读关联：" + linkedNote.title + "】\n" + linkedNote.quote + "\n\n我的思考：\n" + content : content, reviewType: linkedNote ? "reading" : "personal" }) })
      const data = await res.json()
      if (data.success) { setResult(data.data); const r = await fetch("/api/reflections-save"); const rd = await r.json(); if (rd.success) setReflections(rd.data) }
      else { setError(data.error || "error") }
    } catch { setError("network error") }
    finally { setLoading(false); setContent(""); setLinkedNote(null); window.history.replaceState({}, "", "/reflections") }
  }

  return (
    <div className="min-h-screen p-8" style={{ background: "var(--bg-page)" }}>
      <div className="mb-8">
        <div className="flex items-center gap-3"><Brain className="h-6 w-6" style={{ color: "var(--lavender)" }} /><h1 className="text-2xl font-bold" style={{ color: "var(--text)" }}>思考中心</h1></div>
        <p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>记录你的思考，它们会串联起阅读、情绪与成长</p>
      </div>

      <div className="grid grid-cols-5 gap-6">
        <div className="col-span-3 space-y-6">
          {linkedNote && (
            <Card style={{ borderColor: "var(--lavender-light)", background: "var(--lavender-light)" }}>
              <CardContent className="py-4">
                <div className="flex items-start gap-3">
                  <BookOpen className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--lavender)" }} />
                  <div><p className="text-xs font-medium" style={{ color: "var(--text)" }}>源自阅读分析</p>
                    {linkedNote.title && <p className="mt-1 text-sm font-medium" style={{ color: "var(--text)" }}>{linkedNote.title}</p>}
                    {linkedNote.quote && <blockquote className="mt-1 border-l-2 pl-3 text-xs italic" style={{ borderColor: "var(--lavender)", color: "var(--text-muted)" }}>{linkedNote.quote}</blockquote>}
                    <button onClick={() => { setLinkedNote(null); window.history.replaceState({}, "", "/reflections") }} className="mt-2 text-xs" style={{ color: "var(--lavender)" }}>取消关联</button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><MessageCircle className="h-4 w-4" style={{ color: "var(--lavender)" }} /> {linkedNote ? "写下你的读后感想" : "记录思考"}</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <Textarea placeholder={linkedNote ? "读完这段有什么想法？" : "记录你的灵感、观点或正在思考的问题..."}
                className="min-h-[160px]" value={content} onChange={(e) => setContent(e.target.value)} />
              <div className="flex gap-2">
                <Button onClick={handleSubmit} disabled={loading || !content.trim()} className="gap-2" variant="default">
                  {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> thinking...</> : <><Sparkles className="h-4 w-4" /> {linkedNote ? "记录读后感想" : "提交思考"}</>}
                </Button>
              </div>
              {error && <p className="text-sm" style={{ color: "var(--terracotta)" }}>{error}</p>}
            </CardContent>
          </Card>

          {result && (
            <Card style={{ borderColor: "var(--lavender-light)" }}>
              <CardHeader><CardTitle className="flex items-center gap-2"><Lightbulb className="h-4 w-4" style={{ color: "var(--amber)" }} /> 反思引导</CardTitle></CardHeader>
              <CardContent><div className="whitespace-pre-wrap text-sm leading-relaxed" style={{ color: "var(--text)" }}>{result}</div></CardContent>
            </Card>
          )}
        </div>

        <div className="col-span-2 space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-sm" style={{ color: "var(--text)" }}>思考记录</CardTitle></CardHeader>
            <CardContent>
              {reflections.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Brain className="h-8 w-8" style={{ color: "var(--text-light)" }} />
                  <p className="mt-2 text-sm" style={{ color: "var(--text-light)" }}>还没有思考记录</p>
                  <p className="text-xs" style={{ color: "var(--text-light)" }}>阅读分析后点击写下思考，或直接在这里记录</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
                  {reflections.map((ref) => (
                    <div key={ref.id} onClick={() => setViewing(ref)}
                      className="rounded-lg border p-3 transition-colors card-sm group relative cursor-pointer hover:border-[var(--lavender)]">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-[10px]" style={{ color: "var(--text-light)" }}><Clock className="h-3 w-3" /><span>{ref.createdAt?.split("T")[0]}</span>
                          {ref.reviewType === "reading" && <Badge variant="secondary" className="text-[10px]"><BookOpen className="mr-0.5 h-2.5 w-2.5" />阅读有感</Badge>}
                        </div>
                        <button onClick={(e) => { e.stopPropagation(); handleDelete(ref.id) }} disabled={deleting === ref.id}
                          className="p-0.5 rounded-full opacity-0 group-hover:opacity-100 hover:bg-red-50 transition-all"
                          title="删除">
                          <Trash2 className="h-3 w-3" style={{ color: "var(--terracotta)" }} />
                        </button>
                      </div>
                      {ref.linkedTitle && <p className="mt-1 text-xs font-medium" style={{ color: "var(--lavender)" }}>{ref.linkedTitle}</p>}
                      {ref.linkedQuote && <blockquote className="mt-1 border-l-2 pl-2 text-[11px] italic line-clamp-2" style={{ borderColor: "var(--border)", color: "var(--text-light)" }}>{ref.linkedQuote}</blockquote>}
                      <p className="mt-1.5 text-xs line-clamp-3" style={{ color: "var(--text)" }}>{ref.content}</p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* View detail modal */}
      {viewing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm p-4" onClick={() => setViewing(null)}>
          <div className="w-full max-w-xl max-h-[80vh] rounded-2xl shadow-2xl overflow-hidden flex flex-col" style={{ background: "var(--bg-card)" }}
            onClick={(e) => e.stopPropagation()}>
            <div className="p-5 border-b" style={{ borderColor: "var(--border-light)" }}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Brain className="h-4 w-4" style={{ color: "var(--lavender)" }} />
                  <span className="text-sm font-medium" style={{ color: "var(--text)" }}>思考详情</span>
                </div>
                <button onClick={() => setViewing(null)} className="text-lg" style={{ color: "var(--text-light)" }}>✕</button>
              </div>
              <div className="flex items-center gap-2 mt-2 text-[10px]" style={{ color: "var(--text-light)" }}>
                <Clock className="h-3 w-3" />
                <span>{viewing.createdAt?.split("T")[0]}</span>
                {viewing.reviewType === "reading" && <Badge variant="secondary" className="text-[10px]"><BookOpen className="mr-0.5 h-2.5 w-2.5" />阅读有感</Badge>}
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              {viewing.linkedTitle && (
                <div className="mb-4 p-3 rounded-lg" style={{ background: "var(--lavender-light)" }}>
                  <p className="text-xs font-medium" style={{ color: "var(--lavender)" }}>关联阅读：{viewing.linkedTitle}</p>
                  {viewing.linkedQuote && (
                    <blockquote className="mt-1.5 border-l-2 pl-3 text-xs italic" style={{ borderColor: "var(--lavender)", color: "var(--text-muted)" }}>
                      {viewing.linkedQuote}
                    </blockquote>
                  )}
                </div>
              )}
              <div className="whitespace-pre-wrap text-sm leading-relaxed" style={{ color: "var(--text)" }}>
                {viewing.content}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
