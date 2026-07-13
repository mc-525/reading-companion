"use client"

import { useState, useEffect, useCallback, useRef } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Sparkles, Lightbulb, Zap, Link2, RefreshCw, ArrowRight, Heart, Star, Target, Puzzle, Compass, Feather, Flame, TrendingUp, BookOpen, Maximize2, Minimize2, Move } from "lucide-react"
import { readPendingPdfExcerpt, type PendingPdfExcerpt } from "@/lib/pdf-excerpt"

type IdeaNode = {
  id: string
  content: string
  tags: string[]
  emotion: string
  color: string
  size: number
  x: number
  y: number
  connections: string[]
}

interface EmotionAnalysis {
  emotion: string
  emotionDetail: string
  response: string
  bookTitle: string
  bookAuthor: string
  bookReason: string
}

type Connection = {
  from: string
  to: string
  strength: number
}

const IDEA_COLORS = [
  { bg: "#d0ddd0", accent: "#5a7a60", label: "知识" },
  { bg: "#e0d0d4", accent: "#c0a0a8", label: "情感" },
  { bg: "#ddd4e0", accent: "#b8a8c0", label: "创意" },
  { bg: "#e8e0d4", accent: "#c8b890", label: "经验" },
  { bg: "#e0dcd2", accent: "#a0a8a8", label: "思考" },
]

const INITIAL_IDEAS: IdeaNode[] = [
  { id: "1", content: "阅读是一座随身携带的避难所", tags: ["阅读", "生活"], emotion: "平静", color: "#d0ddd0", size: 120, x: 200, y: 150, connections: ["2", "3"] },
  { id: "2", content: "人是为活着本身而活着的", tags: ["生存", "哲学"], emotion: "沉思", color: "#ddd4e0", size: 110, x: 400, y: 200, connections: ["1", "4"] },
  { id: "3", content: "边读边写笔记，记忆留存率提升到70%", tags: ["学习", "方法"], emotion: "好奇", color: "#e8e0d4", size: 100, x: 150, y: 300, connections: ["1", "5"] },
  { id: "4", content: "阅读小说能增强共情能力", tags: ["文学", "心理学"], emotion: "感动", color: "#e0d0d4", size: 105, x: 500, y: 350, connections: ["2", "6"] },
  { id: "5", content: "每天阅读20分钟，一年读完30+本书", tags: ["习惯", "目标"], emotion: "震撼", color: "#e0dcd2", size: 95, x: 300, y: 400, connections: ["3", "6"] },
  { id: "6", content: "知识的价值在于连接与应用", tags: ["智慧", "实践"], emotion: "共鸣", color: "#d0ddd0", size: 115, x: 450, y: 450, connections: ["4", "5"] },
]

const CONNECTION_STYLES: Record<number, { opacity: number; strokeWidth: number; color: string }> = {
  1: { opacity: 0.3, strokeWidth: 1, color: "#9aaba0" },
  2: { opacity: 0.5, strokeWidth: 2, color: "#b8a8c0" },
  3: { opacity: 0.7, strokeWidth: 3, color: "#c0a0a8" },
}

