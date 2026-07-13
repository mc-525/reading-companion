"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { FlaskConical, Beaker, TestTube, Lightbulb, TrendingUp, ArrowRight, Library } from "lucide-react"
import Link from "next/link"

export default function ResearchPage() {
  const [stats, setStats] = useState({ total: 0, topics: 0 })
  const [topics, setTopics] = useState<{ area: string; notes: number; status: string }[]>([])
  const [recent, setRecent] = useState<any[]>([])

  useEffect(() => {
    // Load stats
    fetch("/api/stats").then(r => r.json()).then(d => {
      if (d.success) setStats({ total: d.data.total || 0, topics: d.data.topTopics?.length || 0 })
    })
    // Load reading records to extract topics and recent items
    fetch("/api/reading/list").then(r => r.json()).then(d => {
      if (d.success && d.data) {
        // Extract topics with counts
        const topicMap: Record<string, number> = {}
        d.data.forEach((item: any) => {
          (item.core_topics || []).forEach((t: string) => {
            topicMap[t] = (topicMap[t] || 0) + 1
          })
        })
        const sorted = Object.entries(topicMap)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 10)
          .map(([area, notes]) => ({ area, notes, status: notes >= 5 ? "深入研究" : notes >= 2 ? "探索中" : "新发现" }))
        setTopics(sorted)
        // Recent records
        setRecent(d.data.slice(0, 15))
      }
    }).catch(() => {})
  }, [])

  return (
    <div className="min-h-screen p-8" style={{ background: "var(--bg-page)" }}>
      <div className="mb-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl shadow-md" style={{ background: "var(--sage-dark)" }}>
            <FlaskConical className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold" style={{ color: "var(--text)" }}>研究中心</h1>
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>追踪你的研究课题、跨领域连接</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-5 gap-6">
        <div className="col-span-3 space-y-6">
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Beaker className="h-4 w-4" style={{ color: "var(--mauve)" }} /> 当前课题（自动从阅读中提取）</CardTitle></CardHeader>
            <CardContent>
              {topics.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <TestTube className="h-8 w-8" style={{ color: "var(--text-light)" }} />
                  <p className="mt-3 text-sm" style={{ color: "var(--text-light)" }}>还没有研究课题</p>
                  <p className="text-xs" style={{ color: "var(--text-light)" }}>去阅读中心分析内容，主题会自动归集到这里</p>
                  <Link href="/reading"><Badge variant="secondary" className="mt-3 cursor-pointer">去阅读中心 →</Badge></Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {topics.map((topic) => (
                    <div key={topic.area} className="flex items-center justify-between rounded-lg border p-4 transition-colors card-sm">
                      <div>
                        <h3 className="font-medium" style={{ color: "var(--text)" }}>{topic.area}</h3>
                        <div className="mt-1 flex items-center gap-3">
                          <Badge variant="secondary">{topic.status}</Badge>
                          <span className="text-xs" style={{ color: "var(--text-light)" }}>{topic.notes} 条关联笔记</span>
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4" style={{ color: "var(--text-light)" }} />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Lightbulb className="h-4 w-4" style={{ color: "var(--amber)" }} /> 跨领域连接</CardTitle></CardHeader>
            <CardContent>
              {topics.length >= 2 ? (
                <div className="space-y-2">
                  {topics.slice(0, 5).map((t, i) => (
                    <div key={i} className="flex items-center gap-2 text-sm" style={{ color: "var(--text)" }}>
                      <span className="w-2 h-2 rounded-full" style={{ background: "var(--mauve)" }} />
                      <span className="font-medium">{t.area}</span>
                      <span style={{ color: "var(--text-light)" }}>↔</span>
                      {topics[i + 1] ? <span className="font-medium">{topics[i + 1].area}</span> : null}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed py-10" style={{ borderColor: "var(--sage-light)" }}>
                  <TrendingUp className="h-8 w-8" style={{ color: "var(--mauve)" }} />
                  <p className="mt-3 text-sm" style={{ color: "var(--text-light)" }}>阅读更多内容，AI 会自动发现跨领域连接</p>
                  <Link href="/reading"><Badge variant="secondary" className="mt-3 cursor-pointer">去阅读中心 →</Badge></Link>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="col-span-2 space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-sm" style={{ color: "var(--text)" }}>研究统计</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between"><span className="text-sm" style={{ color: "var(--text-muted)" }}>阅读分析总数</span><span className="text-lg font-bold" style={{ color: "var(--sage-dark)" }}>{stats.total}</span></div>
              <div className="flex items-center justify-between"><span className="text-sm" style={{ color: "var(--text-muted)" }}>涉及主题</span><span className="text-lg font-bold" style={{ color: "var(--sage-dark)" }}>{topics.length}</span></div>
              <div className="flex items-center justify-between"><span className="text-sm" style={{ color: "var(--text-muted)" }}>课题数</span><span className="text-lg font-bold" style={{ color: "var(--sage-dark)" }}>{topics.length}</span></div>
            </CardContent>
          </Card>

          {/* Recent records list */}
          <Card style={{ borderColor: "var(--border-light)" }}>
            <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-sm" style={{ color: "var(--text)" }}><Library className="h-4 w-4" style={{ color: "var(--mauve)" }} /> 最近分析（{recent.length}）</CardTitle></CardHeader>
            <CardContent className="p-0">
              {recent.length === 0 ? (
                <div className="py-6 text-center text-xs" style={{ color: "var(--text-light)" }}>暂无记录</div>
              ) : (
                <div className="max-h-[400px] overflow-y-auto divide-y" style={{ borderColor: "var(--border-light)" }}>
                  {recent.map((item, i) => (
                    <div key={i} className="p-3">
                      <p className="text-xs font-medium line-clamp-2" style={{ color: "var(--text)" }}>
                        {item.content_summary?.slice(0, 60) || item._meta?.source_text?.slice(0, 60) || "未命名"}
                      </p>
                      <div className="flex items-center gap-2 mt-1.5">
                        <span className="text-[10px]" style={{ color: "var(--text-light)" }}>{item._meta?.created_at?.slice(0, 10)}</span>
                        {item.core_topics?.slice(0, 3).map((t: string, j: number) => (
                          <span key={j} className="text-[9px] px-1.5 py-0.5 rounded-full" style={{ background: "var(--sage-light)", color: "var(--sage-dark)" }}>{t}</span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
