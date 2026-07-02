"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { getCustomEmotions, saveCustomEmotions } from "@/lib/store"
import { Heart, Loader2, Sparkles, Clock, Check, Send, MessageCircle, Trash2 } from "lucide-react"

type ChatMessage = { role: "user" | "companion"; content: string }
type EmotionDef = { emoji: string; label: string }

const QUICK_EMOTIONS: EmotionDef[] = [
  { emoji: "😯", label: "震撼" }, { emoji: "🌿", label: "释然" }, { emoji: "💧", label: "悲伤" },
  { emoji: "🔭", label: "沉思" }, { emoji: "🍃", label: "平静" }, { emoji: "💖", label: "感动" },
  { emoji: "🔍", label: "好奇" }, { emoji: "🪭", label: "共鸣" }, { emoji: "✨", label: "敬畏" },
  { emoji: "☀️", label: "欢乐" },
]

const EMOJI_OPTIONS = ["😉","😩","😨","😺","🥰","😑","🤩","🥳","😾","🥺","😆","🤗","😤","😒","😭","😁","🥴","😄","😀","🤯"]

const emotionGradBg = (emotion: string): string => {
  const map: Record<string, string> = {
    "震撼": "from-[var(--terracotta-light)] to-[var(--rose-light)]",
    "释然": "from-[var(--sage-light)] to-[var(--sage-light)]",
    "悲伤": "from-[var(--lavender-light)] to-[var(--slate-light)]",
    "沉思": "from-[var(--slate-light)] to-[var(--lavender-light)]",
    "平静": "from-[var(--sage-light)] to-[var(--sage-light)]",
    "感动": "from-[var(--rose-light)] to-[var(--rose-light)]",
    "好奇": "from-[var(--amber-light)] to-[var(--sand-light)]",
    "共鸣": "from-[var(--rose-light)] to-[var(--lavender-light)]",
    "敬畏": "from-[var(--amber-light)] to-[var(--terracotta-light)]",
    "欢乐": "from-[var(--amber-light)] to-[var(--sand-light)]",
  }
  return map[emotion] || "from-[var(--rose-light)] to-[var(--lavender-light)]"
}

