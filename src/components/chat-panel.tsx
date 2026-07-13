"use client"

import { useState, useRef, useEffect, useCallback } from "react"
import { Send, X, Loader2, MessageCircle } from "lucide-react"
import { RefText, type RefItem } from "@/components/ref-text"

interface ChatMessage {
  role: "user" | "assistant"
  content: string
  references?: RefItem[]
}

interface ChatPanelProps {
  title?: string
  context?: {
    type: "reading" | "video" | "blog" | "reflection" | "emotion" | "general"
    title?: string
    content?: string
    summary?: string
    analysis?: any
  }
  initialMessage?: string
  recordId?: string
  onClose?: () => void
}

export function ChatPanel({ title = "AI 助手", context, initialMessage, recordId, onClose }: ChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState("")
  const [loading, setLoading] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const abortControllerRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (initialMessage) {
      setMessages([{ role: "assistant", content: initialMessage }])
    }
  }, [initialMessage])

  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
      }
    }
  }, [])

  // Save chat history when recordId is provided
  const saveHistory = useCallback(async (msgs: ChatMessage[]) => {
    if (!recordId || msgs.length === 0) return
    try {
      await fetch("/api/chat-history", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recordId, messages: msgs }),
      })
    } catch { /* silent fail */ }
  }, [recordId])

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const handleSend = async () => {
    if (!input.trim() || loading) return

    const userMessage: ChatMessage = { role: "user", content: input.trim() }
    const newMessages = [...messages, userMessage]
    setMessages(newMessages)
    setInput("")
    setLoading(true)

    try {
      const history = messages.map(m => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      }))

      const controller = new AbortController()
      abortControllerRef.current = controller
      
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          context,
          history,
          question: userMessage.content,
        }),
        signal: controller.signal,
      })

      const data = await res.json()

      let aiMessage: ChatMessage
      if (data.success) {
        aiMessage = {
          role: "assistant",
          content: data.data.reply,
          references: data.data.references || [],
        }
      } else {
        aiMessage = {
          role: "assistant",
          content: "抱歉，我暂时无法回答这个问题。",
        }
      }

      const finalMessages = [...newMessages, aiMessage]
      setMessages(finalMessages)

      // Save Q&A pair to history
      saveHistory([userMessage, aiMessage])
    } catch {
      const errMsg: ChatMessage = {
        role: "assistant",
        content: "网络连接出现问题，请稍后再试。",
      }
      setMessages(prev => [...prev, errMsg])
      saveHistory([userMessage, errMsg])
    } finally {
      setLoading(false)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="flex flex-col h-full" style={{ background: "var(--bg-card)" }}>
      <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: "var(--border)" }}>
        <div className="flex items-center gap-2">
          <MessageCircle className="h-4 w-4" style={{ color: "var(--sage-dark)" }} />
          <span className="text-sm font-medium" style={{ color: "var(--text)" }}>{title}</span>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-black/5 transition-colors"
            style={{ color: "var(--text-muted)" }}
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="w-16 h-16 rounded-full flex items-center justify-center mb-3" style={{ background: "var(--bg-soft)" }}>
              <MessageCircle className="h-8 w-8" style={{ color: "var(--sage-dark)" }} />
            </div>
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>
              有什么想了解的吗？
            </p>
            <p className="text-xs mt-1" style={{ color: "var(--text-light)" }}>
              我可以帮你分析当前内容
            </p>
          </div>
        ) : (
          messages.map((msg, i) => (
            <div key={i} className={`flex gap-2 ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[85%] px-3 py-2 rounded-2xl text-sm leading-relaxed ${
                  msg.role === "user" ? "rounded-br-md" : "rounded-bl-md"
                }`}
                style={{
                  background: msg.role === "user" ? "var(--sage-dark)" : "var(--bg-soft)",
                  color: msg.role === "user" ? "white" : "var(--text)",
                }}
              >
                {msg.role === "assistant" ? (
                  <RefText text={msg.content} references={msg.references} />
                ) : (
                  msg.content
                )}
              </div>
            </div>
          ))
        )}
        {loading && (
          <div className="flex justify-start">
            <div className="px-3 py-2 rounded-2xl rounded-bl-md" style={{ background: "var(--bg-soft)" }}>
              <Loader2 className="h-4 w-4 animate-spin" style={{ color: "var(--text-muted)" }} />
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="border-t p-3" style={{ borderColor: "var(--border)" }}>
        <div className="flex items-end gap-2">
          <textarea
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="输入你的问题..."
            className="flex-1 px-3 py-2 text-sm rounded-xl resize-none outline-none"
            style={{
              background: "var(--bg-soft)",
              color: "var(--text)",
              border: "1px solid var(--border)",
            }}
            rows={2}
          />
          <button
            onClick={handleSend}
            disabled={loading || !input.trim()}
            className="p-2 rounded-xl transition-colors disabled:opacity-50"
            style={{
              background: "var(--sage-dark)",
              color: "white",
            }}
          >
            <Send className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )
}

interface ChatButtonProps {
  onClick: () => void
  className?: string
}

export function ChatButton({ onClick, className }: ChatButtonProps) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-all hover:opacity-80 ${className}`}
      style={{
        background: "var(--sage-dark)",
        color: "white",
      }}
    >
      <MessageCircle className="h-3 w-3" />
      询问 AI
    </button>
  )
}
