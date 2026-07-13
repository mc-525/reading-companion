"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Brain, Loader2, MessageCircle, BookOpen, Clock, Sparkles, Lightbulb, Trash2, Heart, Library } from "lucide-react"
import { RefText, ReferenceList } from "@/components/ref-text"
import { ChatPanel, ChatButton } from "@/components/chat-panel"
import { readPendingPdfExcerpt, formatExcerptAsQuote, type PendingPdfExcerpt } from "@/lib/pdf-excerpt"

interface Reflection {
  id: string; content: string; reviewType: string
  linkedNoteId: string | null; linkedTitle: string | null
  linkedAuthor: string | null; linkedQuote: string | null; createdAt: string
}

interface EmotionAnalysis {
  emotion: string
  emotionDetail: string
  response: string
  bookTitle: string
  bookAuthor: string
  bookReason: string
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
  const [showChat, setShowChat] = useState(false)
  const [emotionAnalysis, setEmotionAnalysis] = useState<EmotionAnalysis | null>(null)
  const [pdfExcerpt, setPdfExcerpt] = useState<PendingPdfExcerpt | null>(null)
  const [chatHistory, setChatHistory] = useState<any[]>([])
  const [showChatHistory, setShowChatHistory] = useState(false)

  const handleDelete = async (id: string) => {
    if (!confirm("确定要删除这条反思记录吗？此操作不可撤销。")) return
    setDeleting(id)
    try {
      const res = await fetch(`/api/quick-capture?id=${id}&category=reflection`, { method: "DELETE" })
      const json = await res.json()
      if (json.success) setReflections(prev => prev.filter(item => item.id !== id))
    } catch {} finally { setDeleting(null) }
  }