interface EmotionRecord { id: string; emotion: string; emoji: string; note?: string; createdAt: string }

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return "刚刚"
  if (mins < 60) return `${mins}分钟前`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}小时前`
  return `${Math.floor(hours / 24)}天前`
}

export default function EmotionsPage() {
  const [recentEmotions, setRecentEmotions] = useState<EmotionRecord[]>([])
  const [loadingHistory, setLoadingHistory] = useState(true)
  const [currentEmotion, setCurrentEmotion] = useState<EmotionDef | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [chatInput, setChatInput] = useState("")
  const [sending, setSending] = useState(false)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [companionReady, setCompanionReady] = useState(false)
  const chatEndRef = useRef<HTMLDivElement>(null)
  const [viewingEmotion, setViewingEmotion] = useState<EmotionRecord | null>(null)
  const [showCustom, setShowCustom] = useState(false)
  const [customEmoji, setCustomEmoji] = useState("😉")
  const [customLabel, setCustomLabel] = useState("")
  const [customEmotions, setCustomEmotions] = useState<EmotionDef[]>(() => getCustomEmotions())

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: "smooth" }) }, [messages])

  const fetchHistory = useCallback(async () => {
    try {
      const res = await fetch("/api/emotion-quick")
      const data = await res.json()
      if (data.success) setRecentEmotions(data.data || [])
    } catch {} finally { setLoadingHistory(false) }
  }, [])

  useEffect(() => { fetchHistory() }, [fetchHistory])

  const handleDelete = async (id: string) => {
    setDeleting(id)
    try {
      const res = await fetch(`/api/quick-capture?id=${id}&category=emotion`, { method: "DELETE" })
      const json = await res.json()
      if (json.success) setRecentEmotions(prev => prev.filter(item => item.id !== id))
    } catch {} finally { setDeleting(null) }
  }

  const handleQuickMood = useCallback(async (emotion: string, emoji: string) => {
    try { await fetch("/api/emotion-quick", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ emotion, emoji }) }); fetchHistory() } catch {}
    setCurrentEmotion({ emoji, label: emotion }); setCompanionReady(false)
    const newMessages: ChatMessage[] = [...messages, { role: "user", content: `我今天的心情是 ${emoji} ${emotion}` }]
    setMessages(newMessages); setSending(true)
    try {
      const res = await fetch("/api/emotion-chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ emotion, message: `我今天的心情是 ${emoji} ${emotion}`, history: messages.map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.content })) }) })
      const data = await res.json()
      if (data.success) { setMessages((prev) => [...prev, { role: "companion", content: data.data.reply }]) }
      else { setMessages((prev) => [...prev, { role: "companion", content: "唔…小暖在这里陪着你。有什么想说的就说吧 🌿" }]) }
    } catch { setMessages((prev) => [...prev, { role: "companion", content: "小暖暂时听不到… 等会儿再找我聊好吗 🌱" }]) }
    finally { setSending(false); setCompanionReady(true) }
  }, [messages, fetchHistory])

  const handleSend = useCallback(async () => {
    if (!chatInput.trim() || sending) return
    const text = chatInput.trim(); setChatInput("")
    const newMessages: ChatMessage[] = [...messages, { role: "user", content: text }]
    setMessages(newMessages); setSending(true)
    try {
      const res = await fetch("/api/emotion-chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ emotion: currentEmotion?.label || "", message: text, history: newMessages.map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.content })) }) })
      const data = await res.json()
      if (data.success) { setMessages((prev) => [...prev, { role: "companion", content: data.data.reply }]) }
      else { setMessages((prev) => [...prev, { role: "companion", content: "小暖好像走神了一下… 你刚刚说什么？🥺" }]) }
    } catch { setMessages((prev) => [...prev, { role: "companion", content: "小暖的连接有点不稳定… 再说一遍好吗？🌿" }]) }
    finally { setSending(false) }
  }, [chatInput, sending, messages, currentEmotion])

  const handleKeyDown = (e: React.KeyboardEvent) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend() } }

  return (
    <div className="min-h-screen p-6 lg:p-8 max-w-7xl mx-auto" style={{ background: "var(--bg-page)" }}>
      <div className="mb-8">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl" style={{ background: "var(--rose)", boxShadow: "var(--shadow-lg)" }}>
            <Heart className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold" style={{ color: "var(--text)" }}>情绪树洞 🌱</h1>
            <p className="text-sm mt-0.5" style={{ color: "var(--text-muted)" }}>这里没有人评判你——小暖会安静地听你说</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-6">
          <Card style={{ borderColor: "var(--rose-light)" }}>
            <CardHeader className="pb-3" style={{ background: "var(--rose-light)" }}>
              <CardTitle className="flex items-center gap-2 text-lg" style={{ color: "var(--rose)" }}>
                <Sparkles className="h-5 w-5" style={{ color: "var(--amber)" }} /> 此刻心情
              </CardTitle>
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>点一下，小暖就会来陪你聊天 🌱</p>
            </CardHeader>
            <CardContent className="pt-5">
              <div className="grid grid-cols-5 gap-2.5">
                {QUICK_EMOTIONS.map(({ emoji, label }) => {
                  const isActive = currentEmotion?.label === label && messages.length > 0
                  return (
                    <button key={label} onClick={() => handleQuickMood(label, emoji)}
                      className={`group relative flex flex-col items-center gap-1 rounded-2xl p-3 transition-all duration-200 bg-gradient-to-b ${emotionGradBg(label)} shadow-sm ${
                        isActive ? "ring-2 ring-offset-2 scale-105 shadow-lg" : "hover:scale-105 hover:shadow-md active:scale-95"
                      }`}
                      style={{ "--tw-ring-color": "var(--rose)" } as React.CSSProperties}>
                      <span className="text-3xl leading-none transition-transform group-hover:scale-110">{emoji}</span>
                      <span className="text-[11px] font-semibold" style={{ color: "var(--text)" }}>{label}</span>
                    </button>
                  )
                })}
              </div>

              <div className="mt-4">
                <button onClick={() => setShowCustom(!showCustom)}
                  className="flex items-center justify-center gap-2 w-full rounded-xl border-2 border-dashed px-4 py-2 text-sm transition-colors"
                  style={{ borderColor: "var(--rose-light)", color: "var(--text-muted)" }}>
                  {showCustom ? "收起" : "+ 添加自定义心情"}
                </button>
                {showCustom && (
                  <div className="mt-3 flex items-center gap-2 flex-wrap">
                    <select value={customEmoji} onChange={(e) => setCustomEmoji(e.target.value)}
                      className="rounded-xl border px-3 py-2 text-lg" style={{ borderColor: "var(--border)", background: "var(--bg-card)" }}>
                      {EMOJI_OPTIONS.map((e) => <option key={e} value={e}>{e}</option>)}
                    </select>
                    <input placeholder="心情名称" className="flex-1 min-w-[100px] rounded-xl border px-3 py-2 text-sm" style={{ borderColor: "var(--border)", background: "var(--bg-card)" }}
                      value={customLabel} onChange={(e) => setCustomLabel(e.target.value)} maxLength={10} />
                    <button onClick={() => { if (!customLabel.trim()) return; setCustomEmotions([...customEmotions, { emoji: customEmoji, label: customLabel.trim() }]); saveCustomEmotions([...customEmotions, { emoji: customEmoji, label: customLabel.trim() }]); setCustomLabel(""); setShowCustom(false) }}
                      disabled={!customLabel.trim()} className="rounded-xl px-4 py-2 text-sm text-white transition-colors disabled:opacity-50" style={{ background: "var(--rose)" }}>添加</button>
                  </div>
                )}
                {customEmotions.length > 0 && (
                  <div className="mt-3 grid grid-cols-5 gap-2">
                    {customEmotions.map(({ emoji, label }) => (
                      <button key={label} onClick={() => handleQuickMood(label, emoji)}
                        className="flex flex-col items-center gap-1 rounded-2xl p-2 text-white hover:scale-105 transition-all shadow-sm" style={{ background: "var(--slate)" }}>
                        <span className="text-2xl">{emoji}</span><span className="text-[10px] font-medium">{label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card style={{ borderColor: "var(--rose-light)" }}>
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base" style={{ color: "var(--text)" }}><Clock className="h-4 w-4" style={{ color: "var(--rose)" }} /> 最近心情</CardTitle></CardHeader>
            <CardContent>
              {loadingHistory ? <div className="flex items-center justify-center py-6"><Loader2 className="h-5 w-5 animate-spin" style={{ color: "var(--rose)" }} /></div>
              : recentEmotions.length === 0 ? <div className="flex flex-col items-center rounded-xl border-2 border-dashed py-6" style={{ borderColor: "var(--rose-light)" }}><Heart className="mb-2 h-6 w-6" style={{ color: "var(--rose-light)" }} /><p className="text-sm" style={{ color: "var(--text-light)" }}>点击上面的心情开始</p></div>
              : <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                  {recentEmotions.map((item) => (
                    <button key={item.id} onClick={() => setViewingEmotion(item)}
                      className="w-full text-left flex items-center gap-3 rounded-xl p-2.5 transition-colors group cursor-pointer hover:bg-[var(--rose-light)]" style={{ background: "var(--bg-soft)" }}>
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-base shadow-sm" style={{ background: "var(--bg-card)" }}>{item.emoji || "💖"}</span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2"><span className="text-sm font-medium" style={{ color: "var(--text)" }}>{item.emotion}</span>
                          <Badge variant="secondary" className="text-[10px]">{timeAgo(item.createdAt)}</Badge>
                        </div>
                        {item.note && <p className="mt-0.5 truncate text-xs" style={{ color: "var(--text-light)" }}>{item.note}</p>}
                      </div>
                      <button onClick={(e) => { e.stopPropagation(); handleDelete(item.id) }} disabled={deleting === item.id}
                        className="p-1 rounded-full opacity-0 group-hover:opacity-100 hover:bg-red-50 transition-all shrink-0"
                        title="删除">
                        <Trash2 className="h-3.5 w-3.5" style={{ color: "var(--terracotta)" }} />
                      </button>
                    </button>
                  ))}
                </div>}
            </CardContent>
          </Card>

          <Card style={{ borderColor: "var(--amber-light)", background: "var(--amber-light)" }}>
            <CardContent className="flex items-center gap-3 py-4">
              <Sparkles className="h-5 w-5 shrink-0" style={{ color: "var(--amber)" }} />
              <div><p className="text-xs font-medium" style={{ color: "var(--text)" }}>今天记录了 {recentEmotions.length} 次心情</p><p className="text-[10px]" style={{ color: "var(--text-muted)" }}>小暖记得每一次</p></div>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-7">
          <Card className="h-[calc(100vh-12rem)] flex flex-col" style={{ borderColor: "var(--rose-light)" }}>
            <div className="shrink-0 border-b px-5 py-3 flex items-center gap-3" style={{ background: "var(--rose-light)", borderColor: "var(--rose-light)" }}>
              <div className="flex h-9 w-9 items-center justify-center rounded-full text-white text-sm shadow-md" style={{ background: "var(--rose)" }}>🌱</div>
              <div><h3 className="text-sm font-semibold" style={{ color: "var(--text)" }}>{currentEmotion ? `小暖 / ${currentEmotion.emoji} ${currentEmotion.label}` : "小暖的树洞"}</h3>
                <p className="text-[10px]" style={{ color: "var(--text-muted)" }}>{currentEmotion ? "我会认真听你说的每一句话" : "选一个心情，小暖就会出来陪你"}</p></div>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              {messages.length === 0 && !currentEmotion && (
                <div className="flex flex-col items-center justify-center h-full text-center">
                  <div className="text-5xl mb-4 opacity-50">🌱</div>
                  <p className="text-base font-medium" style={{ color: "var(--text-muted)" }}>树洞已经准备好了</p>
                  <p className="text-sm mt-1" style={{ color: "var(--text-light)" }}>点一个心情，小暖就会出现</p>
                </div>
              )}
              {messages.map((msg, i) => (
                <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    msg.role === "user" ? "text-white rounded-br-md" : "rounded-bl-md shadow-sm"}`}
                    style={msg.role === "user" ? { background: "var(--rose)" } : { background: "var(--bg-card)", border: "1px solid var(--rose-light)", color: "var(--text)" }}>
                    {msg.role === "companion" && <span className="text-xs font-medium block mb-1" style={{ color: "var(--rose)" }}>🌱 小暖</span>}
                    <div className="whitespace-pre-wrap">{msg.content}</div>
                  </div>
                </div>
              ))}
              {sending && <div className="flex justify-start"><div className="rounded-2xl rounded-bl-md px-4 py-2.5 text-sm shadow-sm" style={{ background: "var(--bg-card)", border: "1px solid var(--rose-light)", color: "var(--text-muted)" }}><span className="inline-flex items-center gap-1">🌱 小暖<span className="animate-pulse">正在听...</span></span></div></div>}
              <div ref={chatEndRef} />
            </div>
            <div className="shrink-0 border-t p-4" style={{ borderColor: "var(--rose-light)", background: "var(--bg-card)" }}>
              {!currentEmotion ? <p className="text-center text-xs" style={{ color: "var(--text-light)" }}>选一个上面的心情，小暖就会出现 🌱</p>
              : <div className="flex gap-2">
                  <input value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={handleKeyDown}
                    placeholder="跟小暖说说你的心事..." disabled={sending}
                    className="flex-1 rounded-2xl border px-4 py-2.5 text-sm outline-none transition-all disabled:opacity-50"
                    style={{ borderColor: "var(--rose-light)", background: "var(--bg-soft)", color: "var(--text)" }} />
                  <button onClick={handleSend} disabled={sending || !chatInput.trim()}
                    className="rounded-2xl text-white px-4 py-2.5 transition-all shadow-md flex items-center gap-1.5 disabled:opacity-40"
                    style={{ background: "var(--rose)" }}>
                    <Send className="w-4 h-4" />
                  </button>
                </div>}
            </div>
          </Card>
        </div>
      </div>

      {/* Emotion detail popup */}
      {viewingEmotion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm p-4" onClick={() => setViewingEmotion(null)}>
          <div className="w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden" style={{ background: "var(--bg-card)" }}
            onClick={(e) => e.stopPropagation()}>
            <div className="p-5 text-center" style={{ background: "var(--rose-light)" }}>
              <span className="text-5xl">{viewingEmotion.emoji || "💖"}</span>
              <h2 className="text-xl font-bold mt-2" style={{ color: "var(--text)" }}>{viewingEmotion.emotion}</h2>
              <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>{viewingEmotion.createdAt?.split("T")[0]} · {timeAgo(viewingEmotion.createdAt)}</p>
            </div>
            <div className="p-5">
              {viewingEmotion.note ? (
                <p className="text-sm leading-relaxed" style={{ color: "var(--text)" }}>{viewingEmotion.note}</p>
              ) : (
                <p className="text-sm text-center" style={{ color: "var(--text-light)" }}>没有备注内容</p>
              )}
              <div className="flex gap-2 mt-4">
                <button onClick={() => {
                  setViewingEmotion(null)
                  setCurrentEmotion({ emoji: viewingEmotion.emoji || "💖", label: viewingEmotion.emotion })
                }}
                  className="flex-1 rounded-xl px-4 py-2 text-sm font-medium transition-colors" style={{ background: "var(--rose)", color: "white" }}>
                  和小暖聊聊这个心情
                </button>
                <button onClick={() => setViewingEmotion(null)}
                  className="rounded-xl px-4 py-2 text-sm transition-colors" style={{ border: "1px solid var(--border-light)", color: "var(--text-muted)" }}>
                  关闭
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
