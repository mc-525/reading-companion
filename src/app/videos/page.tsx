"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Video, Play, Link2, Sparkles, Film, Loader2, BookOpen, Heart, Lightbulb, Library, Star, Zap, X, Trash2, Globe, Clock, ExternalLink, MessageCircle, Volume2, VolumeX } from "lucide-react"
import { ThinkingLoader } from "@/components/loader-scene"
import { RefText, ReferenceList, type RefItem } from "@/components/ref-text"
import { ChatPanel, ChatButton } from "@/components/chat-panel"

interface EmotionAnalysis {
  emotion: string
  emotionDetail: string
  response: string
  bookTitle: string
  bookAuthor: string
  bookReason: string
}

interface VideoAnalysis {
  platform?: string; content_summary?: string; core_topics?: string[]
  key_viewpoints?: string[]; key_quotes?: string[]; mind_map?: string
  deep_questions?: string[]; further_reading?: string[]; emotions_evoked?: string[]
  references?: RefItem[]
  timeline?: { time?: string; section: string; summary: string }[]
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
  const [classifiedTheme, setClassifiedTheme] = useState<{ name: string; isNew: boolean } | null>(null)
  const [showChat, setShowChat] = useState(false)
  const [emotionAnalysis, setEmotionAnalysis] = useState<EmotionAnalysis | null>(null)
  const [showVideoModal, setShowVideoModal] = useState(false)
  const [chatHistory, setChatHistory] = useState<any[]>([])
  const [iframeKey, setIframeKey] = useState(0)
  const [showChatHistory, setShowChatHistory] = useState(false)
  const [videoMuted, setVideoMuted] = useState(true)
  const iframeRef = useRef<HTMLIFrameElement>(null)

  const loadChatHistory = async (recordId?: string) => {
    if (!recordId) { setChatHistory([]); return }
    try {
      const res = await fetch(`/api/chat-history?recordId=${recordId}`)
      const d = await res.json()
      setChatHistory(d.success ? d.data : [])
    } catch { setChatHistory([]) }
  }

  const closeVideoModal = useCallback(() => {
    if (iframeRef.current) {
      iframeRef.current.src = ""
    }
    setIframeKey(k => k + 1)
    setVideoMuted(true)
    setTimeout(() => setShowVideoModal(false), 50)
  }, [])

  const openExternalUrl = useCallback((url: string | undefined) => {
    if (!url) {
      setError("暂无链接")
      return
    }
    let finalUrl = url
    if (!/^https?:\/\//i.test(finalUrl)) {
      finalUrl = "https://" + finalUrl
    }
    const newWindow = window.open(finalUrl, "_blank", "noopener,noreferrer")
    if (newWindow) {
      newWindow.opener = null
    }
  }, [])

  useEffect(() => {
    return () => {
      if (iframeRef.current) {
        iframeRef.current.src = ""
      }
    }
  }, [])