  const loadChatHistory = async (recordId?: string) => {
    if (!recordId) return
    try {
      const res = await fetch(`/api/chat-history?recordId=${recordId}`)
      const data = await res.json()
      if (data.success) setChatHistory(data.data || [])
    } catch {}
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const noteId = params.get("noteId"); const title = params.get("title"); const quote = params.get("quote")
    if (noteId) { setLinkedNote({ noteId, title: decodeURIComponent(title || ""), quote: decodeURIComponent(quote || "") }) }
    fetch("/api/reflections-save").then((r) => r.json()).then((d) => { if (d.success) setReflections(d.data) })

    // 读取来自书架 PDF 阅读器的摘录
    const excerpt = readPendingPdfExcerpt()
    if (excerpt) {
      setPdfExcerpt(excerpt)
      setLinkedNote({
        noteId: `pdf-${excerpt.bookId}`,
        title: excerpt.bookTitle,
        quote: excerpt.text,
      })
      setContent(formatExcerptAsQuote(excerpt) + "\n我的思考：\n")
    }
  }, [])

  const handleSubmit = async () => {
    if (!content.trim()) return
    setLoading(true); setError(""); setResult(""); setEmotionAnalysis(null)
    try { await fetch("/api/reflections-save", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content, reviewType: linkedNote ? "reading" : "personal", linkedNoteId: linkedNote?.noteId || null, linkedTitle: linkedNote?.title || null, linkedQuote: linkedNote?.quote || null }) }) } catch {}
    try {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), 60000)
      const res = await fetch("/api/reflection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: linkedNote ? "【阅读关联：" + linkedNote.title + "】\n" + linkedNote.quote + "\n\n我的思考：\n" + content : content, reviewType: linkedNote ? "reading" : "personal" }),
        signal: controller.signal,
      })
      clearTimeout(timeout)
      const data = await res.json()
      if (data.success) {
        setResult(data.data)
        loadChatHistory(`reflection-${Date.now()}`)
        if (data.emotionAnalysis) {
          setEmotionAnalysis(data.emotionAnalysis)
          try {
            await fetch("/api/emotion-quick", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                emotion: data.emotionAnalysis.dominant_emotion || "深思",
                intensity: data.emotionAnalysis.intensity || 5,
                note: content.slice(0, 200),
                source: "reflection",
              }),
            })
          } catch {}
        }
        const r = await fetch("/api/reflections-save")
        const rd = await r.json()
        if (rd.success) setReflections(rd.data)
      }
      else { setError(data.error || "分析失败，请重试") }
    } catch (err: any) {
      if (err.name === "AbortError") {
        setError("请求超时，AI 正在处理复杂内容，请稍后重试")
      } else {
        setError(err.message || "网络连接失败，请检查网络后重试")
      }
    }
    finally { setLoading(false); setContent(""); setLinkedNote(null); setPdfExcerpt(null); window.history.replaceState({}, "", "/reflections") }
  }

  return (
    <div className="min-h-screen p-8" style={{ background: "var(--bg-page)" }}>
      <div className="mb-8">
        <div className="flex items-center gap-3"><Brain className="h-6 w-6" style={{ color: "var(--indigo)" }} /><h1 className="text-2xl font-bold" style={{ color: "var(--text)" }}>思考中心</h1></div>
        <p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>记录你的思考，它们会串联起阅读、情绪与成长</p>
      </div>

      <div className="grid grid-cols-5 gap-6">
        <div className="col-span-3 space-y-6">
          {linkedNote && (
            <Card style={{ borderColor: "var(--indigo-light)", background: "var(--indigo-light)" }}>
              <CardContent className="py-4">
                <div className="flex items-start gap-3">
                  <BookOpen className="mt-0.5 h-4 w-4 shrink-0" style={{ color: "var(--indigo)" }} />
                  <div><p className="text-xs font-medium" style={{ color: "var(--text)" }}>{pdfExcerpt ? `来自书架摘录 · 第 ${pdfExcerpt.page} 页` : "源自阅读分析"}</p>
                    {linkedNote.title && <p className="mt-1 text-sm font-medium" style={{ color: "var(--text)" }}>{linkedNote.title}</p>}
                    {linkedNote.quote && <blockquote className="mt-1 border-l-2 pl-3 text-xs italic" style={{ borderColor: "var(--indigo)", color: "var(--text-muted)" }}>{linkedNote.quote}</blockquote>}
                    <button onClick={() => { setLinkedNote(null); setPdfExcerpt(null); window.history.replaceState({}, "", "/reflections") }} className="mt-2 text-xs" style={{ color: "var(--indigo)" }}>取消关联</button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><MessageCircle className="h-4 w-4" style={{ color: "var(--indigo)" }} /> {linkedNote ? "写下你的读后感想" : "记录思考"}</CardTitle></CardHeader>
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
            <Card style={{ borderColor: "var(--indigo-light)" }}>
              <CardHeader><CardTitle className="flex items-center gap-2"><Lightbulb className="h-4 w-4" style={{ color: "var(--amber)" }} /> 反思引导</CardTitle></CardHeader>
              <CardContent><div className="whitespace-pre-wrap text-sm leading-relaxed" style={{ color: "var(--text)" }}><RefText text={result} /></div><ReferenceList /></CardContent>
            </Card>
          )}

          {chatHistory.length > 0 && (
            <Card style={{ borderColor: "var(--indigo-light)" }}>
              <CardHeader className="pb-2 cursor-pointer" onClick={() => setShowChatHistory(v => !v)}>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <MessageCircle className="h-4 w-4" style={{ color: "var(--sage-dark)" }} />
                  追问记录（{chatHistory.length}条）
                  <span className="text-xs ml-auto" style={{ color: "var(--text-light)" }}>{showChatHistory ? "收起 ▲" : "展开 ▼"}</span>
                </CardTitle>
              </CardHeader>
              {showChatHistory && (
                <CardContent className="space-y-2">
                  {chatHistory.map((msg, i) => (
                    <div key={i} className={`flex gap-2 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[85%] px-3 py-1.5 rounded-xl text-xs leading-relaxed ${msg.role === "user" ? "rounded-br-sm" : "rounded-bl-sm"}`}
                        style={{ background: msg.role === "user" ? "var(--indigo-dark)" : "var(--bg-soft)", color: msg.role === "user" ? "white" : "var(--text)" }}>
                        {msg.content}
                      </div>
                    </div>
                  ))}
                </CardContent>
              )}
            </Card>
          )}

          {emotionAnalysis && (
            <>
              <Card style={{ borderColor: "var(--rose-light)", background: "linear-gradient(135deg, var(--rose-light), var(--bg-soft))" }}>
                <CardHeader><CardTitle className="flex items-center gap-2"><Heart className="h-4 w-4" style={{ color: "var(--rose)" }} /> 情绪共鸣</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Badge style={{ background: "var(--rose)", color: "white" }}>{emotionAnalysis.emotion}</Badge>
                    <p className="text-xs" style={{ color: "var(--text-muted)" }}>{emotionAnalysis.emotionDetail}</p>
                  </div>
                  <div className="p-3 rounded-xl" style={{ background: "var(--bg-card)" }}>
                    <p className="text-sm leading-relaxed" style={{ color: "var(--text)" }}>{emotionAnalysis.response}</p>
                  </div>
                </CardContent>
              </Card>

              <Card style={{ borderColor: "var(--amber-light)" }}>
                <CardHeader><CardTitle className="flex items-center gap-2"><Library className="h-4 w-4" style={{ color: "var(--amber)" }} /> 为你推荐</CardTitle></CardHeader>
                <CardContent>
                  <div className="flex items-start gap-4">
                    <div className="w-14 h-20 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: "linear-gradient(135deg, var(--amber-light), var(--sand-light))" }}>
                      <BookOpen className="h-6 w-6" style={{ color: "var(--amber-dark)" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm" style={{ color: "var(--text)" }}>{emotionAnalysis.bookTitle}</p>
                      <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>{emotionAnalysis.bookAuthor}</p>
                      <p className="text-xs mt-2 leading-relaxed" style={{ color: "var(--text-muted)" }}>{emotionAnalysis.bookReason}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </>
          )}

          {result && (
            <div className="flex gap-3 flex-wrap pt-2">
              <ChatButton onClick={() => setShowChat(true)} />
            </div>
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
                      className="rounded-lg border p-3 transition-colors card-sm group relative cursor-pointer hover:border-[var(--indigo)]">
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
                      {ref.linkedTitle && <p className="mt-1 text-xs font-medium" style={{ color: "var(--indigo)" }}>{ref.linkedTitle}</p>}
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
                  <Brain className="h-4 w-4" style={{ color: "var(--indigo)" }} />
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
                <div className="mb-4 p-3 rounded-lg" style={{ background: "var(--indigo-light)" }}>
                  <p className="text-xs font-medium" style={{ color: "var(--indigo)" }}>关联阅读：{viewing.linkedTitle}</p>
                  {viewing.linkedQuote && (
                    <blockquote className="mt-1.5 border-l-2 pl-3 text-xs italic" style={{ borderColor: "var(--indigo)", color: "var(--text-muted)" }}>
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

      {showChat && (
        <Card className="fixed bottom-6 right-6 w-[400px] h-[500px] z-50" style={{ borderColor: "var(--indigo-light)" }}>
          <ChatPanel
            title="思考助手"
            recordId={`reflection-${Date.now()}`}
            context={{
              type: "reflection",
              title: linkedNote?.title || "我的思考",
              summary: result || content,
              analysis: {
                content: content,
                linkedNote,
                reflectionResult: result,
              },
            }}
            initialMessage="关于刚才的思考，有什么想聊的？"
            onClose={() => { setShowChat(false); loadChatHistory(`reflection-${Date.now()}`) }}
          />
        </Card>
      )}
    </div>
  )
}
