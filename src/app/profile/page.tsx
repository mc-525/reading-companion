"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { User, Flame, BookOpen, Hash, Heart, Sparkles, TrendingUp, Clock, ChevronRight, Star, Trophy, Crown, Zap, Palette, Gift } from "lucide-react"

interface Stats {
  total: number; todayCount: number; topTopics: [string, number][]
  topEmotions: [string, number][]; contentTypes: [string, number][]
  recentNotes: { id: string; date: string; summary: string; preview: string; topics: string[]; emotions: string[] }[]
}

const emotionColorMap: Record<string, string> = {
  "震撼": "bg-[var(--terracotta-light)] text-[var(--terracotta)] border-[var(--terracotta-light)]",
  "释然": "bg-[var(--sage-light)] text-[var(--sage-dark)] border-[var(--sage-light)]",
  "悲伤": "bg-[var(--lavender-light)] text-[var(--lavender)] border-[var(--lavender-light)]",
  "沉思": "bg-[var(--slate-light)] text-[var(--slate)] border-[var(--slate-light)]",
  "平静": "bg-[var(--sage-light)] text-[var(--sage)] border-[var(--sage-light)]",
  "感动": "bg-[var(--rose-light)] text-[var(--rose)] border-[var(--rose-light)]",
  "好奇": "bg-[var(--amber-light)] text-[var(--amber)] border-[var(--amber-light)]",
  "共鸣": "bg-[var(--rose-light)] text-[var(--rose)] border-[var(--rose-light)]",
  "敬畏": "bg-[var(--amber-light)] text-[var(--amber)] border-[var(--amber-light)]",
  "欢乐": "bg-[var(--amber-light)] text-[var(--amber)] border-[var(--amber-light)]",
}

function getStreak(notes: Stats["recentNotes"]): number {
  if (notes.length === 0) return 0
  const dates = [...new Set(notes.map((n) => n.date.split("T")[0]))].sort((a, b) => b.localeCompare(a))
  let streak = 0; const today = new Date().toISOString().split("T")[0]; const checkDate = new Date(today)
  for (const d of dates) {
    const expected = checkDate.toISOString().split("T")[0]
    if (d === expected) { streak++; checkDate.setDate(checkDate.getDate() - 1) }
    else if (streak === 0) { checkDate.setDate(checkDate.getDate() - 1); const e2 = checkDate.toISOString().split("T")[0]; if (d === e2) { streak++; checkDate.setDate(checkDate.getDate() - 1) } else break }
    else break
  }
  return streak
}

function getBadge(total: number, streak: number): { icon: string; label: string; color: string } {
  if (total >= 20) return { icon: "🔥", label: "阅读达人", color: "var(--terracotta)" }
  if (total >= 10) return { icon: "⭐", label: "入门读者", color: "var(--amber)" }
  if (streak >= 3) return { icon: "🌱", label: "萌芽", color: "var(--sage)" }
  return { icon: "📋", label: "新手", color: "var(--slate)" }
}

function SparkleDots() {
  return (
    <svg className="absolute -top-4 -right-4 w-20 h-20 opacity-10 pointer-events-none" viewBox="0 0 80 80">
      <circle cx="10" cy="10" r="2" fill="var(--sage)" />
      <circle cx="30" cy="5" r="1.5" fill="var(--rose)" />
      <circle cx="55" cy="15" r="2.5" fill="var(--amber)" />
      <circle cx="70" cy="8" r="1.5" fill="var(--lavender)" />
      <circle cx="20" cy="30" r="1" fill="var(--sage-dark)" />
      <circle cx="65" cy="35" r="2" fill="var(--terracotta)" />
      <circle cx="45" cy="45" r="1.5" fill="var(--slate)" />
    </svg>
  )
}

