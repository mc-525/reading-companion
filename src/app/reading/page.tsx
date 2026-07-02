"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { getStreakData, markToday } from "@/lib/store"
import {
  BookOpen, Loader2, Flame, Sparkles, Shuffle, Heart, Lightbulb,
  Star, RefreshCw, MessageSquare, Library, Check, Zap, Palette, Trash2,
} from "lucide-react"

const MOOD_GRADIENTS = [
  "from-[#f5f2eb] via-[#f0ede6] to-[#d0ddd0]",
  "from-[#f5f2eb] via-[#efece4] to-[#e0d0d4]",
  "from-[#f5f2eb] via-[#f0ede6] to-[#ddd4e0]",
  "from-[#f5f2eb] via-[#efece4] to-[#e8e0d4]",
  "from-[#f5f2eb] via-[#f0ede6] to-[#e8e0d0]",
]

const CARD_GRADIENTS = [
  "bg-[#f5f2eb] border-[#d0ddd0]",
  "bg-[#f5f0e8] border-[#e0d0d4]",
  "bg-[#f0ede6] border-[#ddd4e0]",
  "bg-[#f5f2eb] border-[#e8e0d4]",
  "bg-[#f0ede6] border-[#d0ddd0]",
]

const easterEggs = [
  "每天阅读20分钟，一年可以读完30+本书",
  "边读边写笔记，记忆留存率从10%提升到70%",
  "脑科学研究：阅读小说能增强共情能力",
  "毛姆说：阅读是一座随身携带的避难所",
  "爱因斯坦说：唯一真正的智慧是知道自己的无知",
]

const randomQuestions = [
  "如果只能带走一本书，你会选哪本？",
  "刚才读到的内容，和你之前的生活经历有共鸣吗？",
  "如果让你给作者写一封信，你会说什么？",
  "这段话让你想起了哪个人？",
  "读完这段，你现在的情绪和五分钟前有什么不同？",
]

const emotionThemeMap: Record<string, { bg: string; accent: string; icon: string }> = {
  "震撼": { bg: "from-[var(--bg-page)] to-[var(--terracotta-light)]", accent: "text-[var(--terracotta)]", icon: "😯" },
  "释然": { bg: "from-[var(--bg-page)] to-[var(--sage-light)]", accent: "text-[var(--sage-dark)]", icon: "🌿" },
  "悲伤": { bg: "from-[var(--bg-page)] to-[var(--lavender-light)]", accent: "text-[var(--slate)]", icon: "💧" },
  "沉思": { bg: "from-[var(--bg-page)] to-[var(--slate-light)]", accent: "text-[var(--slate)]", icon: "🔭" },
  "平静": { bg: "from-[var(--bg-page)] to-[var(--sage-light)]", accent: "text-[var(--sage)]", icon: "🍃" },
  "感动": { bg: "from-[var(--bg-page)] to-[var(--rose-light)]", accent: "text-[var(--rose)]", icon: "💖" },
  "好奇": { bg: "from-[var(--bg-page)] to-[var(--amber-light)]", accent: "text-[var(--amber)]", icon: "🔍" },
  "共鸣": { bg: "from-[var(--bg-page)] to-[var(--rose-light)]", accent: "text-[var(--rose)]", icon: "🪭" },
  "敬畏": { bg: "from-[var(--bg-page)] to-[var(--amber-light)]", accent: "text-[var(--amber)]", icon: "✨" },
  "欢乐": { bg: "from-[var(--bg-page)] to-[var(--amber-light)]", accent: "text-[var(--amber)]", icon: "☀️" },
}

interface AnalysisResult {
  content_summary?: string; core_topics?: string[]; author_viewpoint?: string
  key_logic?: string; values_analysis?: string; key_quotes?: string[]
  mind_map?: string; deep_questions?: string[]; reading_observation?: string
  further_reading?: string[]; emotions_evoked?: string[]; raw?: string
  _meta?: { id: string; created_at: string; source_text: string }
}

