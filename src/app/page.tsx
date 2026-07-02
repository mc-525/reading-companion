"use client"

import { useEffect, useState } from "react"
import { BookOpen, Brain, Heart, FlaskConical, PenLine, Sparkles, ArrowRight, Library, TrendingUp } from "lucide-react"

const modules = [
  { href: "/reading", label: "阅读中心", desc: "记录阅读，AI 提取精华", icon: BookOpen, color: "var(--sage)" },
  { href: "/reading/views", label: "多维视图", desc: "仪表盘、表格、日历、画册", icon: Library, color: "var(--terracotta)" },
  { href: "/reflections", label: "思考中心", desc: "沉淀想法，连接观点", icon: Brain, color: "var(--slate)" },
  { href: "/emotions", label: "情绪中心", desc: "记录情绪，理解自己", icon: Heart, color: "var(--rose)" },
  { href: "/research", label: "研究中心", desc: "管理课题，深入探索", icon: FlaskConical, color: "var(--sage-dark)" },
  { href: "/writing", label: "写作中心", desc: "构建知识体系，输出内容", icon: PenLine, color: "var(--sand)" },
  { href: "/videos", label: "视频中心", desc: "分析视频，提炼观点", icon: Sparkles, color: "var(--slate)" },
]

export default function HomePage() {
  const [stats, setStats] = useState({ total: 0, thisMonth: 0, categories: 0, days: 0 })

  useEffect(() => {
    fetch("/api/reading/list").then(r => r.json()).then(d => {
      if (d.success) {
        setStats({
          total: d.stats.total || 0,
          thisMonth: d.stats.thisMonth || 0,
          categories: Object.keys(d.stats.categories || {}).length || 0,
          days: Object.keys(d.stats.byDate || {}).length || 0,
        })
      }
    }).catch(() => {})
  }, [])

  return (
    <div className="min-h-screen p-6 md:p-10 max-w-6xl mx-auto">
      {/* Hero */}
      <div className="mb-10">
        <div className="flex items-center gap-2 mb-2">
          <span className="h-2 w-2 rounded-full" style={{ background: "var(--sage-dark)" }} />
          <span className="text-[10px] tracking-[0.15em] uppercase" style={{ color: "var(--text-muted)" }}>Reading and Live</span>
        </div>
        <h1 className="text-3xl md:text-4xl font-serif font-bold tracking-tight leading-tight" style={{ color: "var(--text)" }}>
          记录你的<span className="gradient-text">阅读与生活</span>
        </h1>
        <p className="mt-2 text-sm" style={{ color: "var(--text-muted)" }}>
          阅读笔记 · 情绪反思 · AI 分析 · 多维视图
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-8">
        {[
          { label: "总记录", value: stats.total },
          { label: "本月新增", value: stats.thisMonth },
          { label: "分类", value: stats.categories },
          { label: "覆盖天数", value: stats.days },
        ].map((s, i) => (
          <div key={i} className="card-sm p-5">
            <div className="text-2xl font-bold" style={{ color: "var(--sage-dark)" }}>{s.value}</div>
            <div className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Modules */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-8">
        {modules.map((m) => {
          const Icon = m.icon
          return (
            <a key={m.href} href={m.href} className="card-sm p-5 group cursor-pointer block no-underline">
              <div className="w-10 h-10 rounded-full flex items-center justify-center mb-3" style={{ background: `color-mix(in srgb, ${m.color} 12%, transparent)` }}>`
                <Icon className="h-5 w-5" style={{ color: m.color }} />
              </div>
              <h3 className="text-sm font-semibold mb-1" style={{ color: "var(--text)" }}>{m.label}</h3>
              <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>{m.desc}</p>
              <div className="mt-3 flex items-center gap-1 text-[10px] opacity-0 group-hover:opacity-100 transition-opacity" style={{ color: "var(--sage-dark)" }}>
                进入 <ArrowRight className="h-3 w-3" />
              </div>
            </a>
          )
        })}
      </div>

      {/* Bottom section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="card-sm p-6">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="h-4 w-4" style={{ color: "var(--sage)" }} />
            <h3 className="text-sm font-semibold" style={{ color: "var(--text)" }}>最近动态</h3>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>
            开始记录阅读笔记，这里会展示你的活动轨迹和成长趋势。
          </p>
        </div>
        <div className="card-sm p-6">
          <div className="flex items-center gap-2 mb-3">
            <Sparkles className="h-4 w-4" style={{ color: "var(--sage)" }} />
            <h3 className="text-sm font-semibold" style={{ color: "var(--text)" }}>快捷入口</h3>
          </div>
          <div className="flex flex-wrap gap-2">
            {["阅读笔记", "写思考", "记情绪", "看统计"].map((item, i) => (
              <span key={i} className="tag-sage cursor-pointer hover:opacity-80 transition-opacity">{item}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