export default function ProfilePage() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch("/api/stats").then((r) => r.json()).then((d) => { if (d.success) setStats(d.data) }).finally(() => setLoading(false))
  }, [])

  const streak = stats ? getStreak(stats.recentNotes) : 0
  const badge = getBadge(stats?.total || 0, streak)

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center" style={{ background: "var(--bg-page)" }}>
        <div className="text-center">
          <div className="relative mx-auto w-16 h-16">
            <div className="absolute inset-0 rounded-full animate-spin" style={{ background: "linear-gradient(to right, var(--sage), var(--rose), var(--terracotta))", clipPath: "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)" }} />
            <div className="absolute inset-0 flex items-center justify-center"><Sparkles className="h-6 w-6 text-white" /></div>
          </div>
          <p className="mt-4 text-sm" style={{ color: "var(--text-muted)" }}>加载中...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen" style={{ background: "var(--bg-page)" }}>
      <div className="p-8 max-w-7xl mx-auto">
        <div className="mb-8">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl shadow-lg" style={{ background: "var(--sage)" }}>
              <User className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold" style={{ color: "var(--text)" }}>成长档案</h1>
              <p className="text-xs mt-0.5" style={{ color: "var(--text-light)" }}>你的阅读之旅 / 每一份记录都在悄悄改变你</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-6">
          <div className="col-span-1 space-y-6">
            <Card className="overflow-hidden border-0 shadow-xl">
              <div className="h-24 relative" style={{ background: "linear-gradient(135deg, var(--sage), var(--rose)" }}>
                <SparkleDots />
                <div className="absolute -bottom-10 left-1/2 -translate-x-1/2">
                  <div className="w-20 h-20 rounded-full border-4 border-white shadow-lg flex items-center justify-center text-white text-3xl font-bold" style={{ background: "linear-gradient(135deg, var(--sage), var(--rose))" }}>M</div>
                </div>
              </div>
              <CardContent className="pt-12 pb-5 text-center">
                <h2 className="text-lg font-bold" style={{ color: "var(--text)" }}>Maggie</h2>
                <p className="text-xs mb-3" style={{ color: "var(--text-light)" }}>Personal Research OS</p>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-white text-xs font-medium shadow-sm" style={{ background: badge.color }}>
                  <span>{badge.icon}</span> {badge.label}
                </div>
              </CardContent>
            </Card>

            <Card className="overflow-hidden relative" style={{ borderColor: "var(--terracotta-light)", background: "var(--terracotta-light)" }}>
              <SparkleDots />
              <CardContent className="pt-6 text-center">
                <Flame className="mx-auto h-8 w-8" style={{ color: streak > 0 ? "var(--terracotta)" : "var(--text-light)" }} />
                <div className="mt-2"><span className="text-3xl font-bold gradient-text">{streak}</span><span className="ml-1 text-sm" style={{ color: "var(--text-muted)" }}>天连续</span></div>
                <p className="mt-1 text-xs" style={{ color: "var(--text-muted)" }}>{streak >= 30 ? "👑 你是阅读之王！" : streak >= 14 ? "🔥🔥🔥 两周连读！" : streak >= 7 ? "🔥🔥 一周了！" : streak >= 3 ? "🔥 连读中！" : "今天还没阅读，来一条吧 📋"}</p>
                <div className="mt-3 text-2xl">{streak >= 30 ? "👑" : streak >= 14 ? "🔥🔥🔥" : streak >= 7 ? "🔥🔥" : streak >= 3 ? "🔥" : "💪"}</div>
              </CardContent>
            </Card>

            {stats && stats.contentTypes.length > 0 && (
              <Card style={{ borderColor: "var(--sage-light)" }}>
                <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm" style={{ color: "var(--sage-dark)" }}><Palette className="h-4 w-4" style={{ color: "var(--sage)" }} /> 内容类型</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {stats.contentTypes.map(([type, count]) => (
                    <div key={type}>
                      <div className="flex items-center justify-between mb-1"><span className="text-sm" style={{ color: "var(--text-muted)" }}>{type}</span><span className="text-sm font-bold" style={{ color: "var(--sage-dark)" }}>{count}</span></div>
                      <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: "var(--sage-light)" }}><div className="h-full rounded-full transition-all duration-700" style={{ width: `${Math.min(100, (count / Math.max(...stats.contentTypes.map(([,c]) => c)) * 100))}%`, background: "var(--sage)" }} /></div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            <Card style={{ borderColor: "var(--amber-light)", background: "var(--amber-light)" }}>
              <CardContent className="py-4 text-center">
                <Trophy className="mx-auto h-6 w-6 mb-1" style={{ color: "var(--amber)" }} />
                <p className="text-xs font-medium" style={{ color: "var(--text)" }}>下一个徽章</p>
                <p className="text-[10px] mt-0.5" style={{ color: "var(--text-muted)" }}>
                  {stats && stats.total < 10 ? `还差 ${10 - stats.total} 条分析就能升级！` : stats && stats.total < 20 ? `还差 ${20 - stats.total} 条就能成为阅读达人🔥` : stats && stats.total < 50 ? `还差 ${50 - stats.total} 条就能成为深度读者🔭` : "你已经是最强了！🎉"}
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="col-span-3 space-y-6">
            <div className="grid grid-cols-3 gap-4">
              {[
                { label: "总分析数", value: stats?.total || 0, bg: "var(--sage-light)", icon: BookOpen, color: "var(--sage)" },
                { label: "涉及主题", value: stats?.topTopics.length || 0, bg: "var(--rose-light)", icon: Hash, color: "var(--rose)" },
                { label: "今日分析", value: stats?.todayCount || 0, bg: "var(--amber-light)", icon: TrendingUp, color: "var(--amber)" },
              ].map((card, i) => (
                <Card key={i} className="border-0 shadow-lg overflow-hidden relative" style={{ background: card.bg }}>
                  <SparkleDots />
                  <CardContent className="flex items-center gap-4 pt-6">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl shadow-md" style={{ background: card.color }}><card.icon className="h-6 w-6 text-white" /></div>
                    <div><p className="text-2xl font-bold" style={{ color: card.color }}>{card.value}</p><p className="text-xs" style={{ color: "var(--text-light)" }}>{card.label}</p></div>
                  </CardContent>
                </Card>
              ))}
            </div>

            {stats && stats.topTopics.length > 0 && (
              <Card style={{ borderColor: "var(--sage-light)" }}>
                <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm" style={{ color: "var(--sage-dark)" }}><Zap className="h-4 w-4" style={{ color: "var(--sage)" }} /> 热门主题</CardTitle></CardHeader>
                <CardContent><div className="flex flex-wrap gap-2">{stats.topTopics.map(([topic, count]) => <Badge key={topic} variant="default" className="text-xs">{topic}<span className="ml-1.5 text-[10px] opacity-60">x{count}</span></Badge>)}</div></CardContent>
              </Card>
            )}

            {stats && stats.topEmotions.length > 0 && (
              <Card style={{ borderColor: "var(--rose-light)" }}>
                <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm" style={{ color: "var(--rose)" }}><Heart className="h-4 w-4" style={{ color: "var(--rose)" }} /> 情绪光谱</CardTitle></CardHeader>
                <CardContent><div className="flex flex-wrap gap-2">{stats.topEmotions.map(([emotion, count]) => {
                  const emoji: Record<string, string> = { "震撼":"😯","释然":"🌿","悲伤":"💧","沉思":"🔭","平静":"🍃","感动":"💖","好奇":"🔍","共鸣":"🪭","敬畏":"✨","欢乐":"☀️" }
                  return <Badge key={emotion} variant="outline" className={`px-3 py-1 text-xs ${emotionColorMap[emotion] || ""}`}>{emoji[emotion] || "💡"} {emotion}<span className="ml-1.5 text-[10px] opacity-60">x{count}</span></Badge>
                })}</div></CardContent>
              </Card>
            )}

            <Card className="overflow-hidden" style={{ borderColor: "var(--sage-light)" }}>
              <div className="h-1" style={{ background: "linear-gradient(to right, var(--sage), var(--rose))" }} />
              <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm" style={{ color: "var(--sage-dark)" }}><Star className="h-4 w-4" style={{ color: "var(--amber)" }} /> 最近分析</CardTitle></CardHeader>
              <CardContent>
                {stats && stats.recentNotes.length > 0 ? (
                  <div className="space-y-3">
                    {stats.recentNotes.map((note, i) => {
                      const date = note.date.split("T")[0]
                      return (
                        <div key={i} className="group cursor-pointer rounded-xl border p-4 transition-all hover:shadow-md card-sm" style={{ borderColor: "var(--sage-light)" }}>
                          <div className="flex items-start justify-between">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 text-xs mb-1.5" style={{ color: "var(--text-light)" }}><Clock className="h-3 w-3" /><span>{date}</span>{note.emotions.length > 0 && <span style={{ color: "var(--rose)" }}>/ {note.emotions[0]}</span>}</div>
                              <p className="text-sm line-clamp-2 leading-relaxed" style={{ color: "var(--text)" }}>{note.summary || note.preview || "（暂无摘要）"}</p>
                              {note.topics.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{note.topics.map((topic) => <Badge key={topic} variant="secondary" className="text-[10px]">{topic}</Badge>)}</div>}
                            </div>
                            <ChevronRight className="ml-3 mt-1 h-4 w-4 opacity-0 transition-opacity group-hover:opacity-100 shrink-0" style={{ color: "var(--sage)" }} />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <div className="py-10 text-center"><div className="text-4xl mb-3">📋</div><p className="text-sm" style={{ color: "var(--text-light)" }}>还没有分析记录</p><p className="text-xs mt-1" style={{ color: "var(--text-light)" }}>去阅读中心提交一条分析吧</p></div>
                )}
              </CardContent>
            </Card>

            {stats && stats.total > 0 && (
              <Card className="border-0 shadow-md" style={{ background: "var(--bg-soft)" }}>
                <CardContent className="py-5 flex items-center gap-4">
                  <Gift className="h-8 w-8 shrink-0" style={{ color: "var(--sage)" }} />
                  <div><p className="text-sm font-medium" style={{ color: "var(--text)" }}>你已经分析了 {stats.total} 条内容</p><p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>{stats.total >= 10 ? "每一份思考都在构建你的知识体系" : "开始的路总是最难的，坚持下去"}</p></div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