  const getEmbedUrl = (url: string, platform: string, mute: boolean = true): string | null => {
    const muteParam = mute ? "&mute=1" : ""
    if (platform === "YouTube") {
      const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/)
      return m ? `https://www.youtube.com/embed/${m[1]}?rel=0&showinfo=0${muteParam}` : null
    }
    if (platform === "B站") {
      const m = url.match(/(?:bilibili\.com\/video\/|b23\.tv\/)(BV[a-zA-Z0-9]+)/)
      if (!m) {
        const m2 = url.match(/BV[a-zA-Z0-9]{10}/)
        return m2 ? `https://player.bilibili.com/player.html?bvid=${m2[0]}&high_quality=1${muteParam}` : null
      }
      return `https://player.bilibili.com/player.html?bvid=${m[1]}&high_quality=1${muteParam}`
    }
    return null
  }

  const handleDelete = async (id: string) => {
    if (!confirm("确定要删除这条视频记录吗？此操作不可撤销。")) return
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
    setAnalyzing(true); setError(""); setResult(null); setClassifiedTheme(null); setEmotionAnalysis(null)
    try {
      const res = await fetch("/api/video", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: url.trim(), note: note.trim() }) })
      const d = await res.json()
      if (d.success) {
        setResult(d.data); setHistory(prev => [d.data, ...prev]); setShowHistory(true)
        loadChatHistory(d.data?._meta?.id)
        if (d.emotionAnalysis) {
          setEmotionAnalysis(d.emotionAnalysis)
          try {
            await fetch("/api/emotion-quick", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                emotion: d.emotionAnalysis.dominant_emotion || "好奇",
                intensity: d.emotionAnalysis.intensity || 5,
                note: (d.data.content_summary || d.data._meta?.title || url).slice(0, 200),
                source: "video",
              }),
            })
          } catch {}
        }

        try {
          const classifyRes = await fetch("/api/theme-classify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title: d.data._meta?.title || url,
              description: d.data.content_summary || "",
              type: "video",
              content: d.data.content_summary || d.data.core_topics?.join("、") || url,
              sourceUrl: url,
            }),
          })
          const classifyData = await classifyRes.json()
          if (classifyData.success) {
            setClassifiedTheme({
              name: classifyData.theme.name,
              isNew: classifyData.isNewTheme,
            })
          }
        } catch {}
      }
      else { setError(d.error || "分析失败") }
    } catch { setError("网络错误") }
    finally { setAnalyzing(false) }
  }

  const platform = result?.platform || ""
  const pColor = PLATFORM_COLORS[platform] || PLATFORM_COLORS["其他"]

  return (
    <div className="min-h-screen p-8" style={{ background: "var(--bg-page)" }}>
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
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
                <ThinkingLoader message={LOADING_PHASES[loadingPhase]} />
              </CardContent>
            </Card>
          )}

          {result && !analyzing && (<>
            {emotionAnalysis && (
              <>
                <Card style={{ borderColor: "var(--rose-light)", background: "linear-gradient(135deg, var(--rose-light), var(--bg-soft))" }}>
                  <CardHeader><CardTitle className="flex items-center gap-2 text-sm"><Heart className="h-4 w-4" style={{ color: "var(--rose)" }} /> 情绪共鸣</CardTitle></CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge style={{ background: "var(--rose)", color: "white" }}>{emotionAnalysis.emotion}</Badge>
                      <p className="text-xs" style={{ color: "var(--text-muted)" }}>{emotionAnalysis.emotionDetail}</p>
                    </div>
                    <div className="p-3 rounded-xl" style={{ background: "var(--bg-card)" }}>
                      <p className="text-sm leading-relaxed" style={{ color: "var(--text)" }}>{emotionAnalysis.response}</p>
                    </div>
                  </CardContent>
                </Card>

                <Card style={{ borderColor: "var(--amber-light)" }}>
                  <CardHeader><CardTitle className="flex items-center gap-2 text-sm"><Library className="h-4 w-4" style={{ color: "var(--amber)" }} /> 为你推荐</CardTitle></CardHeader>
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

            {classifiedTheme && (
              <Card className="mb-4" style={{ borderColor: "var(--sage-light)", background: "var(--sage-light)" }}>
                <CardContent className="flex items-center justify-between py-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm" style={{ color: "var(--sage-dark)" }}>
                      {classifiedTheme.isNew ? "✨ 新主题" : "📌 已归入"}：
                      <span className="font-semibold">{classifiedTheme.name}</span>
                    </span>
                  </div>
                  <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "var(--sage-dark)", color: "white" }}>
                    主题中心
                  </span>
                </CardContent>
              </Card>
            )}
            <div className="flex items-center gap-3 flex-wrap">
              <div className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 border cursor-pointer hover:opacity-80 transition-opacity ${pColor}`}
                onClick={() => {
                  if (getEmbedUrl(result._meta?.url || "", platform)) {
                    setIframeKey(k => k + 1)
                    setShowVideoModal(true)
                  } else {
                    openExternalUrl(result._meta?.url)
                  }
                }}>
                <Film className="h-4 w-4" /><span className="text-xs font-medium">{platform}</span>
                <span className="text-[10px] opacity-60 truncate max-w-[200px] underline decoration-dotted underline-offset-2">{result._meta?.url}</span>
              </div>
              {result._meta?.title && <span className="text-xs truncate max-w-[300px]" style={{ color: "var(--text-muted)" }}>{result._meta.title}</span>}
            </div>

            {result.content_summary && (
              <Card style={{ borderColor: "var(--slate-light)" }}>
                <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><BookOpen className="h-4 w-4" style={{ color: "var(--sage-dark)" }} />内容摘要</CardTitle></CardHeader>
                <CardContent><p className="text-sm leading-relaxed" style={{ color: "var(--text)" }}><RefText text={result.content_summary} references={result.references} /></p></CardContent>
              </Card>
            )}

            {result.timeline && result.timeline.length > 0 && (
              <Card style={{ borderColor: "var(--sage-light)" }}>
                <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Clock className="h-4 w-4" style={{ color: "var(--sage)" }} />时间轴</CardTitle></CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {result.timeline?.map((item: any, i: number) => (
                      <div key={i} className="flex gap-3">
                        <div className="flex flex-col items-center">
                          <div className="w-10 h-6 rounded-full flex items-center justify-center text-xs font-medium flex-shrink-0" style={{ background: "var(--sage-light)", color: "var(--sage-dark)" }}>
                            {item.time || `${i + 1}`}
                          </div>
                          {i < (result.timeline?.length || 0) - 1 && <div className="w-0.5 flex-1" style={{ background: "var(--sage-light)" }}></div>}
                        </div>
                        <div className="flex-1 pb-3">
                          <p className="text-sm font-medium" style={{ color: "var(--text)" }}>{item.section}</p>
                          <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>{item.summary}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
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
                  <li key={i} className="flex gap-2 text-sm" style={{ color: "var(--text)" }}><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-medium" style={{ background: "var(--sage-light)", color: "var(--sage-dark)" }}>{i + 1}</span><span><RefText text={v} references={result.references} /></span></li>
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

            {result.references && result.references.length > 0 && (
              <Card style={{ borderColor: "var(--slate-light)" }}>
                <CardContent className="pt-4">
                  <ReferenceList references={result.references} />
                </CardContent>
              </Card>
            )}

            <div className="flex gap-3 flex-wrap pt-2">
              <ChatButton onClick={() => setShowChat(true)} />
              {getEmbedUrl(result._meta?.url || "", platform) ? (
                <Button variant="default" className="gap-2" style={{ background: "var(--sage-dark)" }}
                  onClick={() => { setIframeKey(k => k + 1); setShowVideoModal(true) }}>
                  <Play className="h-4 w-4" /> 播放视频
                </Button>
              ) : (
                <Button variant="default" className="gap-2" style={{ background: "var(--sage-dark)" }}
                  onClick={() => openExternalUrl(result._meta?.url)}>
                  <ExternalLink className="h-4 w-4" /> 打开原视频
                </Button>
              )}
              {getEmbedUrl(result._meta?.url || "", platform) && result._meta?.url && (
                <Button variant="outline" className="gap-2" style={{ borderColor: "var(--slate)", color: "var(--slate)" }}
                  onClick={() => openExternalUrl(result._meta!.url)}>
                  <ExternalLink className="h-4 w-4" /> 原平台打开
                </Button>
              )}
            </div>

            {chatHistory.length > 0 && (
              <Card style={{ borderColor: "var(--sage-light)" }}>
                <CardHeader className="pb-2 cursor-pointer" onClick={() => setShowChatHistory(v => !v)}>
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <MessageCircle className="h-4 w-4" style={{ color: "var(--sage-dark)" }} />
                    追问记录（{chatHistory.length}条）
                    <span className="text-xs ml-auto" style={{ color: "var(--text-light)" }}>{showChatHistory ? "收起 ▲" : "展开 ▼"}</span>
                  </CardTitle>
                </CardHeader>
                {showChatHistory && (
                  <CardContent className="space-y-3">
                    {chatHistory.map((msg, i) => (
                      <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                        <div className={`max-w-[85%] px-3 py-2 rounded-2xl text-sm leading-relaxed ${msg.role === "user" ? "rounded-br-md" : "rounded-bl-md"}`}
                          style={{ background: msg.role === "user" ? "var(--sage-dark)" : "var(--bg-soft)", color: msg.role === "user" ? "white" : "var(--text)" }}>
                          {msg.role === "user" ? msg.content : <RefText text={msg.content} references={msg.references} />}
                        </div>
                      </div>
                    ))}
                  </CardContent>
                )}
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
              <CardHeader className="pb-2"><CardTitle className="text-xs" style={{ color: "var(--text-muted)" }}>视频分析记录</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {history.map((item, i) => (
                  <div key={i} className="w-full text-left rounded-lg border p-2.5 transition-all card-sm group relative" style={{ borderColor: "var(--border-light)", opacity: analyzing ? 0.5 : 1, cursor: analyzing ? "not-allowed" : "pointer" }}>
                    <button onClick={() => {
                      if (analyzing) return
                      setResult(item)
                      setUrl(item._meta?.url || "")
                      setShowHistory(false)
                      setChatHistory([])
                      if (item._meta?.id) {
                        fetch(`/api/chat-history?recordId=${item._meta.id}`)
                          .then(r => r.json())
                          .then(d => { if (d.success) setChatHistory(d.data || []) })
                          .catch(() => {})
                      }
                    }} className="w-full text-left">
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

      {showChat && (
        <Card className="fixed bottom-6 right-6 w-[400px] h-[500px] z-50" style={{ borderColor: "var(--slate-light)" }}>
          <ChatPanel
            title="视频助手"
            context={{
              type: "video",
              title: result?._meta?.title || "",
              summary: result?.content_summary || "",
              analysis: result,
            }}
            recordId={result?._meta?.id}
            initialMessage="关于这个视频，有什么想聊的？"
            onClose={() => {
              setShowChat(false)
              loadChatHistory(result?._meta?.id)
            }}
          />
        </Card>
      )}

      {showVideoModal && result && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" onClick={closeVideoModal}>
          <div className="w-full max-w-4xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <div className="text-white">
                <h3 className="text-lg font-semibold truncate max-w-[500px]">{result._meta?.title || "视频播放"}</h3>
                <p className="text-xs text-white/60 mt-0.5">{platform}</p>
              </div>
              <div className="flex items-center gap-2">
                {getEmbedUrl(result._meta?.url || "", platform) && (
                  <button onClick={() => { setVideoMuted(!videoMuted); setIframeKey(k => k + 1) }} className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors">
                    {videoMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                  </button>
                )}
                <button onClick={closeVideoModal} className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="rounded-2xl overflow-hidden shadow-2xl" style={{ aspectRatio: "16/9", background: "#000" }}>
              {getEmbedUrl(result._meta?.url || "", platform) ? (
                <iframe
                  ref={iframeRef}
                  key={iframeKey}
                  src={getEmbedUrl(result._meta?.url || "", platform, videoMuted) || ""}
                  className="w-full h-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  title="video player"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center text-white/60 gap-3">
                  <p>该平台暂不支持内嵌播放</p>
                  <Button size="sm" className="gap-2" style={{ background: "var(--sage-dark)" }}
                    onClick={() => result._meta?.url ? window.open(result._meta.url, "_blank") : null}>
                    <ExternalLink className="h-4 w-4" /> 在原平台打开
                  </Button>
                </div>
              )}
            </div>
            <div className="flex justify-end mt-3 gap-2">
              {getEmbedUrl(result._meta?.url || "", platform) && result._meta?.url && (
                <Button variant="outline" size="sm" className="gap-2"
                  style={{ borderColor: "rgba(255,255,255,0.3)", color: "white" }}
                  onClick={() => openExternalUrl(result._meta!.url)}>
                  <ExternalLink className="h-4 w-4" /> 原平台打开
                </Button>
              )}
              {!getEmbedUrl(result._meta?.url || "", platform) && result._meta?.url && (
                <Button size="sm" className="gap-2" style={{ background: "var(--sage-dark)" }}
                  onClick={() => openExternalUrl(result._meta!.url)}>
                  <ExternalLink className="h-4 w-4" /> 在原平台打开视频
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
