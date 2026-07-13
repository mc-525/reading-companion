"use client"

import { useState, useEffect, useCallback } from "react"
import {
  FileText, Link as LinkIcon, Loader2, Trash2, ExternalLink, Search,
  Globe, ChevronDown, ChevronRight, MessageCircle, History, Save, X,
  Eye, Edit3, RefreshCw, BookOpen, Check, Star, Lightbulb, Brain, Library,
} from "lucide-react"
import { ChatPanel } from "@/components/chat-panel"

interface Blog {
  id: string
  url: string
  title: string
  platform: string
  content?: string
  summary?: string
  content_summary?: string
  mind_map?: string
  createdAt: string
  _meta?: { id?: string }
  core_topics?: string[]
  key_viewpoints?: string[]
  key_quotes?: string[]
  deep_questions?: string[]
  further_reading?: string[]
}

const PLATFORM_COLORS: Record<string, string> = {
  "知乎": "var(--indigo)",
  "微博": "var(--terracotta)",
  "小红书": "var(--rose)",
  "豆瓣": "var(--sage)",
  "微信公众号": "var(--teal)",
  "CSDN": "var(--slate)",
  "掘金": "var(--amber)",
  "博客": "var(--olive)",
}

function getPlatformColor(platform: string) {
  return PLATFORM_COLORS[platform] || PLATFORM_COLORS["博客"]
}