export default function InspirationPage() {
  const [ideas, setIdeas] = useState<IdeaNode[]>(INITIAL_IDEAS)
  const [connections, setConnections] = useState<Connection[]>([])
  const [selectedIdea, setSelectedIdea] = useState<IdeaNode | null>(null)
  const [dragging, setDragging] = useState<string | null>(null)
  const [newIdea, setNewIdea] = useState("")
  const [generating, setGenerating] = useState(false)
  const [emotionAnalysis, setEmotionAnalysis] = useState<EmotionAnalysis | null>(null)
  const [analyzingEmotion, setAnalyzingEmotion] = useState(false)
  const [activeColor, setActiveColor] = useState(IDEA_COLORS[0])
  const [showSpark, setShowSpark] = useState(false)
  const [sparkPosition, setSparkPosition] = useState({ x: 0, y: 0 })
  const [pdfExcerpt, setPdfExcerpt] = useState<PendingPdfExcerpt | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [canvasOffset, setCanvasOffset] = useState({ x: 0, y: 0 })
  const [isPanning, setIsPanning] = useState(false)
  const [panStart, setPanStart] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const canvasRef = useRef<HTMLDivElement>(null)
  const innerCanvasRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const excerpt = readPendingPdfExcerpt()
    if (excerpt) {
      setPdfExcerpt(excerpt)
      setNewIdea(excerpt.text)
    }
  }, [])

  useEffect(() => {
    const conns: Connection[] = []
    ideas.forEach(idea => {
      idea.connections.forEach(targetId => {
        if (!conns.some(c => c.from === targetId && c.to === idea.id)) {
          conns.push({ from: idea.id, to: targetId, strength: Math.floor(Math.random() * 3) + 1 })
        }
      })
    })
    setConnections(conns)
  }, [ideas])

  const getIdeaById = (id: string) => ideas.find(i => i.id === id)

  const handleCanvasMouseDown = useCallback((e: React.MouseEvent) => {
    if (!canvasRef.current || dragging) return
    const rect = canvasRef.current.getBoundingClientRect()
    const x = (e.clientX - rect.left - canvasOffset.x) / zoom
    const y = (e.clientY - rect.top - canvasOffset.y) / zoom

    const clickedIdea = ideas.find(idea => {
      const dx = x - idea.x
      const dy = y - idea.y
      return dx * dx + dy * dy <= (idea.size / 2) * (idea.size / 2)
    })

    if (clickedIdea) {
      setSelectedIdea(clickedIdea)
      setSparkPosition({ x: clickedIdea.x, y: clickedIdea.y })
      setShowSpark(true)
      setTimeout(() => setShowSpark(false), 800)
    } else {
      setSelectedIdea(null)
      setIsPanning(true)
      setPanStart({ x: e.clientX - canvasOffset.x, y: e.clientY - canvasOffset.y })
    }
  }, [ideas, dragging, canvasOffset, zoom])

  const handleCanvasMouseMove = useCallback((e: React.MouseEvent) => {
    if (dragging && !isPanning) {
      if (!canvasRef.current) return
      const rect = canvasRef.current.getBoundingClientRect()
      const x = (e.clientX - rect.left - canvasOffset.x) / zoom
      const y = (e.clientY - rect.top - canvasOffset.y) / zoom

      setIdeas(prev => prev.map(idea =>
        idea.id === dragging ? { ...idea, x, y } : idea
      ))

      if (selectedIdea?.id === dragging) {
        setSelectedIdea(prev => prev ? { ...prev, x, y } : null)
      }
    } else if (isPanning) {
      const newX = e.clientX - panStart.x
      const newY = e.clientY - panStart.y
      setCanvasOffset({ x: newX, y: newY })
    }
  }, [dragging, isPanning, panStart, selectedIdea, canvasOffset, zoom])

  const handleCanvasMouseUp = useCallback(() => {
    setDragging(null)
    setIsPanning(false)
  }, [])

  const handleDragStart = useCallback((e: React.MouseEvent, ideaId: string) => {
    e.stopPropagation()
    setDragging(ideaId)
    setIsPanning(false)
  }, [])

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault()
    const delta = e.deltaY > 0 ? 0.9 : 1.1
    setZoom(prev => Math.max(0.3, Math.min(2.5, prev * delta)))
  }, [])

  const resetView = useCallback(() => {
    setCanvasOffset({ x: 0, y: 0 })
    setZoom(1)
  }, [])

  const addNewIdea = useCallback(async () => {
    if (!newIdea.trim()) return
    
    const newId = String(Date.now())
    const size = Math.floor(Math.random() * 30) + 90
    const idea: IdeaNode = {
      id: newId,
      content: newIdea.trim(),
      tags: ["新想法"],
      emotion: "好奇",
      color: activeColor.bg,
      size,
      x: Math.random() * 500 + 100,
      y: Math.random() * 400 + 100,
      connections: ideas.length > 0 ? [ideas[Math.floor(Math.random() * ideas.length)].id] : [],
    }
    
    setIdeas(prev => [...prev, idea])
    setNewIdea("")
    setSelectedIdea(idea)
    setSparkPosition({ x: idea.x, y: idea.y })
    setShowSpark(true)
    setTimeout(() => setShowSpark(false), 800)

    setAnalyzingEmotion(true)
    setEmotionAnalysis(null)
    try {
      const res = await fetch("/api/emotion-analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: newIdea.trim(), context: "灵感" }),
      })
      const data = await res.json()
      if (data.success && data.data) {
        setEmotionAnalysis(data.data)
        setIdeas(prev => prev.map(i => i.id === newId ? { ...i, emotion: data.data.emotion } : i))
      }
    } catch {} finally { setAnalyzingEmotion(false) }
  }, [newIdea, activeColor, ideas])

  const generateNewConnections = useCallback(async () => {
    if (ideas.length < 2) return
    
    setGenerating(true)
    try {
      await new Promise(resolve => setTimeout(resolve, 1500))
      
      const shuffled = [...ideas].sort(() => Math.random() - 0.5)
      const pairs: { from: string; to: string }[] = []
      
      for (let i = 0; i < Math.min(3, Math.floor(ideas.length / 2)); i++) {
        const from = shuffled[i]
        const to = shuffled[shuffled.length - 1 - i]
        if (from.id !== to.id && !from.connections.includes(to.id)) {
          pairs.push({ from: from.id, to: to.id })
        }
      }
      
      setIdeas(prev => prev.map(idea => {
        const newConnections = pairs
          .filter(p => p.from === idea.id || p.to === idea.id)
          .map(p => p.from === idea.id ? p.to : p.from)
          .filter(c => !idea.connections.includes(c))
        
        return {
          ...idea,
          connections: [...idea.connections, ...newConnections],
        }
      }))
      
      setShowSpark(true)
      setSparkPosition({ x: 350, y: 300 })
      setTimeout(() => setShowSpark(false), 800)
    } finally {
      setGenerating(false)
    }
  }, [ideas])

  const connectIdeas = useCallback((ideaId: string) => {
    if (!selectedIdea || selectedIdea.id === ideaId) return
    
    setIdeas(prev => prev.map(idea => {
      if (idea.id === selectedIdea.id) {
        return {
          ...idea,
          connections: idea.connections.includes(ideaId) 
            ? idea.connections.filter(c => c !== ideaId)
            : [...idea.connections, ideaId],
        }
      }
      if (idea.id === ideaId) {
        return {
          ...idea,
          connections: idea.connections.includes(selectedIdea.id)
            ? idea.connections.filter(c => c !== selectedIdea.id)
            : [...idea.connections, selectedIdea.id],
        }
      }
      return idea
    }))
    
    setSparkPosition({ x: (selectedIdea.x + getIdeaById(ideaId)!.x) / 2, y: (selectedIdea.y + getIdeaById(ideaId)!.y) / 2 })
    setShowSpark(true)
    setTimeout(() => setShowSpark(false), 800)
  }, [selectedIdea])

  const deleteIdea = useCallback((id: string) => {
    if (!confirm("确定要删除这个灵感卡片吗？此操作不可撤销。")) return
    setIdeas(prev => prev.filter(idea => idea.id !== id).map(idea => ({
      ...idea,
      connections: idea.connections.filter(c => c !== id),
    })))
    if (selectedIdea?.id === id) {
      setSelectedIdea(null)
    }
  }, [selectedIdea])

  return (
    <div className="min-h-screen" style={{ background: "var(--bg-page)" }}>
      <div className="max-w-7xl mx-auto p-6 md:p-8">
        <div className="mb-8">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl" style={{ background: "var(--lavender)", boxShadow: "var(--shadow-lg)" }}>
              <Zap className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold" style={{ color: "var(--text)" }}>灵感火花 🔥</h1>
              <p className="text-sm mt-0.5" style={{ color: "var(--text-muted)" }}>让想法自由碰撞，发现意想不到的连接</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-8">
            <Card style={{ borderColor: "var(--lavender-light)", background: "linear-gradient(180deg, var(--lavender-light) 0%, var(--bg-card) 10%)" }}>
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Compass className="h-4 w-4" style={{ color: "var(--lavender)" }} />
                  想法图谱
                  <Badge variant="secondary" className="ml-auto text-xs">{ideas.length} 个想法</Badge>
                  <button
                    onClick={() => setIsFullscreen(true)}
                    className="ml-2 p-1.5 rounded-lg hover:bg-white/50 transition-colors"
                    title="全屏"
                  >
                    <Maximize2 className="h-4 w-4" style={{ color: "var(--text-muted)" }} />
                  </button>
                </CardTitle>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>点击想法查看详情，拖拽移动想法，空白处拖拽移动画布，滚轮缩放</p>
              </CardHeader>
              <CardContent>
                <div
                  ref={canvasRef}
                  className="relative rounded-xl overflow-hidden"
                  style={{
                    height: "500px",
                    background: "radial-gradient(circle at 50% 50%, var(--bg-card) 0%, var(--bg-page) 100%)",
                    border: "1px solid var(--border-light)",
                    cursor: isPanning ? "grabbing" : "grab",
                  }}
                  onMouseDown={handleCanvasMouseDown}
                  onMouseMove={handleCanvasMouseMove}
                  onMouseUp={handleCanvasMouseUp}
                  onMouseLeave={handleCanvasMouseUp}
                  onWheel={handleWheel}
                >
                  <div
                    ref={innerCanvasRef}
                    className="absolute"
                    style={{
                      left: canvasOffset.x,
                      top: canvasOffset.y,
                      transform: `scale(${zoom})`,
                      transformOrigin: "0 0",
                      width: "2000px",
                      height: "1500px",
                    }}
                  >
                    <svg className="absolute inset-0 w-full h-full pointer-events-none">
                      {connections.map((conn, i) => {
                        const from = getIdeaById(conn.from)
                        const to = getIdeaById(conn.to)
                        if (!from || !to) return null
                        const style = CONNECTION_STYLES[conn.strength]
                        return (
                          <line
                            key={i}
                            x1={from.x}
                            y1={from.y}
                            x2={to.x}
                            y2={to.y}
                            stroke={style.color}
                            strokeWidth={style.strokeWidth}
                            strokeOpacity={style.opacity}
                            strokeDasharray={selectedIdea?.id === from.id || selectedIdea?.id === to.id ? "5,5" : "none"}
                            className="transition-all duration-300"
                          />
                        )
                      })}
                    </svg>

                    {ideas.map(idea => (
                      <div
                        key={idea.id}
                        className={`absolute rounded-2xl shadow-md transition-all duration-300 cursor-grab active:cursor-grabbing flex items-center justify-center p-3 text-center select-none
                          ${dragging === idea.id ? "z-20 scale-110 shadow-xl" : ""}
                          ${selectedIdea?.id === idea.id ? "ring-2 ring-offset-2" : ""}
                          ${selectedIdea && idea.connections.includes(selectedIdea.id) ? "ring-1 ring-offset-1 opacity-90" : ""}
                        `}
                        style={{
                          width: idea.size,
                          height: idea.size,
                          left: idea.x - idea.size / 2,
                          top: idea.y - idea.size / 2,
                          background: `linear-gradient(135deg, ${idea.color} 0%, var(--bg-card) 100%)`,
                          border: `1px solid ${idea.color}`,
                          "--tw-ring-color": "var(--lavender)",
                        } as React.CSSProperties}
                        onMouseDown={(e) => handleDragStart(e, idea.id)}
                        onClick={(e) => { e.stopPropagation(); connectIdeas(idea.id) }}
                      >
                        <p className="text-xs font-medium leading-tight" style={{ color: "var(--text)" }}>
                          {idea.content.length > 30 ? idea.content.slice(0, 30) + "..." : idea.content}
                        </p>
                      </div>
                    ))}

                    {showSpark && (
                      <div
                        className="absolute w-12 h-12 rounded-full flex items-center justify-center pointer-events-none"
                        style={{
                          left: sparkPosition.x - 24,
                          top: sparkPosition.y - 24,
                          background: "radial-gradient(circle, var(--amber) 0%, transparent 70%)",
                          animation: "pulse 0.8s ease-out forwards",
                        }}
                      >
                        <Sparkles className="h-6 w-6 text-white" />
                      </div>
                    )}
                  </div>

                  <div className="absolute bottom-4 right-4 flex items-center gap-2 text-[10px]" style={{ color: "var(--text-light)" }}>
                    <div className="flex items-center gap-1">
                      <div className="w-2 h-2 rounded-full" style={{ background: "#9aaba0" }} /> 弱连接
                    </div>
                    <div className="flex items-center gap-1">
                      <div className="w-3 h-3 rounded-full" style={{ background: "#b8a8c0" }} /> 中连接
                    </div>
                    <div className="flex items-center gap-1">
                      <div className="w-4 h-4 rounded-full" style={{ background: "#c0a0a8" }} /> 强连接
                    </div>
                  </div>

                  <div className="absolute top-4 left-4 flex items-center gap-1">
                    <button onClick={() => setZoom(z => Math.min(2.5, z * 1.2))} className="w-7 h-7 rounded-lg bg-white/80 backdrop-blur-sm hover:bg-white flex items-center justify-center shadow-sm" title="放大">
                      <span className="text-sm font-bold" style={{ color: "var(--text)" }}>+</span>
                    </button>
                    <button onClick={() => setZoom(z => Math.max(0.3, z * 0.8))} className="w-7 h-7 rounded-lg bg-white/80 backdrop-blur-sm hover:bg-white flex items-center justify-center shadow-sm" title="缩小">
                      <span className="text-sm font-bold" style={{ color: "var(--text)" }}>−</span>
                    </button>
                    <button onClick={resetView} className="px-2 h-7 rounded-lg bg-white/80 backdrop-blur-sm hover:bg-white flex items-center gap-1 shadow-sm text-[10px]" style={{ color: "var(--text)" }}>
                      <Move className="w-3 h-3" /> 重置
                    </button>
                    <span className="text-[10px] ml-1 px-2 py-1 rounded-lg bg-white/80 backdrop-blur-sm shadow-sm" style={{ color: "var(--text-muted)" }}>
                      {Math.round(zoom * 100)}%
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="col-span-4 space-y-4">
            <Card style={{ borderColor: "var(--lavender-light)" }}>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-sm" style={{ color: "var(--text)" }}>
                  <Feather className="h-4 w-4" style={{ color: "var(--lavender)" }} /> 添加新想法
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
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
                <textarea
                  value={newIdea}
                  onChange={(e) => setNewIdea(e.target.value)}
                  placeholder="写下你的想法、感悟或灵感..."
                  className="w-full min-h-[100px] rounded-xl border px-3 py-2 text-sm resize-none outline-none transition-all"
                  style={{ borderColor: "var(--border-light)", background: "var(--bg-soft)", color: "var(--text)" }}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); addNewIdea() } }}
                />
                <div className="flex items-center gap-2 mb-3">
                  {IDEA_COLORS.map((color) => (
                    <button
                      key={color.label}
                      onClick={() => setActiveColor(color)}
                      className={`w-8 h-8 rounded-full transition-all ${activeColor.label === color.label ? "ring-2 ring-offset-1 scale-110" : "hover:scale-105"}`}
                      style={{
                        background: color.bg,
                        border: `1px solid ${color.accent}`,
                        "--tw-ring-color": color.accent,
                      } as React.CSSProperties}
                      title={color.label}
                    />
                  ))}
                </div>
                <Button
                  onClick={addNewIdea}
                  disabled={!newIdea.trim()}
                  className="w-full gap-2"
                  style={{ background: "var(--lavender)", color: "white" }}
                >
                  <Sparkles className="h-4 w-4" /> 添加想法
                </Button>
              </CardContent>
            </Card>

            {analyzingEmotion && (
              <Card style={{ borderColor: "var(--rose-light)", background: "var(--rose-light)" }}>
                <CardContent className="flex items-center gap-3 py-3">
                  <div className="w-5 h-5 border-2 border-t-transparent rounded-full animate-spin" style={{ borderColor: "var(--rose)", borderTopColor: "transparent" }}></div>
                  <p className="text-xs" style={{ color: "var(--text-muted)" }}>正在分析你的情绪...</p>
                </CardContent>
              </Card>
            )}

            {emotionAnalysis && !analyzingEmotion && (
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
                  <CardHeader><CardTitle className="flex items-center gap-2 text-sm"><BookOpen className="h-4 w-4" style={{ color: "var(--amber)" }} /> 为你推荐</CardTitle></CardHeader>
                  <CardContent>
                    <div className="flex items-start gap-4">
                      <div className="w-14 h-20 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: "linear-gradient(135deg, var(--amber-light), var(--sand-light))" }}>
                        <Sparkles className="h-6 w-6" style={{ color: "var(--amber-dark)" }} />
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

            {selectedIdea && (
              <Card style={{ borderColor: "var(--lavender)", background: "var(--lavender-light)" }}>
                <CardHeader className="pb-2">
                  <CardTitle className="flex items-center justify-between text-sm">
                    <span style={{ color: "var(--text)" }}>
                      <Lightbulb className="h-4 w-4 inline mr-2" style={{ color: "var(--lavender)" }} />
                      想法详情
                    </span>
                    <button
                      onClick={() => deleteIdea(selectedIdea.id)}
                      className="text-xs px-2 py-1 rounded-lg transition-colors"
                      style={{ color: "var(--terracotta)", background: "rgba(192,128,96,0.1)" }}
                    >
                      删除
                    </button>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm leading-relaxed" style={{ color: "var(--text)" }}>
                    {selectedIdea.content}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedIdea.tags.map((tag) => (
                      <Badge key={tag} variant="secondary" className="text-[10px]">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 text-xs" style={{ color: "var(--text-muted)" }}>
                    <Heart className="h-3 w-3" style={{ color: "var(--rose)" }} />
                    <span>情绪：{selectedIdea.emotion}</span>
                  </div>
                  <div className="pt-2 border-t" style={{ borderColor: "var(--border-light)" }}>
                    <p className="text-[10px] font-medium mb-2" style={{ color: "var(--text-muted)" }}>
                      连接的想法 ({selectedIdea.connections.length})
                    </p>
                    <div className="space-y-1.5">
                      {selectedIdea.connections.map(connId => {
                        const connIdea = getIdeaById(connId)
                        if (!connIdea) return null
                        return (
                          <button
                            key={connId}
                            onClick={() => {
                              setSelectedIdea(connIdea)
                              setSparkPosition({ x: connIdea.x, y: connIdea.y })
                              setShowSpark(true)
                              setTimeout(() => setShowSpark(false), 800)
                            }}
                            className="w-full text-left rounded-lg p-2 transition-colors hover:bg-[var(--bg-card)]"
                          >
                            <p className="text-xs line-clamp-2" style={{ color: "var(--text)" }}>
                              {connIdea.content}
                            </p>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            <Card style={{ borderColor: "var(--amber-light)", background: "var(--amber-light)" }}>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2">
                  <Puzzle className="h-4 w-4" style={{ color: "var(--amber)" }} />
                  <span className="text-sm font-medium" style={{ color: "var(--text)" }}>智能连接</span>
                </div>
                <Button
                  onClick={generateNewConnections}
                  disabled={generating || ideas.length < 2}
                  variant="outline"
                  className="w-full gap-2 text-sm"
                  style={{ borderColor: "var(--amber)", color: "var(--amber)" }}
                >
                  {generating ? (
                    <><RefreshCw className="h-4 w-4 animate-spin" /> 正在发现连接...</>
                  ) : (
                    <><Zap className="h-4 w-4" /> 自动建立新连接</>
                  )}
                </Button>
                <p className="text-[10px] leading-relaxed" style={{ color: "var(--text-muted)" }}>
                  AI 将分析你的想法库，发现潜在的关联，激发新的灵感火花。
                </p>
              </CardContent>
            </Card>

            <Card style={{ borderColor: "var(--sage-light)" }}>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-sm" style={{ color: "var(--text)" }}>
                  <TrendingUp className="h-4 w-4" style={{ color: "var(--amber)" }} /> 灵感统计
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span style={{ color: "var(--text-muted)" }}>总想法数</span>
                  <span className="font-bold" style={{ color: "var(--sage-dark)" }}>{ideas.length}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span style={{ color: "var(--text-muted)" }}>总连接数</span>
                  <span className="font-bold" style={{ color: "var(--sage-dark)" }}>{connections.length}</span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span style={{ color: "var(--text-muted)" }}>平均连接度</span>
                  <span className="font-bold" style={{ color: "var(--sage-dark)" }}>
                    {ideas.length > 0 ? (connections.length / ideas.length).toFixed(1) : "0"}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card className="col-span-3 md:col-span-1" style={{ borderColor: "var(--sage-light)" }}>
            <CardContent className="flex items-center gap-3 py-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: "var(--sage-light)" }}>
                <Lightbulb className="h-5 w-5" style={{ color: "var(--sage-dark)" }} />
              </div>
              <div>
                <p className="text-sm font-medium" style={{ color: "var(--text)" }}>知识节点</p>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>记录阅读中获得的新知识</p>
              </div>
            </CardContent>
          </Card>
          <Card className="col-span-3 md:col-span-1" style={{ borderColor: "var(--rose-light)" }}>
            <CardContent className="flex items-center gap-3 py-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: "var(--rose-light)" }}>
                <Heart className="h-5 w-5" style={{ color: "var(--rose)" }} />
              </div>
              <div>
                <p className="text-sm font-medium" style={{ color: "var(--text)" }}>情感节点</p>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>记录阅读时的感受与情绪</p>
              </div>
            </CardContent>
          </Card>
          <Card className="col-span-3 md:col-span-1" style={{ borderColor: "var(--amber-light)" }}>
            <CardContent className="flex items-center gap-3 py-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: "var(--amber-light)" }}>
                <Target className="h-5 w-5" style={{ color: "var(--amber)" }} />
              </div>
              <div>
                <p className="text-sm font-medium" style={{ color: "var(--text)" }}>目标节点</p>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>记录从阅读中获得的行动启示</p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {isFullscreen && (
        <div className="fixed inset-0 z-50 flex flex-col" style={{ background: "var(--bg-page)" }}>
          <div className="flex items-center justify-between px-6 py-3 border-b" style={{ borderColor: "var(--border-light)", background: "var(--bg-card)" }}>
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: "var(--lavender)" }}>
                <Zap className="h-5 w-5 text-white" />
              </div>
              <div>
                <h2 className="text-lg font-bold" style={{ color: "var(--text)" }}>灵感火花</h2>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>{ideas.length} 个想法 · {connections.length} 条连接</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 mr-2">
                <button onClick={() => setZoom(z => Math.min(2.5, z * 1.2))} className="w-8 h-8 rounded-lg hover:bg-gray-100 flex items-center justify-center" title="放大">
                  <span className="text-sm font-bold" style={{ color: "var(--text)" }}>+</span>
                </button>
                <button onClick={() => setZoom(z => Math.max(0.3, z * 0.8))} className="w-8 h-8 rounded-lg hover:bg-gray-100 flex items-center justify-center" title="缩小">
                  <span className="text-sm font-bold" style={{ color: "var(--text)" }}>−</span>
                </button>
                <button onClick={resetView} className="px-3 h-8 rounded-lg hover:bg-gray-100 flex items-center gap-1 text-xs" style={{ color: "var(--text)" }}>
                  <Move className="w-3.5 h-3.5" /> 重置视图
                </button>
                <span className="text-xs ml-1 px-2 py-1 rounded-lg" style={{ color: "var(--text-muted)", background: "var(--bg-soft)" }}>
                  {Math.round(zoom * 100)}%
                </span>
              </div>
              <button
                onClick={() => setIsFullscreen(false)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg hover:bg-gray-100 transition-colors"
                style={{ color: "var(--text)" }}
              >
                <Minimize2 className="h-4 w-4" />
                <span className="text-sm">退出全屏</span>
              </button>
            </div>
          </div>
          <div
            ref={canvasRef}
            className="flex-1 relative overflow-hidden"
            style={{
              background: "radial-gradient(circle at 50% 50%, var(--bg-card) 0%, var(--bg-page) 100%)",
              cursor: isPanning ? "grabbing" : "grab",
            }}
            onMouseDown={handleCanvasMouseDown}
            onMouseMove={handleCanvasMouseMove}
            onMouseUp={handleCanvasMouseUp}
            onMouseLeave={handleCanvasMouseUp}
            onWheel={handleWheel}
          >
            <div
              className="absolute"
              style={{
                left: canvasOffset.x,
                top: canvasOffset.y,
                transform: `scale(${zoom})`,
                transformOrigin: "0 0",
                width: "3000px",
                height: "2000px",
              }}
            >
              <svg className="absolute inset-0 w-full h-full pointer-events-none">
                {connections.map((conn, i) => {
                  const from = getIdeaById(conn.from)
                  const to = getIdeaById(conn.to)
                  if (!from || !to) return null
                  const style = CONNECTION_STYLES[conn.strength]
                  return (
                    <line
                      key={i}
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      stroke={style.color}
                      strokeWidth={style.strokeWidth}
                      strokeOpacity={style.opacity}
                      strokeDasharray={selectedIdea?.id === from.id || selectedIdea?.id === to.id ? "5,5" : "none"}
                      className="transition-all duration-300"
                    />
                  )
                })}
              </svg>

              {ideas.map(idea => (
                <div
                  key={idea.id}
                  className={`absolute rounded-2xl shadow-md transition-all duration-300 cursor-grab active:cursor-grabbing flex items-center justify-center p-3 text-center select-none
                    ${dragging === idea.id ? "z-20 scale-110 shadow-xl" : ""}
                    ${selectedIdea?.id === idea.id ? "ring-2 ring-offset-2" : ""}
                    ${selectedIdea && idea.connections.includes(selectedIdea.id) ? "ring-1 ring-offset-1 opacity-90" : ""}
                  `}
                  style={{
                    width: idea.size,
                    height: idea.size,
                    left: idea.x - idea.size / 2,
                    top: idea.y - idea.size / 2,
                    background: `linear-gradient(135deg, ${idea.color} 0%, var(--bg-card) 100%)`,
                    border: `1px solid ${idea.color}`,
                    "--tw-ring-color": "var(--lavender)",
                  } as React.CSSProperties}
                  onMouseDown={(e) => handleDragStart(e, idea.id)}
                  onClick={(e) => { e.stopPropagation(); connectIdeas(idea.id) }}
                >
                  <p className="text-xs font-medium leading-tight" style={{ color: "var(--text)" }}>
                    {idea.content.length > 30 ? idea.content.slice(0, 30) + "..." : idea.content}
                  </p>
                </div>
              ))}

              {showSpark && (
                <div
                  className="absolute w-12 h-12 rounded-full flex items-center justify-center pointer-events-none"
                  style={{
                    left: sparkPosition.x - 24,
                    top: sparkPosition.y - 24,
                    background: "radial-gradient(circle, var(--amber) 0%, transparent 70%)",
                    animation: "pulse 0.8s ease-out forwards",
                  }}
                >
                  <Sparkles className="h-6 w-6 text-white" />
                </div>
              )}
            </div>

            <div className="absolute bottom-6 right-6 flex items-center gap-3 text-xs px-3 py-2 rounded-xl backdrop-blur-sm" style={{ color: "var(--text-light)", background: "rgba(255,255,255,0.7)" }}>
              <div className="flex items-center gap-1">
                <div className="w-2 h-2 rounded-full" style={{ background: "#9aaba0" }} /> 弱连接
              </div>
              <div className="flex items-center gap-1">
                <div className="w-3 h-3 rounded-full" style={{ background: "#b8a8c0" }} /> 中连接
              </div>
              <div className="flex items-center gap-1">
                <div className="w-4 h-4 rounded-full" style={{ background: "#c0a0a8" }} /> 强连接
              </div>
            </div>

            {selectedIdea && (
              <div className="absolute top-4 right-4 w-72">
                <Card style={{ borderColor: "var(--lavender)", background: "var(--lavender-light)" }}>
                  <CardHeader className="pb-2">
                    <CardTitle className="flex items-center justify-between text-sm">
                      <span style={{ color: "var(--text)" }}>
                        <Lightbulb className="h-4 w-4 inline mr-2" style={{ color: "var(--lavender)" }} />
                        想法详情
                      </span>
                      <button
                        onClick={() => deleteIdea(selectedIdea.id)}
                        className="text-xs px-2 py-1 rounded-lg transition-colors"
                        style={{ color: "var(--terracotta)", background: "rgba(192,128,96,0.1)" }}
                      >
                        删除
                      </button>
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-sm leading-relaxed" style={{ color: "var(--text)" }}>
                      {selectedIdea.content}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedIdea.tags.map((tag) => (
                        <Badge key={tag} variant="secondary" className="text-[10px]">
                          {tag}
                        </Badge>
                      ))}
                    </div>
                    <div className="flex items-center gap-2 text-xs" style={{ color: "var(--text-muted)" }}>
                      <Heart className="h-3 w-3" style={{ color: "var(--rose)" }} />
                      <span>情绪：{selectedIdea.emotion}</span>
                    </div>
                    <div className="pt-2 border-t" style={{ borderColor: "var(--border-light)" }}>
                      <p className="text-[10px] font-medium mb-2" style={{ color: "var(--text-muted)" }}>
                        连接的想法 ({selectedIdea.connections.length})
                      </p>
                      <div className="space-y-1.5 max-h-32 overflow-y-auto">
                        {selectedIdea.connections.map(connId => {
                          const connIdea = getIdeaById(connId)
                          if (!connIdea) return null
                          return (
                            <button
                              key={connId}
                              onClick={() => {
                                setSelectedIdea(connIdea)
                                setSparkPosition({ x: connIdea.x, y: connIdea.y })
                                setShowSpark(true)
                                setTimeout(() => setShowSpark(false), 800)
                              }}
                              className="w-full text-left rounded-lg p-2 transition-colors hover:bg-[var(--bg-card)]"
                            >
                              <p className="text-xs line-clamp-2" style={{ color: "var(--text)" }}>
                                {connIdea.content}
                              </p>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </div>
        </div>
      )}

      <style>{`
        @keyframes pulse {
          0% { transform: scale(0.5); opacity: 1; }
          100% { transform: scale(2); opacity: 0; }
        }
      `}</style>
    </div>
  )
}