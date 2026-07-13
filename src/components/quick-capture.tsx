"use client"

import { useState, useRef, useEffect } from "react"
import { Loader2, Check, X, Sparkles, TreePine, Waves } from "lucide-react"

type Category = "reading" | "reflection" | "emotion" | "video" | "idea"

const CATEGORY_META: Record<Category, { label: string; emoji: string; color: string; bg: string }> = {
  reading:    { label: "阅读笔记", emoji: "📖", color: "text-[var(--sage-dark)]", bg: "bg-[var(--sage-light)] border-[var(--sage)]" },
  reflection: { label: "思考记录", emoji: "🤔", color: "text-[var(--lavender)]", bg: "bg-[var(--lavender-light)] border-[var(--lavender)]" },
  emotion:    { label: "情绪记录", emoji: "💗", color: "text-[var(--rose)]", bg: "bg-[var(--rose-light)] border-[var(--rose)]" },
  video:      { label: "视频笔记", emoji: "🎬", color: "text-[var(--slate)]", bg: "bg-[var(--slate-light)] border-[var(--slate)]" },
  idea:       { label: "灵感想法", emoji: "💡", color: "text-[var(--amber)]", bg: "bg-[var(--amber-light)] border-[var(--amber)]" },
}

const QUICK_TIPS = [
  "粘贴微信读书划线、视频台词、或者你此刻的想法",
  "会自动分类——书摘、思考、情绪、灵感都行",
  "支持：书的金句 | 刷到的观点 | 突然的灵感",
]

// Pine tree SVG in Morandi sage
function PineTreeIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} fill="none">
      {/* Trunk */}
      <rect x="21" y="30" width="6" height="10" rx="2" fill="var(--terracotta)" opacity="0.6" />
      {/* Bottom layer */}
      <polygon points="24,8 8,28 16,28 10,38 38,38 32,28 40,28" fill="var(--sage-dark)" opacity="0.9" />
      {/* Middle layer */}
      <polygon points="24,14 14,28 20,28 16,36 32,36 28,28 34,28" fill="var(--sage)" opacity="0.8" />
      {/* Top layer */}
      <polygon points="24,20 18,30 22,30 20,36 28,36 26,30 30,30" fill="var(--sage-light)" opacity="0.9" />
    </svg>
  )
}

