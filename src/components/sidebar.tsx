"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  BookOpen, Video, Brain, Heart, FlaskConical, PenLine,
  LayoutDashboard, User, Library, Tag, LayoutGrid,
} from "lucide-react"

const navItems = [
  { href: "/", label: "成长档案", icon: LayoutDashboard },
  { href: "/reading", label: "阅读中心", icon: BookOpen },
  { href: "/reading/views", label: "多维视图", icon: LayoutGrid },
  { href: "/videos", label: "视频中心", icon: Video },
  { href: "/reflections", label: "思考中心", icon: Brain },
  { href: "/emotions", label: "情绪中心", icon: Heart },
  { href: "/research", label: "研究中心", icon: FlaskConical },
  { href: "/writing", label: "写作中心", icon: PenLine },
  { href: "/bookshelf", label: "我的书架", icon: Library },
  { href: "/themes", label: "主题分类", icon: Tag },
]

const bottomItems = [
  { href: "/profile", label: "个人中心", icon: User },
]

export function Sidebar() {
  const pathname = usePathname()

  return (
    <aside style={{
      background: "var(--bg-card)",
      borderRight: "1px solid var(--border)",
    }} className="fixed left-0 top-0 flex h-full w-56 flex-col">
      <div className="flex h-14 items-center px-6" style={{ borderBottom: "1px solid var(--border)" }}>
        <Link href="/" className="flex items-center gap-2 font-semibold" style={{ color: "var(--text)" }}>
          <BookOpen className="h-5 w-5" style={{ color: "var(--sage-dark)" }} />
          <span>Reading and Live</span>
        </Link>
      </div>
      <nav className="flex-1 space-y-0.5 p-3">
        {navItems.map((item) => {
          const Icon = item.icon
          const isActive = pathname === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              style={{
                background: isActive ? "var(--sage-light)" : "transparent",
                color: isActive ? "var(--sage-dark)" : "var(--text-muted)",
                borderRadius: "var(--radius-sm)",
              }}
              className="flex items-center gap-3 px-3 py-2 text-sm font-medium transition-all hover:opacity-80"
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          )
        })}
      </nav>
      <div className="p-3" style={{ borderTop: "1px solid var(--border)" }}>
        {bottomItems.map((item) => {
          const Icon = item.icon
          const isActive = pathname === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              style={{
                background: isActive ? "var(--sage-light)" : "transparent",
                color: isActive ? "var(--sage-dark)" : "var(--text-muted)",
                borderRadius: "var(--radius-sm)",
              }}
              className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:opacity-80"
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          )
        })}
      </div>
    </aside>
  )
}