export default function BlogPage() {
  const [blogs, setBlogs] = useState<Blog[]>([])
  const [loading, setLoading] = useState(true)
  const [url, setUrl] = useState("")
  const [note, setNote] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [chatOpen, setChatOpen] = useState<string | null>(null)
  const [chatHistories, setChatHistories] = useState<Record<string, number>>({})
  const [showAllChats, setShowAllChats] = useState<Record<string, boolean>>({})
  const [chatMessages, setChatMessages] = useState<Record<string, any[]>>({})
  const [editingSummary, setEditingSummary] = useState<string | null>(null)
  const [editSummaryText, setEditSummaryText] = useState("")

  useEffect(() => { loadBlogs() }, [])

  const loadBlogs = async () => {
    setLoading(true)
    try {
      const res = await fetch("/api/blogs")
      const json = await res.json()
      if (json.success) {
        setBlogs(json.data || [])
      }
    } catch {} finally { setLoading(false) }
  }

  const openExternalUrl = useCallback((url: string | undefined) => {
    if (!url) {
      setError("暂无原文链接")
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

  const loadChatHistory = async (blogId: string) => {
    try {
      const res = await fetch(`/api/chat-history?recordId=${blogId}`)
      const json = await res.json()
      if (json.success) {
        const data = json.data || []
        setChatHistories(prev => ({ ...prev, [blogId]: data.length }))
        setChatMessages(prev => ({ ...prev, [blogId]: data }))
      }
    } catch {}
  }

  useEffect(() => {
    blogs.forEach(b => loadChatHistory(b.id))
  }, [blogs.length])

  const handleSubmit = async () => {
    if (!url.trim()) {
      setError("请输入链接")
      return
    }
    setSubmitting(true); setError("")
    try {
      const res = await fetch("/api/blogs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim(), note: note.trim() }),
      })
      const json = await res.json()
      if (json.success) {
        await loadBlogs()
        setUrl(""); setNote("")
        if (json.data?.id) setChatOpen(json.data.id)
        // 将识别到的情绪保存到情绪中心
        if (json.data?.emotions_evoked && json.data.emotions_evoked.length > 0) {
          try {
            await fetch("/api/emotion-quick", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                emotion: json.data.emotions_evoked[0],
                intensity: 5,
                note: `博客《${json.data.title || url}》引发的情绪`,
                source: "blog",
              }),
            })
          } catch {}
        }
      } else {
        setError(json.error || "抓取失败")
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "网络错误")
    } finally { setSubmitting(false) }
  }

  const handleDelete = async (id: string) => {
    if (!confirm("删除这篇博客？")) return
    try {
      const res = await fetch(`/api/blogs?id=${id}`, { method: "DELETE" })
      const json = await res.json()
      if (json.success) {
        setBlogs(prev => prev.filter(b => b.id !== id))
      }
    } catch {}
  }

  const handleSaveSummary = async (blogId: string) => {
    try {
      const res = await fetch("/api/quick-capture", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: blogId,
          category: "article",
          patch: { summary: editSummaryText },
        }),
      })
      const json = await res.json()
      if (json.success) {
        setBlogs(prev => prev.map(b => b.id === blogId ? { ...b, summary: editSummaryText } : b))
        setEditingSummary(null)
      }
    } catch {}
  }

  const filtered = blogs.filter(b =>
    !search || b.title.toLowerCase().includes(search.toLowerCase()) || b.platform.includes(search)
  )

  const activeBlog = blogs.find(b => b.id === chatOpen)

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: "var(--lavender)" }}>
          <Globe className="h-5 w-5 text-white" />
        </div>
        <div className="flex-1">
          <h1 className="text-2xl font-bold" style={{ color: "var(--text)" }}>博客收藏</h1>
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>从微信公众号/知乎/小红书/微博等抓取并分析</p>
        </div>
      </div>

      <div className="card-sm p-4">
        <div className="flex items-center gap-2 mb-3">
          <LinkIcon className="h-4 w-4" style={{ color: "var(--text-muted)" }} />
          <span className="text-sm font-medium" style={{ color: "var(--text)" }}>添加博客链接</span>
        </div>
        <div className="space-y-2">
          <div className="flex gap-2">
            <input
              value={url}
              onChange={e => setUrl(e.target.value)}
              placeholder="粘贴文章链接（支持知乎/微博/小红书/微信公众号/豆瓣等）"
              className="flex-1 rounded-lg border px-3 py-2 text-sm outline-none focus:ring-2"
              style={{ borderColor: "var(--border)", background: "var(--bg-soft)", color: "var(--text)" }}
              onKeyDown={e => { if (e.key === "Enter") handleSubmit() }}
            />
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="px-4 py-2 rounded-lg text-sm font-medium text-white transition-all hover:opacity-90 disabled:opacity-50 flex items-center gap-1.5"
              style={{ background: "var(--olive-dark)" }}
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
              {submitting ? "抓取中..." : "抓取分析"}
            </button>
          </div>
          <textarea
            value={note}
            onChange={e => setNote(e.target.value)}
            placeholder="备注（可选）"
            rows={2}
            className="w-full rounded-lg border px-3 py-2 text-sm outline-none resize-none"
            style={{ borderColor: "var(--border)", background: "var(--bg-soft)", color: "var(--text)" }}
          />
          {error && <p className="text-xs" style={{ color: "var(--terracotta)" }}>{error}</p>}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "var(--text-light)" }} />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="搜索博客标题或平台..."
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border text-sm outline-none"
            style={{ borderColor: "var(--border)", background: "var(--bg-card)", color: "var(--text)" }}
          />
        </div>
        <button
          onClick={loadBlogs}
          className="p-1.5 rounded-lg border"
          style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
          title="刷新"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      </div>

      {loading ? (
        <div className="text-center py-12" style={{ color: "var(--text-light)" }}>
          <Loader2 className="h-6 w-6 mx-auto animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 card-sm">
          <BookOpen className="h-8 w-8 mx-auto" style={{ color: "var(--text-light)" }} />
          <p className="mt-2 text-sm" style={{ color: "var(--text-muted)" }}>还没有博客</p>
          <p className="mt-1 text-xs" style={{ color: "var(--text-light)" }}>在上面粘贴链接开始</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(blog => {
            const expanded = expandedId === blog.id
            const chatCount = chatHistories[blog.id] || 0
            const showChats = showAllChats[blog.id] || false
            const isEditing = editingSummary === blog.id
            return (
              <div key={blog.id} className="card-sm overflow-hidden">
                <div className="p-4 cursor-pointer hover:bg-[var(--bg-hover)]/30 transition-colors"
                  onClick={() => setExpandedId(expanded ? null : blog.id)}>
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-xs font-medium text-white"
                      style={{ background: getPlatformColor(blog.platform) }}>
                      {blog.platform.slice(0, 2)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-sm leading-snug" style={{ color: "var(--text)" }}>
                        {blog.title || "(无标题)"}
                      </h3>
                      <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full"
                          style={{ background: "var(--bg-soft)", color: "var(--text-muted)" }}>
                          {blog.platform}
                        </span>
                        <span className="text-[10px]" style={{ color: "var(--text-light)" }}>
                          {new Date(blog.createdAt).toLocaleString("zh-CN")}
                        </span>
                        {chatCount > 0 && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full flex items-center gap-1"
                            style={{ background: "var(--lavender-light)", color: "var(--indigo)" }}>
                            <MessageCircle className="h-2.5 w-2.5" />
                            {chatCount}条追问
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      {expanded ? <ChevronDown className="h-4 w-4" style={{ color: "var(--text-muted)" }} /> : <ChevronRight className="h-4 w-4" style={{ color: "var(--text-muted)" }} />}
                    </div>
                  </div>
                </div>

                {expanded && (
                  <div className="px-4 pb-4 space-y-3" style={{ borderTop: "1px solid var(--border-light)" }}>
                    <div className="pt-3 flex items-center gap-2 flex-wrap">
                      <button
                        onClick={() => setChatOpen(blog.id)}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5"
                        style={{ background: "var(--olive-dark)", color: "white" }}
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        询问 AI
                      </button>
                      <button
                        onClick={() => openExternalUrl(blog.url)}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5"
                        style={{ background: "var(--bg-soft)", color: "var(--text-muted)" }}>
                        <ExternalLink className="h-3.5 w-3.5" /> 原文
                      </button>
                      <button
                        onClick={() => handleDelete(blog.id)}
                        className="px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 ml-auto"
                        style={{ color: "var(--terracotta)", background: "var(--bg-soft)" }}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> 删除
                      </button>
                    </div>

                    {/* 摘要（可编辑） */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[10px] font-medium uppercase tracking-wider" style={{ color: "var(--text-muted)" }}>
                          AI 摘要
                        </span>
                        {!isEditing ? (
                          <button onClick={() => { setEditingSummary(blog.id); setEditSummaryText(blog.summary || blog.content_summary || "") }}
                            className="text-[10px] flex items-center gap-1" style={{ color: "var(--olive)" }}>
                            <Edit3 className="h-3 w-3" /> 编辑
                          </button>
                        ) : (
                          <div className="flex items-center gap-1">
                            <button onClick={() => handleSaveSummary(blog.id)}
                              className="text-[10px] flex items-center gap-1" style={{ color: "var(--olive)" }}>
                              <Check className="h-3 w-3" /> 保存
                            </button>
                            <button onClick={() => setEditingSummary(null)}
                              className="text-[10px] flex items-center gap-1" style={{ color: "var(--text-muted)" }}>
                              <X className="h-3 w-3" /> 取消
                            </button>
                          </div>
                        )}
                      </div>
                      {isEditing ? (
                        <textarea
                          value={editSummaryText}
                          onChange={e => setEditSummaryText(e.target.value)}
                          rows={4}
                          className="w-full rounded-lg border p-2 text-xs leading-relaxed"
                          style={{ borderColor: "var(--border)", background: "var(--bg-card)", color: "var(--text)" }}
                        />
                      ) : (
                        <p className="text-xs leading-relaxed" style={{ color: "var(--text)" }}>
                          {blog.summary || blog.content_summary || "(暂无摘要)"}
                        </p>
                      )}
                    </div>

                    {/* 核心主题 */}
                    {blog.core_topics && blog.core_topics.length > 0 && (
                      <div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <Star className="h-3 w-3" style={{ color: "var(--amber)" }} />
                          <span className="text-[10px] font-medium" style={{ color: "var(--text-muted)" }}>核心主题</span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {blog.core_topics.map((t, i) => (
                            <span key={i} className="text-[9px] px-2 py-0.5 rounded-full"
                              style={{ background: "var(--amber-light)", color: "var(--amber-dark)" }}>
                              {t}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 关键观点 */}
                    {blog.key_viewpoints && blog.key_viewpoints.length > 0 && (
                      <div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <Lightbulb className="h-3 w-3" style={{ color: "var(--olive)" }} />
                          <span className="text-[10px] font-medium" style={{ color: "var(--text-muted)" }}>关键观点</span>
                        </div>
                        <ul className="space-y-1">
                          {blog.key_viewpoints.slice(0, 4).map((v, i) => (
                            <li key={i} className="text-xs" style={{ color: "var(--text)" }}>
                              {i + 1}. {v}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* 金句 */}
                    {blog.key_quotes && blog.key_quotes.length > 0 && (
                      <div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <Star className="h-3 w-3" style={{ color: "var(--rose)" }} />
                          <span className="text-[10px] font-medium" style={{ color: "var(--text-muted)" }}>金句</span>
                        </div>
                        <div className="space-y-1">
                          {blog.key_quotes.slice(0, 3).map((q, i) => (
                            <blockquote key={i} className="text-xs italic border-l-2 pl-2"
                              style={{ borderColor: "var(--rose-light)", color: "var(--text-muted)" }}>
                              {q}
                            </blockquote>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 值得思考 */}
                    {blog.deep_questions && blog.deep_questions.length > 0 && (
                      <div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <Brain className="h-3 w-3" style={{ color: "var(--indigo)" }} />
                          <span className="text-[10px] font-medium" style={{ color: "var(--text-muted)" }}>值得思考</span>
                        </div>
                        <ul className="space-y-1">
                          {blog.deep_questions.slice(0, 3).map((q, i) => (
                            <li key={i} className="text-xs" style={{ color: "var(--text)" }}>
                              {i + 1}. {q}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* 延伸阅读 */}
                    {blog.further_reading && blog.further_reading.length > 0 && (
                      <div>
                        <div className="flex items-center gap-1.5 mb-1.5">
                          <Library className="h-3 w-3" style={{ color: "var(--sage)" }} />
                          <span className="text-[10px] font-medium" style={{ color: "var(--text-muted)" }}>延伸阅读</span>
                        </div>
                        <ul className="space-y-1">
                          {blog.further_reading.slice(0, 3).map((item, i) => (
                            <li key={i} className="text-xs" style={{ color: "var(--text-muted)" }}>
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* 追问记录（可收缩） */}
                    {chatCount > 0 && (
                      <div>
                        <button
                          onClick={() => setShowAllChats(prev => ({ ...prev, [blog.id]: !prev[blog.id] }))}
                          className="w-full flex items-center justify-between p-2 rounded-lg transition-colors hover:opacity-80"
                          style={{ background: "var(--bg-soft)" }}
                        >
                          <span className="text-xs font-medium flex items-center gap-1.5" style={{ color: "var(--text)" }}>
                            <History className="h-3.5 w-3.5" style={{ color: "var(--indigo)" }} />
                            追问记录（{chatCount} 条）
                          </span>
                          {showChats ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                        </button>
                        {showChats && (
                          <div className="mt-2 space-y-2">
                            {(chatMessages[blog.id] || []).slice(-5).map((msg, i) => (
                              <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                                <div className={`max-w-[90%] px-2.5 py-1.5 rounded-xl text-xs ${msg.role === "user" ? "rounded-br-sm" : "rounded-bl-sm"}`}
                                  style={{
                                    background: msg.role === "user" ? "var(--olive-dark)" : "var(--bg-soft)",
                                    color: msg.role === "user" ? "white" : "var(--text)",
                                  }}>
                                  {msg.content?.slice(0, 100)}{msg.content?.length > 100 && "..."}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {chatOpen && activeBlog && (
        <ChatPanel
          title={`关于「${activeBlog.title}」的对话`}
          recordId={activeBlog.id}
          context={{
            type: "blog",
            title: activeBlog.title,
            content: activeBlog.content?.slice(0, 4000),
            summary: activeBlog.summary,
          }}
          initialMessage="读完了这篇内容，想聊点啥？"
          onClose={() => {
            setChatOpen(null)
            loadChatHistory(activeBlog.id)
          }}
        />
      )}
    </div>
  )
}