interface RandomData {
  summary: string; topics: string[]; deep_questions: string[]
  author_viewpoint: string; date: string
}

const LOADING_PHASES = ["提炼主题中...", "识别观点中...", "生成思考问题...", "绘制思维导图...", "唤起情绪共鸣..."]

export default function ReadingPage() {
  const [content, setContent] = useState("")
  const [analyzing, setAnalyzing] = useState(false)
  const [result, setResult] = useState<AnalysisResult | null>(null)
  const [error, setError] = useState("")
  const [streak, setStreak] = useState(0)
  const [todayDone, setTodayDone] = useState(false)
  const [easterEgg, setEasterEgg] = useState("")
  const [showEgg, setShowEgg] = useState(false)
  const [randomData, setRandomData] = useState<RandomData | null>(null)
  const [loadingRandom, setLoadingRandom] = useState(false)
  const [showRandom, setShowRandom] = useState(false)
  const [bookshelfMsg, setBookshelfMsg] = useState("")
  const [loadingPhase, setLoadingPhase] = useState(0)
  const [history, setHistory] = useState<any[]>([])
  const [loadingHistory, setLoadingHistory] = useState(true)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const refreshHistory = () => {
    fetch("/api/reading/list").then(r => r.json()).then(d => {
      if (d.success) setHistory(d.data || [])
    }).catch(() => {})
  }

  const handleDeleteReading = async (id: string) => {
    setDeletingId(id)
    try {
      await fetch(`/api/quick-capture?id=${id}&category=reading`, { method: "DELETE" })
      setHistory(prev => prev.filter(item => {
        const itemId = item._meta?.id || item.id || item._file || ""
        return itemId !== id
      }))
    } catch {} finally { setDeletingId(null) }
  }

  useEffect(() => {
    const sd = getStreakData(); setStreak(sd.streak); setTodayDone(sd.todayDone)
    // Load reading history only (video has its own center)
    fetch("/api/reading/list").then(r => r.json()).then(d => {
      if (d.success) setHistory(d.data || [])
    }).catch(() => {}).finally(() => setLoadingHistory(false))
  }, [])

  useEffect(() => {
    if (!analyzing) return
    const t = setInterval(() => setLoadingPhase((p) => (p + 1) % LOADING_PHASES.length), 2500)
    return () => clearInterval(t)
  }, [analyzing])

  const primaryEmotion = result?.emotions_evoked?.[0] || ""
  const theme = emotionThemeMap[primaryEmotion] || { bg: "from-neutral-50 to-neutral-50", accent: "text-[var(--text-muted)]", icon: "📋" }
  const cardStyle = CARD_GRADIENTS[Math.floor(Math.random() * CARD_GRADIENTS.length)]

  const handleSubmit = async () => {
    if (!content.trim()) return
    setAnalyzing(true); setError(""); setResult(null); setShowEgg(false)
    try {
      const res = await fetch("/api/reading", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content }) })
      const data = await res.json()
      if (data.success) {
        setResult(data.data); markToday()
        const sd = getStreakData(); setStreak(sd.streak); setTodayDone(true)
        setEasterEgg(easterEggs[Math.floor(Math.random() * easterEggs.length)])
        setShowEgg(true); setTimeout(() => setShowEgg(false), 8000)
      } else { setError(data.error || "分析失败") }
    } catch { setError("网络错误，请检查服务是否正常运行") }
    finally { setAnalyzing(false) }
  }

  const handleRandom = async () => {
    setLoadingRandom(true); setShowRandom(true)
    try { const res = await fetch("/api/random"); const d = await res.json(); if (d.success && d.data) setRandomData(d.data) }
    catch { /* */ }
    finally { setLoadingRandom(false) }
  }

  return (
    <div className="min-h-screen p-6 md:p-8" style={{ background: "var(--bg-page)" }}>
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: "var(--sage-dark)", boxShadow: "var(--shadow-lg)" }}>
                <BookOpen className="h-5 w-5 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold" style={{ color: "var(--text)" }}>阅读中心</h1>
                <p className="text-xs mt-0.5" style={{ color: "var(--text-light)" }}>贴入阅读内容，AI 帮你提炼、思考、延伸</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="outline" size="sm" onClick={handleRandom} className="gap-2" style={{ borderColor: "var(--sage)", color: "var(--sage-dark)" }}>
                <Shuffle className="h-4 w-4" /> 随便看看
              </Button>
              <div className="flex items-center gap-2 rounded-full px-4 py-1.5" style={{
                background: streak > 0 ? "var(--terracotta-light)" : "var(--bg-hover)",
                color: streak > 0 ? "var(--terracotta)" : "var(--text-light)",
              }}>
                <Flame className="h-5 w-5" style={{ color: streak > 0 ? "var(--terracotta)" : undefined }} />
                <span className="text-sm font-bold">{streak}</span>
                <span className="text-xs">天连读</span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-5 gap-6">
          {/* Main area */}
          <div className="col-span-3 space-y-6">
            {/* Input card */}
            <Card style={{ borderColor: "var(--sage-light)" }}>
              <div className="h-1.5" style={{ background: "linear-gradient(to right, var(--sage), var(--rose), var(--terracotta))" }} />
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Zap className="h-4 w-4" style={{ color: "var(--amber)" }} /> 粘贴阅读内容
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Textarea
                  placeholder={"粘贴微信读书划线、文章摘录、或你的阅读感想...\n\n例如：\n> 人是为活着本身而活着的\n—— 余华《活着》"}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="min-h-[180px]"
                />
                <div className="flex items-center gap-3">
                  <Button onClick={handleSubmit} disabled={analyzing || !content.trim()} className="gap-2" variant="default">
                    {analyzing ? <><Loader2 className="h-4 w-4 animate-spin" /> 分析中...</>
                    : <><Sparkles className="h-4 w-4" /> 开始分析</>}
                  </Button>
                  {todayDone && (
                    <span className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-full" style={{ background: "var(--sage-light)", color: "var(--sage-dark)" }}>
                      <Check className="h-3 w-3" /> 今日已打卡
                    </span>
                  )}
                </div>
                {error && <p className="text-sm" style={{ color: "var(--terracotta)" }}>{error}</p>}
              </CardContent>
            </Card>

            {/* Loading */}
            {analyzing && (
              <Card style={{ borderColor: "var(--amber-light)" }}>
                <CardContent className="flex flex-col items-center justify-center py-14">
                  <div className="relative mb-5">
                    <div className="w-16 h-16 rounded-full animate-spin" style={{
                      background: "linear-gradient(to right, var(--sage), var(--rose), var(--terracotta))",
                      clipPath: "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)"
                    }} />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <BookOpen className="h-6 w-6 text-white" />
                    </div>
                  </div>
                  <p className="text-sm font-medium gradient-text">Reading Analyst 正在工作中</p>
                  <p className="mt-2 text-xs animate-pulse flex items-center gap-1" style={{ color: "var(--text-light)" }}>
                    <Sparkles className="h-3 w-3" style={{ color: "var(--amber)" }} /> {LOADING_PHASES[loadingPhase]}
                  </p>
                  <div className="mt-4 flex gap-1.5">
                    {[0,1,2,3,4].map((i) => (
                      <div key={i} className="w-2 h-2 rounded-full transition-all duration-500" style={{
                        background: i === loadingPhase % 5 ? "var(--rose)" : "var(--rose-light)",
                        transform: i === loadingPhase % 5 ? "scale(1.25)" : "scale(1)"
                      }} />
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Easter egg */}
            {showEgg && (
              <Card style={{ borderColor: "var(--amber-light)" }}>
                <CardContent className="flex items-center gap-3 py-4">
                  <Lightbulb className="h-5 w-5 shrink-0" style={{ color: "var(--amber)" }} />
                  <p className="text-sm" style={{ color: "var(--text)" }}>{easterEgg}</p>
                </CardContent>
              </Card>
            )}

            {/* Results */}
            {result && !analyzing && (<>
              {result.emotions_evoked && result.emotions_evoked.length > 0 && (
                <Card className="border-0" style={{ background: "var(--bg-soft)" }}>
                  <CardContent className="flex items-center gap-3 py-4 flex-wrap">
                    <Heart className={`h-5 w-5 ${theme.accent}`} />`
                    <span className="text-sm" style={{ color: "var(--text-muted)" }}>阅读唤起的情绪：</span>
                    {result.emotions_evoked.map((em, i) => (
                      <Badge key={i} variant="secondary">{emotionThemeMap[em]?.icon || "💡"} {em}</Badge>
                    ))}
                  </CardContent>
                </Card>
              )}

              {result.content_summary && (
                <Card className={cardStyle}>
                  <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><BookOpen className="h-4 w-4" style={{ color: "var(--sage-dark)" }} /> 内容摘要</CardTitle></CardHeader>
                  <CardContent><p className="leading-relaxed text-sm" style={{ color: "var(--text)" }}>{result.content_summary}</p></CardContent>
                </Card>
              )}

              {result.core_topics && result.core_topics.length > 0 && (
                <Card className={cardStyle}>
                  <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Palette className="h-4 w-4" style={{ color: "var(--rose)" }} /> 核心主题</CardTitle></CardHeader>
                  <CardContent><div className="flex flex-wrap gap-2">{result.core_topics.map((t, i) => <Badge key={i} variant="default">{t}</Badge>)}</div></CardContent>
                </Card>
              )}

              {result.author_viewpoint && (
                <Card className={cardStyle}>
                  <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Sparkles className="h-4 w-4" style={{ color: "var(--amber)" }} /> 作者观点</CardTitle></CardHeader>
                  <CardContent><p className="leading-relaxed text-sm" style={{ color: "var(--text)" }}>{result.author_viewpoint}</p></CardContent>
                </Card>
              )}

              {result.key_quotes && result.key_quotes.length > 0 && (
                <Card className={cardStyle}>
                  <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Star className="h-4 w-4" style={{ color: "var(--amber)" }} /> 关键引文</CardTitle></CardHeader>
                  <CardContent><div className="space-y-3">{result.key_quotes.map((q, i) => (
                    <blockquote key={i} className="border-l-4 py-2 pl-4 text-sm italic rounded-r-lg" style={{ borderColor: "var(--sage)", background: "var(--bg-soft)", color: "var(--text-muted)" }}>{q}</blockquote>
                  ))}</div></CardContent>
                </Card>
              )}

              {result.deep_questions && result.deep_questions.length > 0 && (
                <Card className={cardStyle}>
                  <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Lightbulb className="h-4 w-4" style={{ color: "var(--amber)" }} /> 深度思考</CardTitle></CardHeader>
                  <CardContent><ul className="space-y-3">{result.deep_questions.map((q, i) => (
                    <li key={i} className="flex gap-3 text-sm" style={{ color: "var(--text)" }}>
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-medium" style={{ background: "var(--sage-light)", color: "var(--sage-dark)" }}>{i + 1}</span>
                      <span>{q}</span>
                    </li>
                  ))}</ul></CardContent>
                </Card>
              )}

              {result.mind_map && (
                <Card className={cardStyle}>
                  <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Zap className="h-4 w-4" style={{ color: "var(--sage-dark)" }} /> 思维导图</CardTitle></CardHeader>
                  <CardContent><div className="rounded-xl p-4 border" style={{ background: "var(--bg-soft)", borderColor: "var(--sage-light)" }}><pre className="font-mono text-sm whitespace-pre-wrap" style={{ color: "var(--text)" }}>{result.mind_map}</pre></div></CardContent>
                </Card>
              )}

              {result.further_reading && result.further_reading.length > 0 && (
                <Card className={cardStyle}>
                  <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Library className="h-4 w-4" style={{ color: "var(--sage-dark)" }} /> 延伸阅读</CardTitle></CardHeader>
                  <CardContent><ul className="space-y-2">{result.further_reading.map((item, i) => (
                    <li key={i} className="text-sm flex items-start gap-2" style={{ color: "var(--text)" }}><span className="mt-0.5" style={{ color: "var(--sage-dark)" }}>📎</span>{item}</li>
                  ))}</ul></CardContent>
                </Card>
              )}

              <div className="flex gap-3 flex-wrap pt-2">
                <Button variant="outline" className="gap-2" style={{ borderColor: "var(--sage)", color: "var(--sage-dark)" }}
                  onClick={() => window.location.href = "/reflections?noteId=" + (result._meta?.id || "") + "&title=" + encodeURIComponent(result.core_topics?.[0] || "") + "&quote=" + encodeURIComponent(result.key_quotes?.[0] || result.content_summary?.slice(0, 100) || "")}>
                  <MessageSquare className="h-4 w-4" /> 写下思考
                </Button>
                <Button variant="outline" className="gap-2" style={{ borderColor: "var(--rose)", color: "var(--rose)" }}
                  onClick={async () => {
                    try { await fetch("/api/bookshelf", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: "来自阅读分析", author: "待补充", notes: result.content_summary?.slice(0, 200) || "", sourceNoteId: result._meta?.id }) }); setBookshelfMsg("已加入书架"); setTimeout(() => setBookshelfMsg(""), 3000) }
                    catch { setBookshelfMsg("加入书架失败"); setTimeout(() => setBookshelfMsg(""), 3000) }
                  }}>
                  <Library className="h-4 w-4" /> 加入书架
                </Button>
              </div>
              {bookshelfMsg && (
                <div className="flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm border" style={{ background: "var(--sage-light)", color: "var(--sage-dark)", borderColor: "var(--sage)" }}>
                  <Check className="h-4 w-4" /> {bookshelfMsg}
                </div>
              )}
            </>)}

            {/* Random */}
            {showRandom && (
              <Card>
                <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm"><Shuffle className="h-4 w-4" style={{ color: "var(--text-light)" }} /> 随机翻看</CardTitle></CardHeader>
                <CardContent>
                  {loadingRandom ? (
                    <div className="flex items-center justify-center py-6"><RefreshCw className="h-5 w-5 animate-spin" style={{ color: "var(--amber)" }} /></div>
                  ) : randomData ? (
                    <div className="space-y-4">
                      <p className="text-sm leading-relaxed" style={{ color: "var(--text)" }}>{randomData.summary}</p>
                      {randomData.topics.length > 0 && (<div className="flex flex-wrap gap-1.5">{randomData.topics.map((t, i) => <Badge key={i} variant="secondary" className="text-xs">{t}</Badge>)}</div>)}
                      <Button variant="ghost" size="sm" onClick={handleRandom} className="gap-2" style={{ color: "var(--text-light)" }}><Shuffle className="h-3 w-3" /> 换一条</Button>
                    </div>
                  ) : <p className="text-sm" style={{ color: "var(--text-light)" }}>还没有保存的分析记录</p>}
                </CardContent>
              </Card>
            )}
          </div>

          {/* Sidebar */}
          <div className="col-span-2 space-y-4">
            <Card style={{ borderColor: "var(--sage-light)" }}>
              <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm" style={{ color: "var(--sage-dark)" }}><Sparkles className="h-4 w-4" style={{ color: "var(--amber)" }} /> 分析信息</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-xs" style={{ color: "var(--text-muted)" }}>
                <div className="flex items-center gap-2"><span className="w-2 h-2 rounded-full" style={{ background: "var(--sage)" }} /> 分析引擎：Reading Analyst</div>
                <div className="flex items-center gap-2"><span className="w-2 h-2 rounded-full" style={{ background: "var(--rose)" }} /> 用户画像：已加载</div>
                <div className="flex items-center gap-2"><span className="w-2 h-2 rounded-full" style={{ background: "var(--amber)" }} /> 输出格式：reading_note.schema.json</div>
                {todayDone && <div className="flex items-center gap-2 rounded-lg px-3 py-2 mt-2" style={{ background: "var(--sage-light)", color: "var(--sage-dark)" }}><Star className="h-4 w-4" /><span className="text-xs font-medium">今日已打卡</span></div>}
              </CardContent>
            </Card>

            {streak > 0 && (
              <Card style={{ borderColor: "var(--terracotta-light)", background: "var(--terracotta-light)" }}>
                <CardContent className="py-5 text-center">
                  <div className="text-2xl mb-1">{streak >= 7 ? "🔥🔥🔥" : streak >= 3 ? "🔥🔥" : "🔥"}</div>
                  <p className="text-sm font-bold" style={{ color: "var(--terracotta)" }}>连续阅读 {streak} 天！</p>
                  <p className="text-xs mt-0.5" style={{ color: "var(--terracotta)" }}>{streak >= 30 ? "你已经是阅读达人啦！" : streak >= 7 ? "一周连读！真棒" : streak >= 3 ? "好习惯在养成" : "继续加油"}</p>
                </CardContent>
              </Card>
            )}

            {result && !analyzing && (
              <Card style={{ borderColor: "var(--lavender-light)", background: "var(--lavender-light)" }}>
                <CardContent className="py-4"><div className="flex items-start gap-2"><span className="text-lg shrink-0">💡</span><p className="text-sm" style={{ color: "var(--text)" }}>{randomQuestions[Math.floor(Math.random() * randomQuestions.length)]}</p></div></CardContent>
              </Card>
            )}

            {/* History list */}
            <Card style={{ borderColor: "var(--border-light)" }}>
              <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm" style={{ color: "var(--text)" }}><Library className="h-4 w-4" style={{ color: "var(--sage)" }} /> 历史记录（{history.length}）</CardTitle></CardHeader>
              <CardContent className="p-0">
                {loadingHistory ? (
                  <div className="py-6 text-center text-xs" style={{ color: "var(--text-light)" }}>加载中...</div>
                ) : history.length === 0 ? (
                  <div className="py-6 text-center text-xs" style={{ color: "var(--text-light)" }}>暂无记录，开始分析吧</div>
                ) : (
                  <div className="max-h-[380px] overflow-y-auto divide-y" style={{ borderColor: "var(--border-light)" }}>
                    {history.slice(0, 30).map((item, i) => {
                      const itemId = item._meta?.id || item.id || item._file || ""
                      return (
                      <div key={i} className="relative group">
                        <button onClick={() => { setResult(item); setContent(item._meta?.source_text || ""); window.scrollTo({ top: 0, behavior: "smooth" }) }}
                          className="w-full text-left p-3 hover:bg-[var(--bg-soft)] transition-colors">
                          <div className="flex items-center gap-1.5 mb-0.5">
                            {item.emotions_evoked?.[0] && <span className="text-xs">{emotionThemeMap[item.emotions_evoked[0]]?.icon || "📋"}</span>}
                            <span className="text-xs font-medium truncate" style={{ color: "var(--text)" }}>
                              {item.content_summary?.slice(0, 40) || item._meta?.source_text?.slice(0, 40) || "未命名分析"}
                            </span>
                          </div>
                          <div className="flex items-center gap-2 text-[10px]" style={{ color: "var(--text-light)" }}>
                            <span>{item._meta?.created_at?.slice(0, 10) || ""}</span>
                            {item.core_topics?.slice(0, 2).map((t: string, j: number) => (
                              <span key={j} className="px-1.5 py-0.5 rounded-full" style={{ background: "var(--sage-light)", color: "var(--sage-dark)" }}>{t}</span>
                            ))}
                          </div>
                        </button>
                        <button onClick={(e) => { e.stopPropagation(); handleDeleteReading(itemId) }}
                          disabled={deletingId === itemId}
                          className="absolute top-2 right-2 p-1 rounded-full opacity-0 group-hover:opacity-100 hover:bg-red-50 transition-all"
                          title="删除">
                          <Trash2 className="h-3 w-3" style={{ color: "var(--terracotta)" }} />
                        </button>
                      </div>
                    )})}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}
