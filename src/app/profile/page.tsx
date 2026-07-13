"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  User, Flame, BookOpen, Hash, Heart, Sparkles, TrendingUp,
  Clock, ChevronRight, Star, Trophy, Zap, Palette, Gift,
  Leaf, Sun, Moon, Coffee, Feather, Compass, ArrowRight,
  Video, Brain, PenLine, FlaskConical, Library, Tag,
  LayoutGrid, GraduationCap, Search, Edit3, X, Check,
} from "lucide-react"
import { getUserProfile, saveUserProfile, type UserProfile } from "@/lib/store"

interface Stats {
  total: number
  todayCount: number
  thisMonth: number
  categories: number
  days: number
  topTopics: [string, number][]
  topEmotions: [string, number][]
  contentTypes: [string, number][]
  recentNotes: { id: string; date: string; summary: string; preview: string; topics: string[]; emotions: string[] }[]
}

function getStreak(notes: Stats["recentNotes"]): number {
  if (notes.length === 0) return 0
  const dates = [...new Set(notes.map((n) => n.date.split("T")[0]))].sort((a, b) => b.localeCompare(a))
  let streak = 0
  const today = new Date().toISOString().split("T")[0]
  const checkDate = new Date(today)
  for (const d of dates) {
    const expected = checkDate.toISOString().split("T")[0]
    if (d === expected) {
      streak++
      checkDate.setDate(checkDate.getDate() - 1)
    } else if (streak === 0) {
      checkDate.setDate(checkDate.getDate() - 1)
      const e2 = checkDate.toISOString().split("T")[0]
      if (d === e2) {
        streak++
        checkDate.setDate(checkDate.getDate() - 1)
      } else break
    } else break
  }
  return streak
}

function getBadge(total: number, streak: number): { icon: string; label: string; desc: string } {
  if (total >= 100) return { icon: "🌳", label: "参天大树", desc: "你已长成自己的森林" }
  if (total >= 50) return { icon: "🌲", label: "深林漫步者", desc: "在知识的森林中从容行走" }
  if (total >= 20) return { icon: "🌿", label: "阅读达人", desc: "阅读已成生活习惯" }
  if (total >= 10) return { icon: "🌱", label: "萌芽读者", desc: "嫩芽破土，向阳生长" }
  if (streak >= 3) return { icon: "☘️", label: "三连耕读者", desc: "连续三天，你真棒" }
  return { icon: "📓", label: "初心读者", desc: "一切从第一页开始" }
}

const quickLinks = [
  { href: "/reading", label: "阅读", icon: BookOpen, color: "var(--teal)" },
  { href: "/reflections", label: "思考", icon: Brain, color: "var(--indigo)" },
  { href: "/emotions", label: "情绪", icon: Heart, color: "var(--rose)" },
  { href: "/videos", label: "视频", icon: Video, color: "var(--lavender)" },
  { href: "/inspiration", label: "灵感", icon: Zap, color: "var(--amber)" },
]

