"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import {
  BookOpen, Brain, Heart, FlaskConical, PenLine, Video,
  GraduationCap, Library, Zap, Tag, ArrowRight,
  Sun, Moon, Sparkles, Sunset, Coffee, CloudSun,
} from "lucide-react"

const modules = [
  { href: "/reading", label: "阅读中心", desc: "记录阅读，AI 提取精华", icon: BookOpen, color: "var(--teal)" },
  { href: "/exam", label: "考试中心", desc: "多门考试并行备考", icon: GraduationCap, color: "var(--olive)" },
  { href: "/videos", label: "视频中心", desc: "分析视频，提炼观点", icon: Video, color: "var(--lavender)" },
  { href: "/reflections", label: "思考中心", desc: "沉淀想法，连接观点", icon: Brain, color: "var(--indigo)" },
  { href: "/emotions", label: "情绪中心", desc: "记录情绪，理解自己", icon: Heart, color: "var(--rose)" },
  { href: "/inspiration", label: "灵感火花", desc: "捕获灵感瞬间", icon: Zap, color: "var(--amber)" },
  { href: "/writing", label: "写作中心", desc: "构建知识体系，输出内容", icon: PenLine, color: "var(--terracotta)" },
  { href: "/research", label: "研究中心", desc: "管理课题，深入探索", icon: FlaskConical, color: "var(--mauve)" },
  { href: "/bookshelf", label: "我的书架", desc: "管理书籍，追踪进度", icon: Library, color: "var(--sienna)" },
  { href: "/themes", label: "主题分类", desc: "创建主题，收集灵感", icon: Tag, color: "var(--slate)" },
]

function getGreeting(hour: number) {
  if (hour >= 5 && hour < 9) return { icon: Sun, text: "早安", subtitle: "清晨的阳光正好，适合翻开一本书", bg: "var(--amber-light)", color: "var(--amber-dark)" }
  if (hour >= 9 && hour < 12) return { icon: CloudSun, text: "上午好", subtitle: "专注的时光，让阅读充实每一天", bg: "var(--amber-light)", color: "var(--amber-dark)" }
  if (hour >= 12 && hour < 14) return { icon: Coffee, text: "午安", subtitle: "午间小憩，读几页书放松一下", bg: "var(--rose-light)", color: "var(--rose)" }
  if (hour >= 14 && hour < 18) return { icon: Sunset, text: "下午好", subtitle: "阳光渐斜，正是思考的好时光", bg: "var(--olive-light)", color: "var(--olive-dark)" }
  if (hour >= 18 && hour < 22) return { icon: Moon, text: "晚上好", subtitle: "夜幕降临，静下心来记录今天", bg: "var(--lavender-light)", color: "var(--lavender)" }
  return { icon: Moon, text: "夜深了", subtitle: "早点休息，明天继续阅读之旅", bg: "var(--slate-light)", color: "var(--slate)" }
}

export default function HomePage() {
  const [stats, setStats] = useState({ total: 0, thisMonth: 0 })
  const [greeting, setGreeting] = useState(() => getGreeting(new Date().getHours()))

  useEffect(() => {
    setGreeting(getGreeting(new Date().getHours()))

    fetch("/api/quick-capture?limit=500").then(r => r.json()).then(d => {
      if (d.success) {
        const items: any[] = d.items || []
        const now = new Date()
        const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`
        let thisMonth = 0
        for (const item of items) {
          const date = (item.createdAt || "").slice(0, 10)
          if (date >= monthStart) thisMonth++
        }
        setStats({ total: items.length, thisMonth })
      }
    }).catch(() => {})
  }, [])

  const GreetingIcon = greeting.icon

  return (
    <div className="min-h-screen" style={{ background: "var(--bg-page)" }}>
      <div className="p-6 md:p-10 max-w-6xl mx-auto">
        {/* 顶部问候 */}
        <div className="mb-10 flex items-start justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: greeting.bg }}>
                <GreetingIcon className="h-5 w-5" style={{ color: greeting.color }} />
              </div>
              <span className="text-lg font-serif font-bold" style={{ color: "var(--text)" }}>
                {greeting.text}
              </span>
            </div>
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>
              {greeting.subtitle}
            </p>
          </div>
          <div className="text-right">
            <div className="text-3xl font-serif font-bold" style={{ color: "var(--text)" }}>
              {stats.total}
            </div>
            <div className="text-xs" style={{ color: "var(--text-muted)" }}>
              总记录 · 本月 +{stats.thisMonth}
            </div>
          </div>
        </div>

        {/* 快捷操作 */}
        <div className="mb-8">
          <h2 className="text-xs font-medium tracking-wider uppercase mb-4" style={{ color: "var(--text-light)" }}>
            快速开始
          </h2>
          <div className="grid grid-cols-3 md:grid-cols-5 gap-3">
            {[
              { href: "/reading", label: "阅读", icon: BookOpen, color: "var(--teal)" },
              { href: "/reflections", label: "思考", icon: Brain, color: "var(--indigo)" },
              { href: "/emotions", label: "情绪", icon: Heart, color: "var(--rose)" },
              { href: "/videos", label: "视频", icon: Video, color: "var(--lavender)" },
              { href: "/inspiration", label: "灵感", icon: Zap, color: "var(--amber)" },
            ].map((item) => {
              const Icon = item.icon
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex flex-col items-center justify-center p-4 rounded-xl transition-all hover:scale-105 hover:shadow-md cursor-pointer no-underline"
                  style={{ background: "var(--bg-card)" }}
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
        </div>

        {/* 功能模块 */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xs font-medium tracking-wider uppercase" style={{ color: "var(--text-light)" }}>
              全部功能
            </h2>
            <Link href="/reading/views" className="flex items-center gap-1 text-xs transition-opacity hover:opacity-80 no-underline" style={{ color: "var(--text-muted)" }}>
              查看全部 <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {modules.map((m) => {
              const Icon = m.icon
              return (
                <Link
                  key={m.href}
                  href={m.href}
                  className="p-4 rounded-xl transition-all hover:shadow-md cursor-pointer block no-underline group"
                  style={{ background: "var(--bg-card)" }}
                >
                  <div className="w-10 h-10 rounded-full flex items-center justify-center mb-3 transition-transform group-hover:scale-110" style={{
                    background: `color-mix(in srgb, ${m.color} 12%, transparent)`,
                  }}>
                    <Icon className="h-5 w-5" style={{ color: m.color }} />
                  </div>
                  <h3 className="text-sm font-medium mb-0.5" style={{ color: "var(--text)" }}>
                    {m.label}
                  </h3>
                  <p className="text-[10px] leading-relaxed" style={{ color: "var(--text-light)" }}>
                    {m.desc}
                  </p>
                </Link>
              )
            })}
          </div>
        </div>

        {/* 底部 */}
        <div className="mt-12 text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full" style={{ background: "var(--bg-soft)" }}>
            <Sparkles className="h-3 w-3" style={{ color: "var(--amber)" }} />
            <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
              在知识的田野中漫步，记录每一次成长
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