export function QuickCapture() {
  const [open, setOpen] = useState(false)
  const [qcPos, setQcPos] = useState({ x: 16, y: 0 })
  const [dragging, setDragging] = useState(false)
  const qcRef = useRef<HTMLDivElement | null>(null)
  const qcDrag = useRef({ on: false, ox: 0, oy: 0, moved: false })
  const [content, setContent] = useState("")
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState<{ type: Category; title: string } | null>(null)
  const [tipIdx, setTipIdx] = useState(0)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (!open) return
    const t = setInterval(() => setTipIdx((i) => (i + 1) % QUICK_TIPS.length), 4000)
    return () => clearInterval(t)
  }, [open])

  useEffect(() => {
    if (open) setTimeout(() => textareaRef.current?.focus(), 100)
  }, [open])

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === "k") {
        e.preventDefault(); setOpen((o) => !o)
      }
      if (e.key === "Escape" && open) {
        setOpen(false); setResult(null); setContent("")
      }
    }
    window.addEventListener("keydown", handler)
    return () => window.removeEventListener("keydown", handler)
  }, [open])

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- 初始化位置需读取 localStorage，SSR 期不可用，必须 effect 内 setState */
    const saved = localStorage.getItem('ys-qc-pos')
    if (saved) {
      try {
        const pos = JSON.parse(saved)
        // 如果保存的位置在左侧（与侧边栏重叠），重置到右下角
        if (pos.x < 60) {
          const newPos = { x: window.innerWidth - 80, y: window.innerHeight - 80 }
          setQcPos(newPos)
          localStorage.setItem('ys-qc-pos', JSON.stringify(newPos))
        } else {
          setQcPos(pos)
        }
      } catch {
        setQcPos({ x: window.innerWidth - 80, y: window.innerHeight - 80 })
      }
    }
    else { setQcPos({ x: window.innerWidth - 80, y: window.innerHeight - 80 }) }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [])

  useEffect(() => {
    const el = qcRef.current; if (!el) return
    const onDown = (e: MouseEvent) => {
      if (e.button !== 0) return
      // 允许从按钮本身开始拖动，通过 moved 标志区分拖动和点击
      qcDrag.current = { on: true, ox: e.clientX, oy: e.clientY, moved: false }
    }
    const onMove = (e: MouseEvent) => {
      if (!qcDrag.current.on) return
      const dx = e.clientX - qcDrag.current.ox; const dy = e.clientY - qcDrag.current.oy
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        if (!qcDrag.current.moved) { qcDrag.current.moved = true; setDragging(true) }
      }
      if (qcDrag.current.moved) {
        setQcPos(prev => {
          const nx = Math.max(0, Math.min(window.innerWidth - 48, prev.x + dx))
          const ny = Math.max(0, Math.min(window.innerHeight - 48, prev.y + dy))
          return { x: nx, y: ny }
        })
        qcDrag.current.ox = e.clientX; qcDrag.current.oy = e.clientY
      }
    }
    const onUp = () => {
      if (qcDrag.current.on) {
        qcDrag.current.on = false
        setDragging(false)
        if (qcDrag.current.moved) {
          setQcPos((prev) => { try { localStorage.setItem('ys-qc-pos', JSON.stringify(prev)) } catch {}; return prev })
        }
      }
    }
    el.addEventListener('mousedown', onDown); window.addEventListener('mousemove', onMove); window.addEventListener('mouseup', onUp)
    return () => { el.removeEventListener('mousedown', onDown); window.removeEventListener('mousemove', onMove); window.removeEventListener('mouseup', onUp) }
  }, [])

  const handleSubmit = async () => {
    if (!content.trim() || saving) return
    setSaving(true); setResult(null)
    try {
      const res = await fetch("/api/quick-capture", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content: content.trim() }) })
      const json = await res.json()
      if (json.success) { setResult({ type: json.type, title: json.title }); setContent("") }
    } catch {} finally { setSaving(false) }
  }

  const handleClose = () => { setOpen(false); setResult(null); setContent("") }

  return (
    <>
      {/* 浮标按钮 - 圆形外环米白色 + 中间松树 */}
      <div ref={qcRef} className="fixed z-40" style={{ left: qcPos.x + 'px', top: qcPos.y + 'px', cursor: dragging ? 'grabbing' : 'grab' }}>
        <button
          onClick={() => { if (!qcDrag.current.moved) setOpen(true) }}
          className="relative flex items-center justify-center rounded-full transition-all duration-300 hover:scale-110 active:scale-95 group"
          title="随手记 (Ctrl+Shift+K) - 可拖动到任意位置"
        >
          {/* 外环 - 米白色 */}
          <div className="absolute inset-0 rounded-full" style={{
            width: "52px", height: "52px", left: "-6px", top: "-6px",
            background: "var(--bg-card)", border: "2px solid var(--border-light)",
            boxShadow: "0 2px 16px rgba(0,0,0,0.06), 0 0 0 4px var(--bg-page)"
          }} />
          {/* 内圆 - 森林渐变 */}
          <div className="relative w-10 h-10 rounded-full flex items-center justify-center"
            style={{ background: "linear-gradient(135deg, var(--sage-dark), var(--sage))", boxShadow: "0 2px 8px rgba(90,122,96,0.3)" }}>
            <TreePine className="h-5 w-5 text-white" />
          </div>
          {/* hover 光晕 */}
          <div className="absolute inset-0 rounded-full opacity-0 group-hover:opacity-20 transition-opacity"
            style={{ width: "52px", height: "52px", left: "-6px", top: "-6px", background: "radial-gradient(circle, var(--sage), transparent)" }} />
        </button>
      </div>

      {/* 快捷键提示 */}
      <div className="fixed hidden md:block pointer-events-none z-40" style={{ left: qcPos.x + 56 + 'px', top: qcPos.y + 8 + 'px' }}>
        <span className="text-[10px] text-[var(--text-light)] bg-[var(--bg-card)]/70 px-2 py-0.5 rounded-full border border-[var(--border-light)]">Ctrl+Shift+K</span>
      </div>

      {/* 遮罩 */}
      {open && <div className="fixed inset-0 z-50 backdrop-blur-sm" style={{ background: "rgba(58,53,48,0.25)" }} onClick={handleClose} />}

      {/* 弹窗 - 森林流水莫兰迪唯美风 */}
      {open && (
        <div className="fixed left-1/2 top-1/4 z-50 w-full max-w-lg -translate-x-1/2 -translate-y-1/4">
          <div className="mx-4 rounded-3xl shadow-2xl overflow-hidden" style={{ background: "var(--bg-card)", border: "1px solid var(--sage-light)" }}>

            {/* 顶部森林装饰条 */}
            <div className="relative h-20 overflow-hidden" style={{ background: "linear-gradient(180deg, var(--sage-dark) 0%, var(--sage) 60%, var(--sage-light) 100%)" }}>
              {/* 装饰树影 */}
              <div className="absolute -left-4 -top-2 opacity-20"><PineTreeIcon className="w-20 h-20" /></div>
              <div className="absolute right-0 -top-4 opacity-15"><PineTreeIcon className="w-16 h-16" /></div>
              <div className="absolute right-12 -top-1 opacity-10"><PineTreeIcon className="w-14 h-14" /></div>
              {/* 流水波纹 */}
              <div className="absolute bottom-0 left-0 right-0 h-6" style={{ background: "linear-gradient(180deg, transparent, var(--bg-card))" }} />
              <div className="absolute bottom-0 left-0 right-0 flex justify-center gap-8 opacity-30">
                {[0, 1, 2].map(i => (
                  <div key={i} className="animate-pulse" style={{ animationDelay: `${i * 0.7}s` }}>
                    <Waves className="h-4 w-4 text-white" />
                  </div>
                ))}
              </div>
              {/* 标题 */}
              <div className="absolute bottom-3 left-5 flex items-center gap-2">
                <TreePine className="h-4 w-4 text-white/80" />
                <span className="text-sm font-semibold text-white tracking-wide">林间随笔</span>
                <Sparkles className="h-3 w-3 text-white/60" />
              </div>
              <button onClick={handleClose} className="absolute top-3 right-3 w-7 h-7 rounded-full flex items-center justify-center bg-white/15 hover:bg-white/25 text-white/80 transition-colors">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* 输入区 */}
            <div className="p-5" style={{ background: "var(--bg-card)" }}>
              {/* 提示标签 */}
              <div className="flex items-center gap-1.5 mb-3">
                <span className="text-[10px] px-2 py-0.5 rounded-full animate-pulse"
                  style={{ background: "var(--sage-light)", color: "var(--sage-dark)" }}>{QUICK_TIPS[tipIdx]}</span>
              </div>

              {/* 输入框 - 溪流风格 */}
              <div className="relative">
                <textarea
                  ref={textareaRef}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder={"📝 在这里写下你此刻的想法...\n\n🍃 像是把思绪放进林间溪流，让它自然流淌..."}
                  className="w-full min-h-[140px] resize-none rounded-2xl p-4 text-sm outline-none transition-all duration-500 placeholder:text-[var(--text-light)]"
                  style={{
                    background: "linear-gradient(180deg, var(--sage-light) 0%, var(--bg-soft) 30%, var(--bg-card) 100%)",
                    border: "1px solid var(--sage-light)",
                    color: "var(--text)",
                    boxShadow: "inset 0 2px 12px rgba(154,171,160,0.08)"
                  }}
                  onKeyDown={(e) => { if ((e.metaKey || e.ctrlKey) && e.key === "Enter") handleSubmit() }}
                />
                {/* 底部小溪装饰 */}
                <div className="absolute bottom-3 right-4 flex items-center gap-1.5 opacity-25">
                  <div className="w-12 h-[2px] rounded-full" style={{ background: "var(--sage)" }} />
                  <div className="w-6 h-[2px] rounded-full" style={{ background: "var(--sage)" }} />
                  <div className="w-3 h-[2px] rounded-full" style={{ background: "var(--sage)" }} />
                </div>
              </div>

              {/* 底部操作栏 */}
              <div className="mt-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TreePine className="h-3.5 w-3.5" style={{ color: "var(--sage)" }} />
                  <span className="text-[10px]" style={{ color: "var(--text-light)" }}>林间识：书摘 · 思考 · 情绪 · 灵感</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] hidden sm:block" style={{ color: "var(--text-light)" }}>⌘+⏎</span>
                  <button onClick={handleSubmit} disabled={saving || !content.trim()}
                    className="flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-medium text-white transition-all hover:opacity-90 disabled:opacity-40 shadow-md"
                    style={{ background: "linear-gradient(135deg, var(--sage-dark), var(--sage))" }}>
                    {saving ? <><Loader2 className="h-3 w-3 animate-spin" /> 流入...</>
                    : <><Sparkles className="h-3 w-3" /> 记录</>}
                  </button>
                </div>
              </div>
            </div>

            {/* 结果展示 */}
            {result && (
              <div className="mx-5 mb-5 rounded-2xl p-4 border animate-in slide-in-from-top-3 fade-in"
                style={{ background: "linear-gradient(135deg, var(--sage-light), var(--bg-soft))", borderColor: "var(--sage)" }}>
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 rounded-full flex items-center justify-center" style={{ background: "var(--sage-dark)" }}>
                    <Check className="h-3 w-3 text-white" />
                  </div>
                  <span className="text-xs font-medium" style={{ color: "var(--sage-dark)" }}>已归入{CATEGORY_META[result.type].label}</span>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${CATEGORY_META[result.type].bg} ${CATEGORY_META[result.type].color}`}>
                    {CATEGORY_META[result.type].emoji} {CATEGORY_META[result.type].label}
                  </span>
                  <span className="text-xs truncate flex-1" style={{ color: "var(--text-muted)" }}>{result.title}</span>
                  <a href={result.type === "reading" ? "/reading" : result.type === "reflection" ? "/reflections" : result.type === "emotion" ? "/emotions" : result.type === "video" ? "/videos" : "/inspiration"}
                    className="text-xs px-2 py-0.5 rounded-full transition-colors hover:opacity-80"
                    style={{ background: "var(--sage-dark)", color: "white" }}>
                    查看 →
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}