export default function ProfilePage() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchHistory, setSearchHistory] = useState<string[]>([])
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [editForm, setEditForm] = useState<UserProfile>({
    name: "",
    avatar: "",
    bio: "",
    email: "",
  })

  useEffect(() => {
    fetch("/api/stats")
      .then((r) => r.json())
      .then((d) => { if (d.success) setStats(d.data) })
      .finally(() => setLoading(false))

    try {
      const raw = JSON.parse(localStorage.getItem("search-history") || "[]")
      setSearchHistory(raw)
    } catch {}

    const profile = getUserProfile()
    setUserProfile(profile)
    setEditForm(profile)
  }, [])

  const streak = stats ? getStreak(stats.recentNotes) : 0
  const badge = getBadge(stats?.total || 0, streak)

  const handleStartEdit = () => {
    if (userProfile) {
      setEditForm(userProfile)
      setIsEditing(true)
    }
  }

  const handleSaveEdit = () => {
    const trimmedName = editForm.name.trim()
    const newProfile = {
      ...editForm,
      name: trimmedName || "匿名读者",
      avatar: (editForm.avatar.trim() || (trimmedName ? trimmedName[0] : "R")).toUpperCase(),
    }
    saveUserProfile(newProfile)
    setUserProfile(newProfile)
    setIsEditing(false)
  }

  const handleCancelEdit = () => {
    if (userProfile) {
      setEditForm(userProfile)
    }
    setIsEditing(false)
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center" style={{ background: "var(--bg-page)" }}>
        <div className="text-center">
          <div className="relative mx-auto w-16 h-16">
            <div className="absolute inset-0 rounded-full animate-spin" style={{
              background: "linear-gradient(to right, var(--sage), var(--rose), var(--terracotta))",
              clipPath: "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)",
            }} />
            <div className="absolute inset-0 flex items-center justify-center">
              <Sparkles className="h-6 w-6 text-white" />
            </div>
          </div>
          <p className="mt-4 text-sm" style={{ color: "var(--text-muted)" }}>加载中...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen" style={{ background: "var(--bg-page)" }}>
      <div className="p-6 md:p-8 max-w-6xl mx-auto">
        {/* 页面标题 */}
        <div className="mb-8">
          <div className="flex items-end gap-4">
            <div className="relative">
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center shadow-lg" style={{
                background: "linear-gradient(135deg, var(--olive) 0%, var(--sage-dark) 100%)",
              }}>
                <Feather className="h-6 w-6 text-white" />
              </div>
            </div>
            <div className="pb-1">
              <p className="text-[11px] tracking-[0.25em] uppercase mb-1" style={{ color: "var(--text-light)" }}>
                成长档案 / Profile
              </p>
              <h1 className="text-3xl md:text-4xl font-serif font-bold tracking-tight" style={{ color: "var(--text)" }}>
                你的阅读手账
              </h1>
            </div>
          </div>
          <p className="mt-2 text-sm" style={{ color: "var(--text-muted)" }}>
            每一次翻开书页，都是与自己的对话
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* 左侧栏 */}
          <div className="lg:col-span-4 space-y-6">
            {/* 个人卡片 */}
            <Card className="overflow-hidden border-0 shadow-lg">
              <div className="h-28 relative" style={{
                background: "linear-gradient(120deg, var(--sage) 0%, var(--olive-light) 50%, var(--amber-light) 100%)",
              }}>
                <div className="absolute top-4 right-4">
                  <Sun className="h-6 w-6" style={{ color: "rgba(255,255,255,0.6)" }} />
                </div>
                <div className="absolute bottom-0 left-0 right-0">
                  <svg viewBox="0 0 400 50" className="w-full" preserveAspectRatio="none">
                    <path d="M0 50 L0 30 Q50 20 100 35 Q150 50 200 25 Q250 5 300 30 Q350 45 400 20 L400 50 Z" fill="var(--bg-card)" />
                  </svg>
                </div>
              </div>
              <CardContent className="pt-0 pb-6">
                <div className="-mt-10 mb-3 flex justify-center relative">
                  <div className="relative">
                    <div className="w-20 h-20 rounded-full border-4 flex items-center justify-center text-white text-2xl font-serif font-bold shadow-lg" style={{
                      background: "linear-gradient(135deg, var(--olive-dark) 0%, var(--sage-dark) 100%)",
                      borderColor: "var(--bg-card)",
                    }}>
                      {isEditing ? (
                        <Input
                          value={editForm.avatar}
                          onChange={(e) => setEditForm({ ...editForm, avatar: e.target.value.slice(0, 2) })}
                          className="w-12 h-10 text-center text-lg font-serif font-bold bg-transparent border-0 p-0"
                          maxLength={2}
                          style={{ color: "white" }}
                        />
                      ) : (
                        userProfile?.avatar || "M"
                      )}
                    </div>
                    <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full flex items-center justify-center text-sm shadow-md" style={{ background: "var(--amber-light)" }}>
                      {badge.icon}
                    </div>
                  </div>
                </div>

                {isEditing ? (
                  <div className="space-y-3 px-2">
                    <div>
                      <label className="text-[10px] font-medium block mb-1" style={{ color: "var(--text-light)" }}>昵称</label>
                      <Input
                        value={editForm.name}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        className="text-sm text-center"
                        placeholder="你的名字"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-medium block mb-1" style={{ color: "var(--text-light)" }}>个人简介</label>
                      <Textarea
                        value={editForm.bio}
                        onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })}
                        className="text-xs min-h-[60px] resize-none"
                        placeholder="一句话介绍自己"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-medium block mb-1" style={{ color: "var(--text-light)" }}>邮箱（可选）</label>
                      <Input
                        type="email"
                        value={editForm.email}
                        onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                        className="text-xs"
                        placeholder="your@email.com"
                      />
                    </div>
                    <div className="flex gap-2 pt-1">
                      <Button onClick={handleSaveEdit} size="sm" className="flex-1 gap-1" style={{ background: "var(--sage-dark)" }}>
                        <Check className="h-3.5 w-3.5" /> 保存
                      </Button>
                      <Button onClick={handleCancelEdit} variant="outline" size="sm" className="flex-1 gap-1">
                        <X className="h-3.5 w-3.5" /> 取消
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="text-center">
                    <h2 className="text-lg font-serif font-bold tracking-wide" style={{ color: "var(--text)" }}>
                      {userProfile?.name || "Maggie"}
                    </h2>
                    <p className="text-[11px] mt-0.5 mb-2" style={{ color: "var(--text-muted)" }}>
                      {userProfile?.bio || badge.desc}
                    </p>
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-medium mb-3" style={{
                      background: "var(--sage-light)",
                      color: "var(--sage-dark)",
                    }}>
                      <span>{badge.icon}</span>
                      <span>{badge.label}</span>
                    </div>
                    <button
                      onClick={handleStartEdit}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all hover:opacity-80"
                      style={{ background: "var(--bg-soft)", color: "var(--sage-dark)" }}
                    >
                      <Edit3 className="h-3.5 w-3.5" /> 编辑资料
                    </button>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* 连续阅读卡片 */}
            <Card className="border-0 shadow-md">
              <CardContent className="pt-6 pb-5">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[11px] font-medium tracking-wider uppercase" style={{ color: "var(--text-light)" }}>
                    连续阅读
                  </span>
                  <Flame className="h-4 w-4" style={{ color: "var(--terracotta)" }} />
                </div>
                <div className="flex items-end gap-1 mb-2">
                  <span className="text-4xl font-serif font-bold" style={{ color: "var(--terracotta)" }}>
                    {streak}
                  </span>
                  <span className="text-sm mb-1.5" style={{ color: "var(--text-muted)" }}>天</span>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
                  {streak >= 30
                    ? "你已经把阅读刻进生活里了 🌟"
                    : streak >= 14
                      ? "两周连读，习惯正在养成 ✨"
                      : streak >= 7
                        ? "一周了！继续保持 🌿"
                        : streak >= 3
                          ? "三连读，不错的开始 🌱"
                          : "今天翻开一本书吧 📖"}
                </p>
                <div className="flex gap-1.5 mt-4">
                  {[...Array(7)].map((_, i) => (
                    <div key={i} className="flex-1 h-1.5 rounded-full" style={{
                      background: i < streak ? "var(--terracotta)" : "var(--border-light)",
                      opacity: i < streak ? 1 : 0.5,
                    }} />
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* 内容类型 */}
            {stats && stats.contentTypes.length > 0 && (
              <Card className="border-0 shadow-md">
                <CardContent className="pt-5 pb-5">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: "var(--sage-light)" }}>
                      <Palette className="h-3.5 w-3.5" style={{ color: "var(--sage-dark)" }} />
                    </div>
                    <span className="text-sm font-medium" style={{ color: "var(--text)" }}>内容类型</span>
                  </div>
                  <div className="space-y-3">
                    {stats.contentTypes.map(([type, count]) => {
                      const maxCount = Math.max(...stats.contentTypes.map(([, c]) => c))
                      return (
                        <div key={type}>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-xs" style={{ color: "var(--text-muted)" }}>{type}</span>
                            <span className="text-xs font-medium" style={{ color: "var(--sage-dark)" }}>{count}</span>
                          </div>
                          <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ background: "var(--bg-soft)" }}>
                            <div
                              className="h-full rounded-full transition-all duration-1000"
                              style={{
                                width: `${Math.min(100, (count / maxCount) * 100)}%`,
                                background: "linear-gradient(to right, var(--sage), var(--olive))",
                              }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 下一个徽章 */}
            <Card className="border-0 shadow-md" style={{ background: "linear-gradient(135deg, var(--amber-light) 0%, var(--rose-light) 100%)" }}>
              <CardContent className="pt-5 pb-5 text-center">
                <Trophy className="mx-auto h-5 w-5 mb-2" style={{ color: "var(--amber-dark)" }} />
                <p className="text-xs font-medium" style={{ color: "var(--text)" }}>下一个里程碑</p>
                <p className="text-[11px] mt-1 leading-relaxed" style={{ color: "var(--text-muted)" }}>
                  {stats && stats.total < 10
                    ? `再记录 ${10 - stats.total} 条，解锁「萌芽读者」🌱`
                    : stats && stats.total < 20
                      ? `再记录 ${20 - stats.total} 条，解锁「阅读达人」🌿`
                      : stats && stats.total < 50
                        ? `再记录 ${50 - stats.total} 条，解锁「深林漫步者」🌲`
                        : stats && stats.total < 100
                          ? `再记录 ${100 - stats.total} 条，解锁「参天大树」🌳`
                          : "你已经是参天大树啦！🌳"}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* 右侧内容区 */}
          <div className="lg:col-span-8 space-y-6">
            {/* 统计卡片 */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { label: "总记录", value: stats?.total || 0, color: "var(--sage-dark)" },
                { label: "本月新增", value: stats?.thisMonth || 0, color: "var(--olive)" },
                { label: "内容类型", value: stats?.categories || 0, color: "var(--lavender)" },
                { label: "覆盖天数", value: stats?.days || 0, color: "var(--amber)" },
              ].map((s, i) => (
                <div key={i} className="p-4 rounded-xl" style={{ background: "var(--bg-card)" }}>
                  <div className="text-2xl font-serif font-bold" style={{ color: s.color }}>{s.value}</div>
                  <div className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>{s.label}</div>
                </div>
              ))}
            </div>

            {/* 快捷入口 */}
            <Card className="border-0 shadow-md">
              <CardContent className="pt-5 pb-5">
                <div className="flex items-center gap-2 mb-4">
                  <Sparkles className="h-4 w-4" style={{ color: "var(--amber)" }} />
                  <span className="text-sm font-medium" style={{ color: "var(--text)" }}>快捷入口</span>
                </div>
                <div className="grid grid-cols-5 gap-3">
                  {quickLinks.map((item) => {
                    const Icon = item.icon
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className="flex flex-col items-center justify-center p-3 rounded-xl transition-all hover:scale-105 hover:shadow-md cursor-pointer no-underline"
                        style={{ background: "var(--bg-soft)" }}
                      >
                        <div className="w-10 h-10 rounded-full flex items-center justify-center mb-2" style={{
                          background: `color-mix(in srgb, ${item.color} 12%, transparent)`,
                        }}>
                          <Icon className="h-5 w-5" style={{ color: item.color }} />
                        </div>
                        <span className="text-xs font-medium" style={{ color: "var(--text)" }}>
                          {item.label}
                        </span>
                      </Link>
                    )
                  })}
                </div>
              </CardContent>
            </Card>

            {/* 热门主题 */}
            {stats && stats.topTopics.length > 0 && (
              <Card className="border-0 shadow-md">
                <CardContent className="pt-5 pb-5">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: "var(--olive-light)" }}>
                      <Zap className="h-3.5 w-3.5" style={{ color: "var(--olive-dark)" }} />
                    </div>
                    <span className="text-sm font-semibold" style={{ color: "var(--text)" }}>热门主题</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {stats.topTopics.map(([topic, count]) => (
                      <Badge key={topic} className="text-xs font-normal px-3 py-1" style={{
                        background: "var(--sage-light)",
                        color: "var(--sage-dark)",
                      }}>
                        {topic}
                        <span className="ml-1.5 text-[10px] opacity-50">×{count}</span>
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 情绪光谱 */}
            {stats && stats.topEmotions.length > 0 && (
              <Card className="border-0 shadow-md">
                <CardContent className="pt-5 pb-5">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: "var(--rose-light)" }}>
                      <Heart className="h-3.5 w-3.5" style={{ color: "var(--rose)" }} />
                    </div>
                    <span className="text-sm font-semibold" style={{ color: "var(--text)" }}>情绪光谱</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {stats.topEmotions.map(([emotion, count]) => {
                      const emojiMap: Record<string, string> = {
                        "震撼": "😯", "释然": "🌿", "悲伤": "💧", "沉思": "🔭",
                        "平静": "🍃", "感动": "💖", "好奇": "🔍", "共鸣": "🪭",
                        "敬畏": "✨", "欢乐": "☀️",
                      }
                      const colorMap: Record<string, { bg: string; text: string }> = {
                        "震撼": { bg: "var(--terracotta-light)", text: "var(--terracotta)" },
                        "释然": { bg: "var(--sage-light)", text: "var(--sage-dark)" },
                        "悲伤": { bg: "var(--lavender-light)", text: "var(--lavender)" },
                        "沉思": { bg: "var(--slate-light)", text: "var(--slate)" },
                        "平静": { bg: "var(--sage-light)", text: "var(--sage)" },
                        "感动": { bg: "var(--rose-light)", text: "var(--rose)" },
                        "好奇": { bg: "var(--amber-light)", text: "var(--amber)" },
                        "共鸣": { bg: "var(--rose-light)", text: "var(--rose)" },
                        "敬畏": { bg: "var(--amber-light)", text: "var(--amber)" },
                        "欢乐": { bg: "var(--amber-light)", text: "var(--amber-dark)" },
                      }
                      const colors = colorMap[emotion] || { bg: "var(--bg-soft)", text: "var(--text-muted)" }
                      return (
                        <Badge key={emotion} className="px-3 py-1 text-xs font-normal" style={{
                          background: colors.bg,
                          color: colors.text,
                        }}>
                          {emojiMap[emotion] || "💭"} {emotion}
                          <span className="ml-1.5 text-[10px] opacity-50">×{count}</span>
                        </Badge>
                      )
                    })}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 最近记录 */}
            <Card className="border-0 shadow-md">
              <div className="h-1 w-full" style={{
                background: "linear-gradient(to right, var(--sage), var(--olive), var(--amber), var(--rose))",
              }} />
              <CardContent className="pt-5 pb-5">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg flex items-center justify-center" style={{ background: "var(--amber-light)" }}>
                      <Clock className="h-3.5 w-3.5" style={{ color: "var(--amber-dark)" }} />
                    </div>
                    <span className="text-sm font-semibold" style={{ color: "var(--text)" }}>最近记录</span>
                  </div>
                  <Link href="/reading/views" className="flex items-center gap-1 text-xs no-underline" style={{ color: "var(--text-muted)" }}>
                    查看全部 <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
                {stats && stats.recentNotes.length > 0 ? (
                  <div className="space-y-3">
                    {stats.recentNotes.slice(0, 5).map((note, i) => {
                      const date = note.date.split("T")[0]
                      return (
                        <div
                          key={i}
                          className="group cursor-pointer rounded-xl border p-4 transition-all hover:shadow-md"
                          style={{ borderColor: "var(--border-light)", background: "var(--bg-card)" }}
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 text-[11px] mb-1.5" style={{ color: "var(--text-light)" }}>
                                <span className="inline-block w-1 h-1 rounded-full" style={{ background: "var(--sage)" }} />
                                <span>{date}</span>
                                {note.emotions.length > 0 && (
                                  <>
                                    <span style={{ color: "var(--border)" }}>·</span>
                                    <span style={{ color: "var(--rose)" }}>{note.emotions[0]}</span>
                                  </>
                                )}
                              </div>
                              <p className="text-sm leading-relaxed line-clamp-2" style={{ color: "var(--text)" }}>
                                {note.summary || note.preview || "（暂无摘要）"}
                              </p>
                              {note.topics.length > 0 && (
                                <div className="mt-2 flex flex-wrap gap-1">
                                  {note.topics.slice(0, 3).map((topic) => (
                                    <Badge key={topic} className="text-[10px] font-normal" style={{
                                      background: "var(--bg-soft)",
                                      color: "var(--text-muted)",
                                    }}>
                                      {topic}
                                    </Badge>
                                  ))}
                                </div>
                              )}
                            </div>
                            <ChevronRight
                              className="ml-3 mt-1 h-4 w-4 opacity-0 transition-opacity group-hover:opacity-100 shrink-0"
                              style={{ color: "var(--sage)" }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <div className="py-10 text-center">
                    <div className="text-3xl mb-3">📓</div>
                    <p className="text-sm" style={{ color: "var(--text-light)" }}>还没有记录</p>
                    <p className="text-xs mt-1" style={{ color: "var(--text-light)" }}>从阅读中心开始你的第一条记录吧</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* 搜索足迹 */}
            {searchHistory.length > 0 && (
              <Card className="border-0 shadow-md">
                <CardContent className="pt-5 pb-5">
                  <div className="flex items-center gap-2 mb-4">
                    <Search className="h-4 w-4" style={{ color: "var(--sage)" }} />
                    <span className="text-sm font-medium" style={{ color: "var(--text)" }}>搜索足迹</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {searchHistory.map((query, i) => (
                      <span key={i} className="px-3 py-1 rounded-full text-xs cursor-default" style={{
                        background: "var(--sage-light)",
                        color: "var(--sage-dark)",
                      }}>
                        {query}
                      </span>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 底部寄语 */}
            {stats && stats.total > 0 && (
              <Card className="border-0 shadow-sm" style={{ background: "var(--bg-soft)" }}>
                <CardContent className="py-5 flex items-center gap-4">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "var(--sage-light)" }}>
                    <Leaf className="h-5 w-5" style={{ color: "var(--sage-dark)" }} />
                  </div>
                  <div>
                    <p className="text-sm font-medium" style={{ color: "var(--text)" }}>
                      你已经记录了 {stats.total} 条思考
                    </p>
                    <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                      {stats.total >= 50
                        ? "你的知识森林已经郁郁葱葱 🌳"
                        : stats.total >= 20
                          ? "每一份记录都在悄悄改变你 🌿"
                          : "开始的路总是最难的，继续走下去 🌱"}
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
