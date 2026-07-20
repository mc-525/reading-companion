"use client"

import { useCallback, useEffect, useRef, useState } from "react"

function openExternalUrl(url: string | undefined) {
  if (!url) return
  let finalUrl = url
  if (!/^https?:\/\//i.test(finalUrl)) {
    finalUrl = "https://" + finalUrl
  }
  const newWindow = window.open(finalUrl, "_blank", "noopener,noreferrer")
  if (newWindow) {
    newWindow.opener = null
  }
}
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { MaterialsTab } from "@/components/exam-materials"
import {
  GraduationCap, Target, Clock, BookOpen, ChevronRight, ChevronDown,
  Plus, Trash2, Sparkles, Loader2, Brain, BarChart3, ListChecks, AlertCircle,
  CheckCircle2, XCircle, Edit3, X, CalendarDays, Award, TrendingUp, Zap,
  Layers, NotebookPen, ClipboardCheck, Upload, FileText, HelpCircle,
  Lock, Unlock, Save, Pencil, Palette,
} from "lucide-react"
import {
  getExamData, saveExamData, genId, scheduleNextReview,
  getTodayReviewQuestions, EXAM_TEMPLATES, getMasteryStats, getStudyStats,
  getActiveProject, createProject,
  type ExamData, type ExamProject, type ExamSubject, type ExamChapter,
  type KnowledgePoint, type MasteryLevel, type WrongQuestion,
  type StudySession, type MockExam, type ExamTarget,
  type StudyMaterial, type Highlight, type StudyNote,
} from "@/lib/exam-store"

type TabKey = "tree" | "wrong" | "materials" | "plan" | "stats" | "quiz"

const MASTERY_META: Record<MasteryLevel, { label: string; color: string; bg: string }> = {
  not_started: { label: "未开始", color: "var(--slate)", bg: "var(--slate-light)" },
  learning: { label: "学习中", color: "var(--amber)", bg: "var(--amber-light)" },
  mastered: { label: "已掌握", color: "var(--olive-dark)", bg: "var(--olive-light)" },
  needs_review: { label: "需复习", color: "var(--terracotta)", bg: "var(--terracotta-light)" },
}
const MASTERY_LEVELS: MasteryLevel[] = ["not_started", "learning", "mastered", "needs_review"]
const EXAM_TYPES = Object.keys(EXAM_TEMPLATES)
const SESSION_TYPE_LABELS: Record<StudySession["type"], string> = {
  study: "学习", practice: "练习", review: "复习", mock_exam: "模考",
}
const TABS: { key: TabKey; label: string; icon: typeof Layers }[] = [
  { key: "tree", label: "知识树", icon: Layers },
  { key: "wrong", label: "错题本", icon: NotebookPen },
  { key: "materials", label: "资料学习", icon: BookOpen },
  { key: "quiz", label: "资料抽查", icon: ClipboardCheck },
  { key: "plan", label: "学习计划", icon: Target },
  { key: "stats", label: "统计复盘", icon: BarChart3 },
]

interface PlanPhase { name: string; duration: string; goal: string; tasks: string[]; daily_focus: string }
interface StudyPlan {
  plan_summary: string
  phases: PlanPhase[]
  daily_schedule: { morning: string; afternoon: string; evening: string }
  tips: string[]
}
interface WeaknessAnalysis {
  weakness_summary: string
  priority_subjects: string[]
  suggestions: { area: string; problem: string; action: string }[]
  review_plan: string
}

const selectClass = "h-10 rounded-lg border px-3 text-sm"
const selectStyle = { borderColor: "var(--border)", background: "var(--bg-card)", color: "var(--text)" } as React.CSSProperties

function daysUntil(examDate: string): number {
  return Math.max(0, Math.ceil((new Date(examDate).getTime() - Date.now()) / 86400000))
}

export default function ExamPage() {
  const [data, setData] = useState<ExamData | null>(null)
  const [activeTab, setActiveTab] = useState<TabKey>("tree")
  const [showSetup, setShowSetup] = useState(false)
  const dataRef = useRef<ExamData | null>(null)

  useEffect(() => {
    const load = () => { const d = getExamData(); dataRef.current = d; setData(d) }
    load()
    window.addEventListener("exam-data-updated", load)
    return () => window.removeEventListener("exam-data-updated", load)
  }, [])

  const updateData = useCallback((patch: Partial<ExamData>) => {
    const prev = dataRef.current
    if (!prev) return
    const next = { ...prev, ...patch }
    dataRef.current = next
    saveExamData(next)
    setData(next)
  }, [])

  /** 更新当前激活的考试项目 */
  const updateProject = useCallback((patch: Partial<ExamProject>) => {
    const prev = dataRef.current
    if (!prev || !prev.activeProjectId) return
    const projects = prev.projects.map(p =>
      p.id === prev.activeProjectId ? { ...p, ...patch } : p
    )
    const next = { ...prev, projects }
    dataRef.current = next
    saveExamData(next)
    setData(next)
  }, [])

  /** 添加新考试项目 */
  const handleAddProject = useCallback((target: ExamTarget, subjects: ExamSubject[]) => {
    const prev = dataRef.current
    if (!prev) return
    const project = createProject(target, subjects)
    const next = {
      ...prev,
      projects: [...prev.projects, project],
      activeProjectId: project.id,
    }
    dataRef.current = next
    saveExamData(next)
    setData(next)
    setShowSetup(false)
  }, [])

  /** 切换考试项目 */
  const handleSwitchProject = useCallback((projectId: string) => {
    updateData({ activeProjectId: projectId })
    setActiveTab("tree")
  }, [updateData])

  /** 删除考试项目 */
  const handleDeleteProject = useCallback((projectId: string) => {
    const prev = dataRef.current
    if (!prev) return
    const projects = prev.projects.filter(p => p.id !== projectId)
    const activeProjectId = prev.activeProjectId === projectId
      ? (projects.length > 0 ? projects[0].id : null)
      : prev.activeProjectId
    const next = { projects, activeProjectId }
    dataRef.current = next
    saveExamData(next)
    setData(next)
  }, [])

  if (!data) {
    return (
      <div className="min-h-screen p-8 flex items-center justify-center" style={{ background: "var(--bg-page)" }}>
        <Loader2 className="h-6 w-6 animate-spin" style={{ color: "var(--text-light)" }} />
      </div>
    )
  }

  const activeProject = getActiveProject(data)
  const hasProjects = data.projects.length > 0

  // 没有任何考试项目，或用户点击了"添加考试"
  if (!hasProjects || showSetup) {
    return (
      <SetupView
        isAdding={hasProjects}
        onSave={(target, subjects) => {
          if (hasProjects) {
            handleAddProject(target, subjects)
          } else {
            handleAddProject(target, subjects)
          }
        }}
        onCancel={hasProjects ? () => setShowSetup(false) : undefined}
      />
    )
  }

  if (!activeProject) return null

  return (
    <MainView
      data={data}
      project={activeProject}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      update={updateProject}
      onSwitchProject={handleSwitchProject}
      onAddProject={() => setShowSetup(true)}
      onDeleteProject={handleDeleteProject}
    />
  )
}

// ─── 设置引导 ─────────────────────────────

function SetupView({
  isAdding, onSave, onCancel,
}: {
  isAdding?: boolean
  onSave: (target: ExamTarget, subjects: ExamSubject[]) => void
  onCancel?: () => void
}) {
  const [examType, setExamType] = useState("法考")
  const [examDate, setExamDate] = useState("")
  const [dailyGoal, setDailyGoal] = useState(120)
  const [selected, setSelected] = useState<string[]>([...EXAM_TEMPLATES["法考"]])
  const [custom, setCustom] = useState("")
  const [practiceUrl, setPracticeUrl] = useState("https://www.zhumaquan.com")
  const [practiceLabel, setPracticeLabel] = useState("竹马刷题")

  const template = EXAM_TEMPLATES[examType] || []
  const daysLeft = examDate ? daysUntil(examDate) : 0

  const toggle = (name: string) =>
    setSelected(prev => prev.includes(name) ? prev.filter(s => s !== name) : [...prev, name])
  const addCustom = () => {
    const name = custom.trim()
    if (!name || selected.includes(name)) return
    setSelected(prev => [...prev, name]); setCustom("")
  }
  const handleSave = () => {
    if (!examDate || selected.length === 0) return
    const subjects: ExamSubject[] = selected.map(name => ({ id: genId("subj"), name, chapters: [] }))
    onSave({
      examType, examDate, dailyGoal,
      practiceUrl: practiceUrl.trim() || undefined,
      practiceLabel: practiceLabel.trim() || undefined,
    }, subjects)
  }

  return (
    <div className="min-h-screen p-8" style={{ background: "var(--bg-page)" }}>
      <div className="max-w-2xl mx-auto">
        <div className="mb-8 text-center">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl shadow-md mb-3" style={{ background: "var(--olive-dark)" }}>
            <GraduationCap className="h-7 w-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold" style={{ color: "var(--text)" }}>
            {isAdding ? "添加新考试" : "考试中心"}
          </h1>
          <p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>
            {isAdding ? "为新的考试设置目标，开始并行备考" : "设置你的备考目标，开启高效学习"}
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Target className="h-4 w-4" style={{ color: "var(--olive)" }} /> 设置考试目标</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <label className="block text-sm font-medium mb-2" style={{ color: "var(--text-muted)" }}>考试类型</label>
              <div className="flex flex-wrap gap-2">
                {EXAM_TYPES.map(t => (
                  <button key={t} onClick={() => { setExamType(t); setSelected([...EXAM_TEMPLATES[t]]) }}
                    className="px-4 py-2 rounded-lg text-sm font-medium transition-all"
                    style={examType === t
                      ? { background: "var(--olive-dark)", color: "white" }
                      : { background: "var(--bg-soft)", color: "var(--text-muted)", border: "1px solid var(--border)" }}>
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-2" style={{ color: "var(--text-muted)" }}>考试日期</label>
                <Input type="date" value={examDate} onChange={e => setExamDate(e.target.value)} />
                {examDate && <p className="mt-1 text-xs" style={{ color: "var(--terracotta)" }}>距离考试还有 {daysLeft} 天</p>}
              </div>
              <div>
                <label className="block text-sm font-medium mb-2" style={{ color: "var(--text-muted)" }}>每日学习目标（分钟）</label>
                <Input type="number" min={10} max={960} value={dailyGoal} onChange={e => setDailyGoal(Number(e.target.value) || 0)} />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2" style={{ color: "var(--text-muted)" }}>刷题平台（可选，例：竹马/觉晓/其他）</label>
              <div className="grid grid-cols-2 gap-2">
                <Input placeholder="按钮名称" value={practiceLabel} onChange={e => setPracticeLabel(e.target.value)} />
                <Input placeholder="https://..." value={practiceUrl} onChange={e => setPracticeUrl(e.target.value)} />
              </div>
              <p className="mt-1 text-[10px]" style={{ color: "var(--text-light)" }}>保存后顶部出现按钮，点击直接跳转学习完就能刷题</p>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2" style={{ color: "var(--text-muted)" }}>备考科目</label>
              {template.length > 0 ? (
                <div className="flex flex-wrap gap-2 mb-2">
                  {template.map(name => {
                    const active = selected.includes(name)
                    return (
                      <button key={name} onClick={() => toggle(name)} className="px-3 py-1.5 rounded-lg text-sm transition-all"
                        style={active
                          ? { background: "var(--olive)", color: "white" }
                          : { background: "var(--bg-soft)", color: "var(--text-muted)", border: "1px solid var(--border)" }}>
                        {name}
                      </button>
                    )
                  })}
                </div>
              ) : (
                <p className="text-xs mb-2" style={{ color: "var(--text-light)" }}>自定义考试，请手动添加科目</p>
              )}
              <div className="flex gap-2">
                <Input placeholder="添加自定义科目..." value={custom} onChange={e => setCustom(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addCustom() } }} />
                <Button onClick={addCustom} variant="outline" size="sm"><Plus className="h-4 w-4" /></Button>
              </div>
              {selected.length > 0 && <p className="mt-2 text-xs" style={{ color: "var(--text-light)" }}>已选 {selected.length} 个科目</p>}
            </div>

            <div className="flex gap-2">
              {isAdding && onCancel && (
                <Button variant="outline" onClick={onCancel} className="flex-1">
                  取消
                </Button>
              )}
              <Button onClick={handleSave} disabled={!examDate || selected.length === 0} className="flex-1 gap-2">
                <Sparkles className="h-4 w-4" /> {isAdding ? "添加考试" : "开始备考"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// ─── 主视图 ───────────────────────────────

function MainView({
  data, project, activeTab, onTabChange, update,
  onSwitchProject, onAddProject, onDeleteProject,
}: {
  data: ExamData
  project: ExamProject
  activeTab: TabKey
  onTabChange: (t: TabKey) => void
  update: (patch: Partial<ExamProject>) => void
  onSwitchProject: (id: string) => void
  onAddProject: () => void
  onDeleteProject: (id: string) => void
}) {
  const [showProjectMenu, setShowProjectMenu] = useState(false)
  const target = project.target
  const mastery = getMasteryStats(project.subjects)
  const stats = getStudyStats(project.sessions)
  const daysLeft = daysUntil(target.examDate)
  const projectMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (projectMenuRef.current && !projectMenuRef.current.contains(e.target as Node)) {
        setShowProjectMenu(false)
      }
    }
    document.addEventListener("mousedown", handler)
    return () => document.removeEventListener("mousedown", handler)
  }, [])

  return (
    <div className="min-h-screen p-8" style={{ background: "var(--bg-page)" }}>
      <div className="mb-6">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl shadow-md" style={{ background: "var(--olive-dark)" }}>
              <GraduationCap className="h-6 w-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold" style={{ color: "var(--text)" }}>考试中心</h1>
                {/* 考试切换器 */}
                <div className="relative" ref={projectMenuRef}>
                  <button
                    onClick={() => setShowProjectMenu(!showProjectMenu)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-sm font-medium transition-all"
                    style={{ background: "var(--bg-soft)", border: "1px solid var(--border)", color: "var(--text)" }}
                  >
                    <Badge variant="secondary" className="text-[10px]">{target.examType}</Badge>
                    {data.projects.length > 1 && (
                      <span style={{ color: "var(--text-muted)" }}>({data.projects.length})</span>
                    )}
                    <ChevronDown className="h-3.5 w-3.5" style={{ color: "var(--text-muted)" }} />
                  </button>
                  {showProjectMenu && (
                    <div className="absolute left-0 top-full mt-1 rounded-xl shadow-2xl z-50 min-w-[240px]" style={{
                      background: "var(--bg-card)", border: "1px solid var(--border)", overflow: "hidden",
                    }}>
                      <div className="p-1.5 max-h-[300px] overflow-y-auto">
                        {data.projects.map(p => (
                          <div
                            key={p.id}
                            className="flex items-center gap-2 px-2.5 py-2 rounded-lg cursor-pointer transition-colors hover:opacity-80"
                            style={{
                              background: p.id === project.id ? "var(--olive-light)" : "transparent",
                            }}
                            onClick={() => {
                              if (p.id !== project.id) onSwitchProject(p.id)
                              setShowProjectMenu(false)
                            }}
                          >
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="text-xs font-medium truncate" style={{ color: "var(--text)" }}>{p.target.examType}</span>
                                <span className="text-[10px]" style={{ color: "var(--terracotta)" }}>
                                  {daysUntil(p.target.examDate)}天
                                </span>
                              </div>
                              <p className="text-[10px] truncate" style={{ color: "var(--text-muted)" }}>
                                {p.subjects.length}科目 · {getMasteryStats(p.subjects).total}知识点
                              </p>
                            </div>
                            {data.projects.length > 1 && (
                              <button
                                onClick={(e) => { e.stopPropagation(); onDeleteProject(p.id) }}
                                className="p-1 rounded-full hover:bg-red-50 flex-shrink-0"
                              >
                                <Trash2 className="h-3.5 w-3.5" style={{ color: "var(--terracotta)" }} />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                      <div className="p-1.5" style={{ borderTop: "1px solid var(--border)" }}>
                        <button
                          onClick={() => { onAddProject(); setShowProjectMenu(false) }}
                          className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium transition-colors hover:opacity-80"
                          style={{ color: "var(--olive-dark)" }}
                        >
                          <Plus className="h-4 w-4" /> 添加新考试
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                {target.practiceUrl && (
                  <button
                    onClick={() => openExternalUrl(target.practiceUrl)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-sm font-medium transition-all hover:opacity-80"
                    style={{ background: "var(--amber)", color: "white" }}
                    title="学习完直接刷题"
                  >
                    <Zap className="h-3.5 w-3.5" />
                    {target.practiceLabel || "去刷题"}
                  </button>
                )}
              </div>
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>每日目标 {target.dailyGoal} 分钟</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 mb-4">
          <Card style={{ borderColor: "var(--terracotta-light)" }}>
            <CardContent className="p-4 flex items-center gap-3">
              <CalendarDays className="h-8 w-8" style={{ color: "var(--terracotta)" }} />
              <div>
                <p className="text-3xl font-bold" style={{ color: "var(--terracotta)" }}>{daysLeft}</p>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>天距离考试</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs" style={{ color: "var(--text-muted)" }}>总体掌握率</span>
                <span className="text-sm font-bold" style={{ color: "var(--olive-dark)" }}>{mastery.masteryRate}%</span>
              </div>
              <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--bg-soft)" }}>
                <div className="h-full rounded-full transition-all" style={{ width: `${mastery.masteryRate}%`, background: "var(--olive)" }} />
              </div>
              <p className="mt-1.5 text-xs" style={{ color: "var(--text-light)" }}>{mastery.mastered}/{mastery.total} 知识点已掌握</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4 flex items-center gap-3">
              <Clock className="h-8 w-8" style={{ color: "var(--lavender)" }} />
              <div>
                <p className="text-2xl font-bold" style={{ color: "var(--text)" }}>
                  {stats.todayMinutes}<span className="text-sm font-normal" style={{ color: "var(--text-muted)" }}> / {target.dailyGoal}</span>
                </p>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>今日学习（分钟）</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="flex gap-1 p-1 rounded-xl" style={{ background: "var(--bg-soft)" }}>
          {TABS.map(tab => {
            const Icon = tab.icon
            const active = activeTab === tab.key
            return (
              <button key={tab.key} onClick={() => onTabChange(tab.key)}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-medium transition-all"
                style={active
                  ? { background: "var(--bg-card)", color: "var(--text)", boxShadow: "var(--shadow-sm)" }
                  : { color: "var(--text-muted)" }}>
                <Icon className="h-4 w-4" /> {tab.label}
              </button>
            )
          })}
        </div>
      </div>

      {activeTab === "tree" && <KnowledgeTreeTab data={project} update={update} />}
      {activeTab === "wrong" && <WrongQuestionsTab data={project} update={update} />}
      {activeTab === "materials" && <MaterialsTab data={project} update={update} />}
      {activeTab === "quiz" && <QuizTab data={project} update={update} />}
      {activeTab === "plan" && <PlanTab data={project} update={update} />}
      {activeTab === "stats" && <StatsTab data={project} update={update} />}
    </div>
  )
}

// ─── 知识树 Tab ───────────────────────────

function KnowledgeTreeTab({ data, update }: { data: ExamProject; update: (patch: Partial<ExamProject>) => void }) {
  const [expandedSubjects, setExpandedSubjects] = useState<Set<string>>(() => {
    const saved = localStorage.getItem(`expanded-subjects-${data.id}`)
    return saved ? new Set(JSON.parse(saved)) : new Set()
  })
  const [expandedChapters, setExpandedChapters] = useState<Set<string>>(() => {
    const saved = localStorage.getItem(`expanded-chapters-${data.id}`)
    return saved ? new Set(JSON.parse(saved)) : new Set()
  })

  useEffect(() => {
    localStorage.setItem(`expanded-subjects-${data.id}`, JSON.stringify(Array.from(expandedSubjects)))
  }, [expandedSubjects, data.id])

  useEffect(() => {
    localStorage.setItem(`expanded-chapters-${data.id}`, JSON.stringify(Array.from(expandedChapters)))
  }, [expandedChapters, data.id])
  const [editingPoint, setEditingPoint] = useState<{ point: KnowledgePoint; subjectId: string; chapterId: string } | null>(null)
  const [showAddSubject, setShowAddSubject] = useState(false)
  const [newSubjectName, setNewSubjectName] = useState("")
  const [addingChapter, setAddingChapter] = useState<string | null>(null)
  const [newChapterName, setNewChapterName] = useState("")
  const [addingPoint, setAddingPoint] = useState<string | null>(null)
  const [newPointTitle, setNewPointTitle] = useState("")
  const [generating, setGenerating] = useState<string | null>(null)
  const [lockMsg, setLockMsg] = useState("")

  const toggleSet = (setter: React.Dispatch<React.SetStateAction<Set<string>>>, id: string) =>
    setter(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n })

  const addSubject = () => {
    const name = newSubjectName.trim()
    if (!name) return
    update({ subjects: [...data.subjects, { id: genId("subj"), name, chapters: [] }] })
    setNewSubjectName(""); setShowAddSubject(false)
  }
  const deleteSubject = (id: string) => update({ subjects: data.subjects.filter(s => s.id !== id) })

  const addChapter = (subjectId: string) => {
    const name = newChapterName.trim()
    if (!name) return
    update({ subjects: data.subjects.map(s => s.id === subjectId ? { ...s, chapters: [...s.chapters, { id: genId("chap"), name, points: [] }] } : s) })
    setNewChapterName(""); setAddingChapter(null)
    setExpandedSubjects(prev => new Set(prev).add(subjectId))
  }
  const deleteChapter = (subjectId: string, chapterId: string) =>
    update({ subjects: data.subjects.map(s => s.id === subjectId ? { ...s, chapters: s.chapters.filter(c => c.id !== chapterId) } : s) })

  const addPoint = (subjectId: string, chapterId: string) => {
    const title = newPointTitle.trim()
    if (!title) return
    const subject = data.subjects.find(s => s.id === subjectId)
    const chapter = subject?.chapters.find(c => c.id === chapterId)
    if (chapter?.locked) { setLockMsg("章节已锁定，请先解锁"); return }
    const point: KnowledgePoint = { id: genId("pt"), title, content: "", mastery: "not_started", createdAt: new Date().toISOString() }
    update({ subjects: data.subjects.map(s => s.id === subjectId ? { ...s, chapters: s.chapters.map(c => c.id === chapterId ? { ...c, points: [...c.points, point] } : c) } : s) })
    setNewPointTitle(""); setAddingPoint(null)
    setExpandedChapters(prev => new Set(prev).add(chapterId))
  }
  const deletePoint = (subjectId: string, chapterId: string, pointId: string) => {
    const subject = data.subjects.find(s => s.id === subjectId)
    const chapter = subject?.chapters.find(c => c.id === chapterId)
    if (chapter?.locked) { setLockMsg("章节已锁定，请先解锁"); return }
    update({ subjects: data.subjects.map(s => s.id === subjectId ? { ...s, chapters: s.chapters.map(c => c.id === chapterId ? { ...c, points: c.points.filter(p => p.id !== pointId) } : c) } : s) })
  }

  const savePoint = (point: KnowledgePoint, subjectId: string, chapterId: string) => {
    update({ subjects: data.subjects.map(s => s.id === subjectId ? { ...s, chapters: s.chapters.map(c => c.id === chapterId ? { ...c, points: c.points.map(p => p.id === point.id ? point : p) } : c) } : s) })
    setEditingPoint(null)
  }

  const generatePoints = async (subject: ExamSubject) => {
    setGenerating(subject.id)
    try {
      const res = await fetch("/api/exam", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "generate_points", data: { examType: data.target!.examType, subjectName: subject.name } }),
      })
      const json = await res.json()
      if (json.success && json.data?.chapters) {
        const newChapters: ExamChapter[] = json.data.chapters.map((c: { name: string; points: { title: string; content: string }[] }) => ({
          id: genId("chap"), name: c.name, source: "ai", locked: false,
          points: c.points.map((p: { title: string; content: string }): KnowledgePoint => ({
            id: genId("pt"), title: p.title, content: p.content, mastery: "not_started", createdAt: new Date().toISOString(),
          })),
        }))
        update({ subjects: data.subjects.map(s => s.id === subject.id ? { ...s, chapters: [...s.chapters, ...newChapters] } : s) })
        setExpandedSubjects(prev => new Set(prev).add(subject.id))
      }
    } catch { /* ignore */ } finally { setGenerating(null) }
  }

  const toggleChapterLock = (subjectId: string, chapterId: string) => {
    update({
      subjects: data.subjects.map(s => s.id === subjectId ? {
        ...s,
        chapters: s.chapters.map(c => c.id === chapterId ? { ...c, locked: !c.locked } : c),
      } : s),
    })
  }

  const renameChapter = (subjectId: string, chapterId: string, name: string) => {
    update({
      subjects: data.subjects.map(s => s.id === subjectId ? {
        ...s,
        chapters: s.chapters.map(c => c.id === chapterId ? { ...c, name } : c),
      } : s),
    })
  }

  return (
    <div className="space-y-3">
      {lockMsg && (
        <div className="rounded-lg p-2 text-xs flex items-center justify-between" style={{ background: "var(--amber-light)", color: "var(--amber)" }}>
          <span>{lockMsg}</span>
          <button onClick={() => setLockMsg("")} className="text-xs">×</button>
        </div>
      )}
      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2 space-y-3">
        <div className="flex gap-2">
          {!showAddSubject ? (
            <Button onClick={() => setShowAddSubject(true)} variant="outline" size="sm" className="gap-1">
              <Plus className="h-3.5 w-3.5" /> 添加科目
            </Button>
          ) : (
            <div className="flex gap-2 flex-1">
              <Input placeholder="科目名称..." value={newSubjectName} onChange={e => setNewSubjectName(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter") addSubject() }} autoFocus />
              <Button onClick={addSubject} size="sm">添加</Button>
              <Button onClick={() => { setShowAddSubject(false); setNewSubjectName("") }} variant="ghost" size="sm">取消</Button>
            </div>
          )}
        </div>

        {data.subjects.length === 0 ? (
          <Card><CardContent className="py-12 text-center">
            <BookOpen className="h-8 w-8 mx-auto" style={{ color: "var(--text-light)" }} />
            <p className="mt-2 text-sm" style={{ color: "var(--text-light)" }}>还没有科目，点击上方添加</p>
          </CardContent></Card>
        ) : data.subjects.map(subject => {
          const expanded = expandedSubjects.has(subject.id)
          return (
            <Card key={subject.id}>
              <CardContent className="p-0">
                <div className="group flex items-center justify-between p-4 cursor-pointer" onClick={() => toggleSet(setExpandedSubjects, subject.id)}>
                  <div className="flex items-center gap-2">
                    {expanded ? <ChevronDown className="h-4 w-4" style={{ color: "var(--text-light)" }} /> : <ChevronRight className="h-4 w-4" style={{ color: "var(--text-light)" }} />}
                    <BookOpen className="h-4 w-4" style={{ color: "var(--olive)" }} />
                    <span className="font-medium" style={{ color: "var(--text)" }}>{subject.name}</span>
                    <Badge variant="outline">{subject.chapters.length} 章</Badge>
                  </div>
                  <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity" onClick={e => e.stopPropagation()}>
                    <Button onClick={() => generatePoints(subject)} disabled={generating === subject.id} variant="ghost" size="sm" className="gap-1 h-7 text-xs">
                      {generating === subject.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />} AI 生成
                    </Button>
                    <button onClick={() => setAddingChapter(addingChapter === subject.id ? null : subject.id)} className="p-1 rounded hover:bg-[var(--bg-hover)]" title="添加章节">
                      <Plus className="h-3.5 w-3.5" style={{ color: "var(--text-muted)" }} />
                    </button>
                    <button onClick={() => deleteSubject(subject.id)} className="p-1 rounded hover:bg-[var(--bg-hover)]" title="删除科目">
                      <Trash2 className="h-3.5 w-3.5" style={{ color: "var(--terracotta)" }} />
                    </button>
                  </div>
                </div>

                {addingChapter === subject.id && (
                  <div className="px-4 pb-3 flex gap-2">
                    <Input placeholder="章节名称..." value={newChapterName} onChange={e => setNewChapterName(e.target.value)}
                      onKeyDown={e => { if (e.key === "Enter") addChapter(subject.id) }} autoFocus />
                    <Button onClick={() => addChapter(subject.id)} size="sm">添加</Button>
                    <Button onClick={() => { setAddingChapter(null); setNewChapterName("") }} variant="ghost" size="sm">取消</Button>
                  </div>
                )}

                {expanded && (
                  <div className="px-4 pb-4 space-y-2">
                    {subject.chapters.length === 0 ? (
                      <p className="text-xs text-center py-3" style={{ color: "var(--text-light)" }}>暂无章节，点击 + 添加</p>
                    ) : subject.chapters.map(chapter => {
                      const chExpanded = expandedChapters.has(chapter.id)
                      return (
                        <div key={chapter.id} className="rounded-lg" style={{ background: "var(--bg-soft)" }}>
                          <div className="group flex items-center justify-between p-2.5 cursor-pointer" onClick={() => toggleSet(setExpandedChapters, chapter.id)}>
                            <div className="flex items-center gap-2 flex-1 min-w-0">
                              {chExpanded ? <ChevronDown className="h-3.5 w-3.5" style={{ color: "var(--text-light)" }} /> : <ChevronRight className="h-3.5 w-3.5" style={{ color: "var(--text-light)" }} />}
                              <span className="text-sm font-medium truncate" style={{ color: "var(--text)" }}>{chapter.name}</span>
                              {chapter.locked && <Lock className="h-3 w-3" style={{ color: "var(--amber)" }} />}
                              {chapter.source === "ai" && !chapter.locked && <Sparkles className="h-3 w-3" style={{ color: "var(--lavender)" }} />}
                              <span className="text-xs" style={{ color: "var(--text-light)" }}>{chapter.points.length} 点</span>
                            </div>
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity" onClick={e => e.stopPropagation()}>
                              <button onClick={() => toggleChapterLock(subject.id, chapter.id)} className="p-1 rounded hover:bg-[var(--bg-card)]" title={chapter.locked ? "解锁" : "锁定（保护）"}>
                                {chapter.locked ? <Lock className="h-3 w-3" style={{ color: "var(--amber)" }} /> : <Unlock className="h-3 w-3" style={{ color: "var(--text-muted)" }} />}
                              </button>
                              <button onClick={() => setAddingPoint(addingPoint === chapter.id ? null : chapter.id)} className="p-1 rounded hover:bg-[var(--bg-card)]" title="添加知识点">
                                <Plus className="h-3 w-3" style={{ color: "var(--text-muted)" }} />
                              </button>
                              <button onClick={() => {
                                if (chapter.locked) { setLockMsg("章节已锁定，请先解锁"); return }
                                deleteChapter(subject.id, chapter.id)
                              }} className="p-1 rounded hover:bg-[var(--bg-card)]" title={chapter.locked ? "已锁定" : "删除章节"}>
                                <Trash2 className="h-3 w-3" style={{ color: chapter.locked ? "var(--text-light)" : "var(--terracotta)" }} />
                              </button>
                            </div>
                          </div>

                          {addingPoint === chapter.id && (
                            <div className="px-2.5 pb-2.5 flex gap-2">
                              <Input placeholder="知识点标题..." value={newPointTitle} onChange={e => setNewPointTitle(e.target.value)}
                                onKeyDown={e => { if (e.key === "Enter") addPoint(subject.id, chapter.id) }} autoFocus className="h-8 text-xs" />
                              <Button onClick={() => addPoint(subject.id, chapter.id)} size="sm" className="h-8">添加</Button>
                            </div>
                          )}

                          {chExpanded && (
                            <div className="px-2.5 pb-2.5 space-y-1.5">
                              {chapter.points.length === 0 ? (
                                <p className="text-xs text-center py-2" style={{ color: "var(--text-light)" }}>暂无知识点</p>
                              ) : chapter.points.map(point => {
                                const meta = MASTERY_META[point.mastery]
                                return (
                                  <div key={point.id} className="group flex items-center justify-between p-2 rounded-md cursor-pointer hover:bg-[var(--bg-card)] transition-colors"
                                    onClick={() => setEditingPoint({ point, subjectId: subject.id, chapterId: chapter.id })}>
                                    <div className="flex items-center gap-2 min-w-0 flex-1">
                                      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: meta.color }} />
                                      <span className="text-sm truncate" style={{ color: "var(--text)" }}>{point.title}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
                                      <Badge style={{ background: meta.bg, color: meta.color }}>{meta.label}</Badge>
                                      <button onClick={() => deletePoint(subject.id, chapter.id, point.id)} className="p-0.5 rounded opacity-0 group-hover:opacity-100 hover:bg-[var(--bg-hover)]" title="删除">
                                        <Trash2 className="h-3 w-3" style={{ color: "var(--terracotta)" }} />
                                      </button>
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>

      <div className="space-y-4">
        <Card>
          <CardHeader><CardTitle className="text-sm flex items-center gap-2"><ListChecks className="h-4 w-4" style={{ color: "var(--olive)" }} /> 掌握度图例</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {MASTERY_LEVELS.map(level => {
              const meta = MASTERY_META[level]
              return (
                <div key={level} className="flex items-center gap-2">
                  <span className="w-3 h-3 rounded-full" style={{ background: meta.color }} />
                  <span className="text-sm" style={{ color: "var(--text)" }}>{meta.label}</span>
                </div>
              )
            })}
          </CardContent>
        </Card>
        <Card style={{ borderColor: "var(--lavender-light)" }}>
          <CardHeader><CardTitle className="text-sm flex items-center gap-2"><Sparkles className="h-4 w-4" style={{ color: "var(--lavender)" }} /> AI 助手</CardTitle></CardHeader>
          <CardContent>
            <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>点击科目上的“AI 生成”按钮，可自动根据考试大纲生成章节和知识点，省去手动整理的时间。</p>
          </CardContent>
        </Card>
      </div>
      </div>

      {editingPoint && (
        <PointEditModal
          point={editingPoint.point}
          onSave={p => savePoint(p, editingPoint.subjectId, editingPoint.chapterId)}
          onClose={() => setEditingPoint(null)}
        />
      )}
    </div>
  )
}

function PointEditModal({ point, onSave, onClose }: { point: KnowledgePoint; onSave: (p: KnowledgePoint) => void; onClose: () => void }) {
  const [title, setTitle] = useState(point.title)
  const [content, setContent] = useState(point.content)
  const [mastery, setMastery] = useState<MasteryLevel>(point.mastery)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm p-4" onClick={onClose}>
      <div className="w-full max-w-lg rounded-2xl shadow-2xl" style={{ background: "var(--bg-card)" }} onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between p-5 border-b" style={{ borderColor: "var(--border-light)" }}>
          <div className="flex items-center gap-2">
            <Edit3 className="h-4 w-4" style={{ color: "var(--olive)" }} />
            <span className="text-sm font-medium" style={{ color: "var(--text)" }}>编辑知识点</span>
          </div>
          <button onClick={onClose} style={{ color: "var(--text-light)" }}><X className="h-4 w-4" /></button>
        </div>
        <div className="p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1.5" style={{ color: "var(--text-muted)" }}>标题</label>
            <Input value={title} onChange={e => setTitle(e.target.value)} />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5" style={{ color: "var(--text-muted)" }}>内容</label>
            <Textarea placeholder="知识点内容摘要..." value={content} onChange={e => setContent(e.target.value)} className="min-h-[100px]" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5" style={{ color: "var(--text-muted)" }}>掌握度</label>
            <div className="flex gap-2">
              {MASTERY_LEVELS.map(level => {
                const meta = MASTERY_META[level]
                const active = mastery === level
                return (
                  <button key={level} onClick={() => setMastery(level)} className="flex-1 py-2 rounded-lg text-xs font-medium transition-all"
                    style={active
                      ? { background: meta.color, color: "white" }
                      : { background: meta.bg, color: meta.color, border: `1px solid ${meta.color}` }}>
                    {meta.label}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
        <div className="flex justify-end gap-2 p-5 border-t" style={{ borderColor: "var(--border-light)" }}>
          <Button onClick={onClose} variant="ghost" size="sm">取消</Button>
          <Button onClick={() => onSave({ ...point, title, content, mastery, lastReviewed: new Date().toISOString() })} size="sm" className="gap-1">
            <CheckCircle2 className="h-3.5 w-3.5" /> 保存
          </Button>
        </div>
      </div>
    </div>
  )
}

// ─── 错题本 Tab ───────────────────────────

function WrongQuestionsTab({ data, update }: { data: ExamProject; update: (patch: Partial<ExamProject>) => void }) {
  const [showAdd, setShowAdd] = useState(false)
  const [reviewQueue, setReviewQueue] = useState<WrongQuestion[]>([])
  const [reviewIndex, setReviewIndex] = useState(0)
  const [showAnswer, setShowAnswer] = useState(false)
  const [fSubject, setFSubject] = useState("")
  const [fChapter, setFChapter] = useState("")
  const [fQuestion, setFQuestion] = useState("")
  const [fAnswer, setFAnswer] = useState("")
  const [fAnalysis, setFAnalysis] = useState("")

  const todayReview = getTodayReviewQuestions(data.wrongQuestions)
  const subjectName = (id: string) => data.subjects.find(s => s.id === id)?.name || "未知"
  const subjectChapters = (subjectId: string) => data.subjects.find(s => s.id === subjectId)?.chapters || []
  const inReview = reviewQueue.length > 0

  const addWrongQuestion = () => {
    if (!fSubject || !fQuestion.trim() || !fAnswer.trim()) return
    const q: WrongQuestion = {
      id: genId("wq"), subjectId: fSubject, chapterId: fChapter || undefined,
      question: fQuestion.trim(), answer: fAnswer.trim(), analysis: fAnalysis.trim() || undefined,
      reviewCount: 0, nextReview: new Date().toISOString(), easeFactor: 2.5, interval: 0,
      createdAt: new Date().toISOString(),
    }
    update({ wrongQuestions: [q, ...data.wrongQuestions] })
    setFSubject(""); setFChapter(""); setFQuestion(""); setFAnswer(""); setFAnalysis(""); setShowAdd(false)
  }
  const deleteWrongQuestion = (id: string) => update({ wrongQuestions: data.wrongQuestions.filter(q => q.id !== id) })

  const reviewAnswer = (correct: boolean) => {
    const q = reviewQueue[reviewIndex]
    if (!q) return
    const nextReview = scheduleNextReview(q, correct)
    const updated: WrongQuestion = {
      ...q, reviewCount: q.reviewCount + 1, lastReviewed: new Date().toISOString(), nextReview,
      easeFactor: correct ? Math.max(1.3, q.easeFactor + 0.1) : Math.max(1.3, q.easeFactor - 0.2),
    }
    update({ wrongQuestions: data.wrongQuestions.map(w => w.id === q.id ? updated : w) })
    setShowAnswer(false)
    setReviewIndex(i => i + 1)
  }

  const exitReview = () => { setReviewQueue([]); setReviewIndex(0); setShowAnswer(false) }

  if (inReview) {
    const q = reviewQueue[reviewIndex]
    if (!q) {
      return (
        <div className="max-w-2xl mx-auto">
          <Card><CardContent className="py-12 text-center">
            <CheckCircle2 className="h-12 w-12 mx-auto" style={{ color: "var(--olive)" }} />
            <p className="mt-3 text-lg font-medium" style={{ color: "var(--text)" }}>今日复习完成</p>
            <p className="mt-1 text-sm" style={{ color: "var(--text-muted)" }}>共复习 {reviewQueue.length} 题，坚持就是胜利</p>
            <Button onClick={exitReview} className="mt-4" variant="outline" size="sm">返回错题本</Button>
          </CardContent></Card>
        </div>
      )
    }
    return (
      <div className="max-w-2xl mx-auto">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm flex items-center gap-2"><Brain className="h-4 w-4" style={{ color: "var(--lavender)" }} /> 复习模式</CardTitle>
              <span className="text-xs" style={{ color: "var(--text-light)" }}>{reviewIndex + 1} / {reviewQueue.length}</span>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-2">
              <Badge variant="secondary">{subjectName(q.subjectId)}</Badge>
              <span className="text-xs" style={{ color: "var(--text-light)" }}>已复习 {q.reviewCount} 次</span>
            </div>
            <div className="p-4 rounded-lg" style={{ background: "var(--bg-soft)" }}>
              <p className="text-sm font-medium mb-1" style={{ color: "var(--text-muted)" }}>题目</p>
              <p className="text-sm leading-relaxed whitespace-pre-wrap" style={{ color: "var(--text)" }}>{q.question}</p>
            </div>
            {showAnswer ? (
              <div className="space-y-2">
                <div className="p-4 rounded-lg" style={{ background: "var(--olive-light)" }}>
                  <p className="text-sm font-medium mb-1" style={{ color: "var(--olive-dark)" }}>答案</p>
                  <p className="text-sm leading-relaxed whitespace-pre-wrap" style={{ color: "var(--text)" }}>{q.answer}</p>
                </div>
                {q.analysis && (
                  <div className="p-4 rounded-lg" style={{ background: "var(--amber-light)" }}>
                    <p className="text-sm font-medium mb-1" style={{ color: "var(--amber)" }}>解析</p>
                    <p className="text-sm leading-relaxed whitespace-pre-wrap" style={{ color: "var(--text)" }}>{q.analysis}</p>
                  </div>
                )}
              </div>
            ) : (
              <Button onClick={() => setShowAnswer(true)} variant="outline" className="w-full">显示答案</Button>
            )}
            {showAnswer && (
              <div className="flex gap-2">
                <Button onClick={() => reviewAnswer(false)} variant="outline" className="flex-1 gap-1" style={{ borderColor: "var(--terracotta)", color: "var(--terracotta)" }}>
                  <XCircle className="h-4 w-4" /> 不记得
                </Button>
                <Button onClick={() => reviewAnswer(true)} className="flex-1 gap-1">
                  <CheckCircle2 className="h-4 w-4" /> 记得
                </Button>
              </div>
            )}
            <button onClick={exitReview} className="text-xs" style={{ color: "var(--text-light)" }}>退出复习</button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-3 gap-6">
      <div className="col-span-2 space-y-4">
        {todayReview.length > 0 && (
          <Card style={{ borderColor: "var(--terracotta-light)", background: "linear-gradient(135deg, var(--terracotta-light), var(--bg-card))" }}>
            <CardContent className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <AlertCircle className="h-8 w-8" style={{ color: "var(--terracotta)" }} />
                <div>
                  <p className="font-medium" style={{ color: "var(--text)" }}>今日待复习 {todayReview.length} 题</p>
                  <p className="text-xs" style={{ color: "var(--text-muted)" }}>使用间隔重复算法高效复习</p>
                </div>
              </div>
              <Button onClick={() => { setReviewQueue([...todayReview]); setReviewIndex(0); setShowAnswer(false) }} className="gap-1">
                <Brain className="h-4 w-4" /> 开始复习
              </Button>
            </CardContent>
          </Card>
        )}

        {!showAdd ? (
          <Button onClick={() => setShowAdd(true)} variant="outline" size="sm" className="gap-1">
            <Plus className="h-3.5 w-3.5" /> 添加错题
          </Button>
        ) : (
          <Card>
            <CardHeader><CardTitle className="text-sm">添加错题</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <select className={selectClass} style={selectStyle} value={fSubject} onChange={e => { setFSubject(e.target.value); setFChapter("") }}>
                  <option value="">选择科目 *</option>
                  {data.subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
                <select className={selectClass} style={selectStyle} value={fChapter} onChange={e => setFChapter(e.target.value)} disabled={!fSubject}>
                  <option value="">选择章节（可选）</option>
                  {subjectChapters(fSubject).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <Textarea placeholder="题目内容..." value={fQuestion} onChange={e => setFQuestion(e.target.value)} className="min-h-[80px]" />
              <Textarea placeholder="正确答案..." value={fAnswer} onChange={e => setFAnswer(e.target.value)} className="min-h-[60px]" />
              <Textarea placeholder="解析（可选）..." value={fAnalysis} onChange={e => setFAnalysis(e.target.value)} className="min-h-[60px]" />
              <div className="flex gap-2">
                <Button onClick={addWrongQuestion} disabled={!fSubject || !fQuestion.trim() || !fAnswer.trim()} size="sm">添加</Button>
                <Button onClick={() => { setShowAdd(false); setFSubject(""); setFChapter(""); setFQuestion(""); setFAnswer(""); setFAnalysis("") }} variant="ghost" size="sm">取消</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {data.wrongQuestions.length === 0 ? (
          <Card><CardContent className="py-12 text-center">
            <NotebookPen className="h-8 w-8 mx-auto" style={{ color: "var(--text-light)" }} />
            <p className="mt-2 text-sm" style={{ color: "var(--text-light)" }}>还没有错题记录</p>
          </CardContent></Card>
        ) : (
          <div className="space-y-2">
            {data.wrongQuestions.map(q => {
              const due = q.nextReview.slice(0, 10) <= new Date().toISOString().slice(0, 10)
              return (
                <Card key={q.id} className="group">
                  <CardContent className="p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 mb-1">
                          <Badge variant="secondary">{subjectName(q.subjectId)}</Badge>
                          {due && <Badge style={{ background: "var(--terracotta-light)", color: "var(--terracotta)" }}>待复习</Badge>}
                          <span className="text-[10px]" style={{ color: "var(--text-light)" }}>复习 {q.reviewCount} 次</span>
                        </div>
                        <p className="text-sm line-clamp-2" style={{ color: "var(--text)" }}>{q.question}</p>
                        <p className="mt-1 text-xs" style={{ color: "var(--text-light)" }}>下次复习：{q.nextReview.slice(0, 10)}</p>
                      </div>
                      <button onClick={() => deleteWrongQuestion(q.id)} className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-[var(--bg-hover)] shrink-0">
                        <Trash2 className="h-3.5 w-3.5" style={{ color: "var(--terracotta)" }} />
                      </button>
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}
      </div>

      <div className="space-y-4">
        <Card>
          <CardHeader><CardTitle className="text-sm">错题统计</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <div className="flex justify-between"><span className="text-sm" style={{ color: "var(--text-muted)" }}>总错题数</span><span className="font-bold" style={{ color: "var(--text)" }}>{data.wrongQuestions.length}</span></div>
            <div className="flex justify-between"><span className="text-sm" style={{ color: "var(--text-muted)" }}>今日待复习</span><span className="font-bold" style={{ color: "var(--terracotta)" }}>{todayReview.length}</span></div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// ─── 资料抽查 Tab ─────────────────────────

interface QuizQuestion {
  type: "choice" | "fill_blank" | "short_answer"
  question: string
  options?: string[]
  answer: string
  explanation: string
  knowledge_point?: string
}

interface UploadedFile {
  fileName: string
  filePath: string
  fileType: string
  extractedText: string
  hasText: boolean
}

function QuizTab({ data, update }: { data: ExamProject; update: (patch: Partial<ExamProject>) => void }) {
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([])
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState("")
  const [quizSource, setQuizSource] = useState<"knowledge_points" | "uploaded_text" | "mixed">("knowledge_points")
  const [selectedFileIdx, setSelectedFileIdx] = useState(0)
  const [questionCount, setQuestionCount] = useState(5)
  const [generating, setGenerating] = useState(false)
  const [quiz, setQuiz] = useState<QuizQuestion[] | null>(null)
  const [currentIdx, setCurrentIdx] = useState(0)
  const [userAnswers, setUserAnswers] = useState<string[]>([])
  const [showResult, setShowResult] = useState(false)
  const [extracting, setExtracting] = useState(false)
  const [extractTarget, setExtractTarget] = useState<string>("")
  const [readingFile, setReadingFile] = useState<UploadedFile | null>(null)
  const [annotations, setAnnotations] = useState<Annotation[]>([])
  const [selectedAnnotation, setSelectedAnnotation] = useState<Annotation | null>(null)
  const [annotationText, setAnnotationText] = useState("")
  const [highlightColor, setHighlightColor] = useState("#FFEB3B")

  interface Annotation {
    id: string
    start: number
    end: number
    text: string
    color: string
    note?: string
  }

  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true); setUploadError("")
    try {
      const formData = new FormData()
      formData.append("file", file)
      const res = await fetch("/api/exam/upload", { method: "POST", body: formData })
      const d = await res.json()
      if (d.success) {
        setUploadedFiles(prev => [...prev, d.data])
      } else {
        setUploadError(d.error || "上传失败")
      }
    } catch { setUploadError("上传失败") }
    finally { setUploading(false); if (fileInputRef.current) fileInputRef.current.value = "" }
  }

  const handleGenerateQuiz = async () => {
    setGenerating(true); setQuiz(null); setShowResult(false); setUserAnswers([])
    try {
      const kpData = data.subjects.flatMap(s =>
        s.chapters.flatMap(c =>
          c.points.map(p => ({ subject: s.name, chapter: c.name, title: p.title, content: p.content }))
        )
      )
      const uploadedText = quizSource !== "knowledge_points" && uploadedFiles.length > 0
        ? uploadedFiles[selectedFileIdx]?.extractedText || ""
        : ""

      if (quizSource === "knowledge_points" && kpData.length === 0) {
        setUploadError("知识树中没有知识点，请先添加知识点或上传文件")
        setGenerating(false)
        return
      }
      if (quizSource !== "knowledge_points" && !uploadedText) {
        setUploadError("请先上传文件并确保文本提取成功")
        setGenerating(false)
        return
      }

      const res = await fetch("/api/exam", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "quiz",
          data: {
            source: quizSource,
            knowledgePoints: kpData,
            uploadedText,
            questionCount,
          },
        }),
      })
      const d = await res.json()
      if (d.success && d.data.questions?.length > 0) {
        setQuiz(d.data.questions)
        setCurrentIdx(0)
      } else {
        setUploadError(d.error || "生成失败，请重试")
      }
    } catch { setUploadError("生成失败") }
    finally { setGenerating(false) }
  }

  const handleAnswer = (answer: string) => {
    setUserAnswers(prev => {
      const next = [...prev]
      next[currentIdx] = answer
      return next
    })
  }

  const handleNext = () => {
    if (currentIdx < (quiz?.length || 0) - 1) {
      setCurrentIdx(prev => prev + 1)
    } else {
      setShowResult(true)
    }
  }

  const handlePrev = () => {
    if (currentIdx > 0) setCurrentIdx(prev => prev - 1)
  }

  const score = quiz ? quiz.filter((q, i) => {
    const ua = userAnswers[i] || ""
    return ua.trim().toLowerCase() === q.answer.trim().toLowerCase()
  }).length : 0

  const handleExtract = async () => {
    if (!extractTarget) return
    const file = uploadedFiles.find(f => f.fileName === extractTarget)
    if (!file || !file.hasText) return
    setExtracting(true)
    try {
      const res = await fetch("/api/exam", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "extract_from_text",
          data: { text: file.extractedText, extractType: "both" },
        }),
      })
      const d = await res.json()
      if (d.success) {
        const newWrongQs: WrongQuestion[] = (d.data.questions || []).map((q: any) => ({
          id: genId("wq"),
          subjectId: data.subjects[0]?.id || "",
          question: q.question,
          answer: q.answer,
          analysis: q.analysis || "",
          reviewCount: 0,
          nextReview: new Date(Date.now() + 86400000).toISOString(),
          easeFactor: 2.5,
          interval: 1,
          createdAt: new Date().toISOString(),
        }))
        if (newWrongQs.length > 0) {
          update({ wrongQuestions: [...data.wrongQuestions, ...newWrongQs] })
        }
        setExtractTarget("")
      }
    } catch {}
    finally { setExtracting(false) }
  }

  const currentQuestion = quiz?.[currentIdx]
  const hasKnowledgePoints = data.subjects.some(s => s.chapters.some(c => c.points.length > 0))

  return (
    <div className="space-y-4">
      {/* 文件上传区域 */}
      <Card style={{ borderColor: "var(--olive-light)" }}>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Upload className="h-4 w-4" style={{ color: "var(--olive-dark)" }} />
            上传学习资料
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.doc,.txt,.md,.png,.jpg,.jpeg,.gif,.bmp,.webp"
              onChange={handleUpload}
              className="hidden"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="gap-2"
              style={{ borderColor: "var(--olive)", color: "var(--olive-dark)" }}
            >
              {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {uploading ? "上传中..." : "选择文件"}
            </Button>
            <span className="text-xs" style={{ color: "var(--text-muted)" }}>
              支持 PDF、Word、TXT、图片（最大 30MB）
            </span>
          </div>
          {uploadError && <p className="text-xs" style={{ color: "var(--terracotta)" }}>{uploadError}</p>}

          {uploadedFiles.length > 0 && (
            <div className="space-y-2">
              {uploadedFiles.map((f, i) => (
                <div key={i} className="flex items-center gap-3 p-2.5 rounded-lg" style={{ background: "var(--bg-soft)" }}>
                  <FileText className="h-4 w-4 flex-shrink-0" style={{ color: f.hasText ? "var(--olive-dark)" : "var(--slate)" }} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium truncate" style={{ color: "var(--text)" }}>{f.fileName}</p>
                    <p className="text-[10px]" style={{ color: "var(--text-muted)" }}>
                      {f.fileType.toUpperCase()} · {f.hasText ? `已提取 ${f.extractedText.length} 字` : "无法提取文本"}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {f.hasText && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-[10px] h-6"
                        onClick={() => { setReadingFile(f); setAnnotations([]) }}
                        style={{ borderColor: "var(--cyan-light)", color: "var(--cyan-dark)" }}
                      >
                        <BookOpen className="h-3 w-3" /> 阅读
                      </Button>
                    )}
                    {f.hasText && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-[10px] h-6"
                        disabled={extracting}
                        onClick={() => { setExtractTarget(f.fileName); handleExtract() }}
                        style={{ borderColor: "var(--olive-light)", color: "var(--olive-dark)" }}
                      >
                        {extracting ? <Loader2 className="h-3 w-3 animate-spin" /> : "提取错题"}
                      </Button>
                    )}
                    <button
                      onClick={() => setUploadedFiles(prev => prev.filter((_, idx) => idx !== i))}
                      className="p-1 rounded-full hover:bg-red-50"
                    >
                      <X className="h-3.5 w-3.5" style={{ color: "var(--terracotta)" }} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 抽查设置 */}
      {!quiz && (
        <Card style={{ borderColor: "var(--lavender-light)" }}>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <HelpCircle className="h-4 w-4" style={{ color: "var(--lavender)" }} />
              AI 抽查设置
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-xs font-medium mb-2" style={{ color: "var(--text-muted)" }}>出题来源</label>
              <div className="flex gap-2">
                {[
                  { key: "knowledge_points" as const, label: "知识点" },
                  { key: "uploaded_text" as const, label: "上传文件" },
                  { key: "mixed" as const, label: "混合" },
                ].map(opt => (
                  <button
                    key={opt.key}
                    onClick={() => setQuizSource(opt.key)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
                    disabled={opt.key !== "knowledge_points" && uploadedFiles.length === 0}
                    style={quizSource === opt.key
                      ? { background: "var(--lavender)", color: "white" }
                      : { background: "var(--bg-soft)", color: "var(--text-muted)", border: "1px solid var(--border)" }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {quizSource !== "knowledge_points" && uploadedFiles.length > 0 && (
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-muted)" }}>选择文件</label>
                <select
                  value={selectedFileIdx}
                  onChange={e => setSelectedFileIdx(Number(e.target.value))}
                  className={selectClass}
                  style={selectStyle}
                >
                  {uploadedFiles.map((f, i) => (
                    <option key={i} value={i}>{f.fileName}</option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: "var(--text-muted)" }}>题目数量</label>
              <div className="flex gap-2">
                {[3, 5, 8, 10].map(n => (
                  <button
                    key={n}
                    onClick={() => setQuestionCount(n)}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
                    style={questionCount === n
                      ? { background: "var(--olive-dark)", color: "white" }
                      : { background: "var(--bg-soft)", color: "var(--text-muted)", border: "1px solid var(--border)" }}
                  >
                    {n} 题
                  </button>
                ))}
              </div>
            </div>

            <Button onClick={handleGenerateQuiz} disabled={generating} className="gap-2 w-full">
              {generating ? <><Loader2 className="h-4 w-4 animate-spin" /> AI 出题中...</> : <><Sparkles className="h-4 w-4" /> 开始抽查</>}
            </Button>
            {quizSource === "knowledge_points" && !hasKnowledgePoints && (
              <p className="text-xs text-center" style={{ color: "var(--terracotta)" }}>知识树中还没有知识点，请先添加或上传文件</p>
            )}
          </CardContent>
        </Card>
      )}

      {/* 答题界面 */}
      {quiz && !showResult && currentQuestion && (
        <Card style={{ borderColor: "var(--amber-light)" }}>
          <div className="h-1" style={{ background: "var(--amber)" }} />
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm flex items-center gap-2">
                <Badge variant="outline" className="text-[10px]">
                  {currentQuestion.type === "choice" ? "选择题" : currentQuestion.type === "fill_blank" ? "填空题" : "简答题"}
                </Badge>
                第 {currentIdx + 1} / {quiz.length} 题
              </CardTitle>
              {currentQuestion.knowledge_point && (
                <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>{currentQuestion.knowledge_point}</span>
              )}
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm font-medium" style={{ color: "var(--text)" }}>{currentQuestion.question}</p>

            {currentQuestion.type === "choice" && currentQuestion.options ? (
              <div className="space-y-2">
                {currentQuestion.options.map((opt, i) => {
                  const letter = String.fromCharCode(65 + i)
                  const isSelected = userAnswers[currentIdx] === letter
                  return (
                    <button
                      key={i}
                      onClick={() => handleAnswer(letter)}
                      className="w-full text-left px-3 py-2.5 rounded-lg text-sm transition-all"
                      style={isSelected
                        ? { background: "var(--olive-light)", border: "2px solid var(--olive)", color: "var(--olive-dark)" }
                        : { background: "var(--bg-soft)", border: "1px solid var(--border)", color: "var(--text)" }}
                    >
                      <span className="font-medium mr-2">{letter}.</span>{opt}
                    </button>
                  )
                })}
              </div>
            ) : (
              <Textarea
                value={userAnswers[currentIdx] || ""}
                onChange={e => handleAnswer(e.target.value)}
                placeholder={currentQuestion.type === "fill_blank" ? "输入答案..." : "输入你的回答..."}
                className="min-h-[80px]"
              />
            )}

            <div className="flex items-center justify-between">
              <Button variant="outline" size="sm" onClick={handlePrev} disabled={currentIdx === 0} className="gap-1">
                上一题
              </Button>
              <Button size="sm" onClick={handleNext} disabled={!userAnswers[currentIdx]} className="gap-1">
                {currentIdx === quiz.length - 1 ? "提交" : "下一题"}
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 结果展示 */}
      {quiz && showResult && (
        <Card style={{ borderColor: "var(--olive-light)" }}>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-sm">
              <Award className="h-4 w-4" style={{ color: "var(--amber)" }} />
              抽查结果：{score} / {quiz.length} 正确
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {quiz.map((q, i) => {
              const ua = userAnswers[i] || ""
              const correct = ua.trim().toLowerCase() === q.answer.trim().toLowerCase()
              return (
                <div key={i} className="p-3 rounded-lg" style={{ background: "var(--bg-soft)" }}>
                  <div className="flex items-start gap-2">
                    {correct
                      ? <CheckCircle2 className="h-4 w-4 flex-shrink-0 mt-0.5" style={{ color: "var(--olive-dark)" }} />
                      : <XCircle className="h-4 w-4 flex-shrink-0 mt-0.5" style={{ color: "var(--terracotta)" }} />}
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium" style={{ color: "var(--text)" }}>{q.question}</p>
                      <p className="text-xs mt-1" style={{ color: correct ? "var(--olive-dark)" : "var(--terracotta)" }}>
                        你的答案：{ua || "未作答"}
                      </p>
                      {!correct && (
                        <p className="text-xs mt-0.5" style={{ color: "var(--olive-dark)" }}>正确答案：{q.answer}</p>
                      )}
                      {q.explanation && (
                        <p className="text-[10px] mt-1" style={{ color: "var(--text-muted)" }}>解析：{q.explanation}</p>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
            <Button
              variant="outline"
              className="w-full gap-2"
              onClick={() => { setQuiz(null); setShowResult(false); setUserAnswers([]) }}
            >
              再来一轮
            </Button>
          </CardContent>
        </Card>
      )}

      {readingFile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4" onClick={() => setReadingFile(null)}>
          <div className="w-full max-w-5xl max-h-[90vh] rounded-2xl shadow-2xl overflow-hidden flex flex-col" style={{ background: "var(--bg-card)" }} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b" style={{ borderColor: "var(--border-light)" }}>
              <div className="flex items-center gap-3">
                <FileText className="h-5 w-5" style={{ color: "var(--cyan-dark)" }} />
                <h2 className="text-lg font-semibold" style={{ color: "var(--text)" }}>{readingFile.fileName}</h2>
                <span className="text-xs" style={{ color: "var(--text-light)" }}>{readingFile.extractedText.length} 字</span>
              </div>
              <button onClick={() => setReadingFile(null)} className="p-1.5 rounded-lg hover:bg-[var(--bg-soft)]">
                <X className="h-4 w-4" style={{ color: "var(--text-muted)" }} />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              <div className="text-sm leading-relaxed" style={{ color: "var(--text)" }}>{readingFile.extractedText}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── 学习计划 Tab ─────────────────────────

function PlanTab({ data, update }: { data: ExamProject; update: (patch: Partial<ExamProject>) => void }) {
  const [activePlanId, setActivePlanId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [sSubject, setSSubject] = useState("")
  const [sType, setSType] = useState<StudySession["type"]>("study")
  const [sDuration, setSDuration] = useState(30)
  const [sContent, setSContent] = useState("")
  const [isEditing, setIsEditing] = useState(false)
  const [draftPlan, setDraftPlan] = useState<StudyPlan | null>(null)
  const [saving, setSaving] = useState(false)

  const target = data.target!
  const todayStr = new Date().toISOString().slice(0, 10)
  const todaySessions = data.sessions.filter(s => s.date.slice(0, 10) === todayStr)

  // Plans sorted by creation time (newest first)
  const sortedPlans = [...(data.studyPlans || [])].sort((a, b) =>
    new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  )
  const activePlan = sortedPlans.find(p => p.id === activePlanId) || sortedPlans[0] || null
  const plan = (activePlan?.plan as StudyPlan) || null

  const startEdit = () => {
    if (!activePlan || !plan) return
    setDraftPlan(JSON.parse(JSON.stringify(plan)))
    setIsEditing(true)
  }

  const saveEdit = () => {
    if (!activePlan || !draftPlan) return
    setSaving(true)
    try {
      update({
        studyPlans: (data.studyPlans || []).map(p =>
          p.id === activePlan.id ? { ...p, plan: draftPlan } : p
        ),
      })
      setIsEditing(false)
      setDraftPlan(null)
    } finally { setSaving(false) }
  }

  const cancelEdit = () => {
    setIsEditing(false)
    setDraftPlan(null)
  }

  const generatePlan = async () => {
    setLoading(true); setError("")
    try {
      const res = await fetch("/api/exam", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate_plan",
          data: {
            examType: target.examType, examDate: target.examDate, dailyGoal: target.dailyGoal,
            subjects: data.subjects.map(s => ({
              name: s.name,
              chapters: s.chapters.map(c => ({ name: c.name, points: c.points.map(p => ({ title: p.title, mastery: p.mastery })) })),
            })),
          },
        }),
      })
      const json = await res.json()
      if (json.success) {
        const newRecord = {
          id: genId("plan"),
          plan: json.data,
          locked: false,
          createdAt: new Date().toISOString(),
        }
        update({ studyPlans: [...(data.studyPlans || []), newRecord] })
        setActivePlanId(newRecord.id)
      } else setError(json.error || "生成失败")
    } catch { setError("网络错误") } finally { setLoading(false) }
  }

  const toggleLock = (id: string) => {
    update({
      studyPlans: (data.studyPlans || []).map(p =>
        p.id === id ? { ...p, locked: !p.locked } : p
      ),
    })
  }

  const deletePlan = (id: string) => {
    update({ studyPlans: (data.studyPlans || []).filter(p => p.id !== id) })
    if (activePlanId === id) setActivePlanId(null)
  }

  const addSession = () => {
    if (sDuration <= 0 || !sContent.trim()) return
    const session: StudySession = {
      id: genId("ses"), date: new Date().toISOString(), subjectId: sSubject || undefined,
      duration: sDuration, content: sContent.trim(), type: sType, createdAt: new Date().toISOString(),
    }
    update({ sessions: [session, ...data.sessions] })
    setSSubject(""); setSType("study"); setSDuration(30); setSContent("")
  }
  const deleteSession = (id: string) => update({ sessions: data.sessions.filter(s => s.id !== id) })

  return (
    <div className="grid grid-cols-3 gap-6">
      <div className="col-span-2 space-y-4">
        <Card style={{ borderColor: "var(--lavender-light)" }}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm flex items-center gap-2"><Sparkles className="h-4 w-4" style={{ color: "var(--lavender)" }} /> AI 学习计划</CardTitle>
              <Button onClick={generatePlan} disabled={loading} size="sm" className="gap-1">
                {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
                生成新计划
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {error && <p className="text-sm" style={{ color: "var(--terracotta)" }}>{error}</p>}
            {sortedPlans.length === 0 && !loading && !error && (
              <p className="text-sm py-4 text-center" style={{ color: "var(--text-light)" }}>点击“生成新计划”，AI 将根据备考目标和当前进度生成专属学习计划</p>
            )}

            {sortedPlans.length > 1 && (
              <div className="flex gap-1.5 flex-wrap mb-3 pb-3" style={{ borderBottom: "1px solid var(--border-light)" }}>
                {sortedPlans.map(p => (
                  <button
                    key={p.id}
                    onClick={() => setActivePlanId(p.id)}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs transition-colors"
                    style={{
                      background: (activePlan?.id === p.id) ? "var(--lavender-light)" : "var(--bg-soft)",
                      color: (activePlan?.id === p.id) ? "var(--lavender)" : "var(--text-muted)",
                      fontWeight: (activePlan?.id === p.id) ? 600 : 400,
                    }}
                  >
                    {p.locked && <Lock className="h-3 w-3" />}
                    {new Date(p.createdAt).toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" })} {new Date(p.createdAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}
                  </button>
                ))}
              </div>
            )}

            {activePlan && (
              <div className="flex items-center gap-2 mb-3 flex-wrap">
                <span className="text-[10px]" style={{ color: "var(--text-light)" }}>
                  生成于 {new Date(activePlan.createdAt).toLocaleString("zh-CN")}
                </span>
                <button
                  onClick={() => toggleLock(activePlan.id)}
                  className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full transition-colors"
                  style={{
                    background: activePlan.locked ? "var(--amber-light)" : "var(--bg-soft)",
                    color: activePlan.locked ? "var(--amber)" : "var(--text-muted)",
                  }}
                >
                  {activePlan.locked ? <Lock className="h-2.5 w-2.5" /> : <Unlock className="h-2.5 w-2.5" />}
                  {activePlan.locked ? "已锁定" : "未锁定"}
                </button>
                {plan && !isEditing && (
                  <Button onClick={startEdit} variant="ghost" size="sm" className="h-6 text-[10px] gap-1 px-2">
                    <Edit3 className="h-3 w-3" /> 编辑
                  </Button>
                )}
                {isEditing && (
                  <>
                    <Button onClick={saveEdit} disabled={saving} size="sm" className="h-6 text-[10px] gap-1 px-2">
                      {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Save className="h-3 w-3" />}
                      保存
                    </Button>
                    <Button onClick={cancelEdit} variant="ghost" size="sm" className="h-6 text-[10px] gap-1 px-2">
                      取消
                    </Button>
                  </>
                )}
                {!activePlan.locked && !isEditing && (
                  <button
                    onClick={() => deletePlan(activePlan.id)}
                    className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full"
                    style={{ color: "var(--terracotta)", background: "var(--bg-soft)" }}
                  >
                    <Trash2 className="h-2.5 w-2.5" /> 删除
                  </button>
                )}
              </div>
            )}

            {(activePlan?.plan as StudyPlan) && (
              <div className="space-y-4">
                <div className="p-3 rounded-lg" style={{ background: "var(--lavender-light)" }}>
                  {isEditing ? (
                    <Textarea
                      value={draftPlan?.plan_summary || ""}
                      onChange={e => setDraftPlan(d => d ? { ...d, plan_summary: e.target.value } : d)}
                      className="min-h-[80px] text-sm leading-relaxed"
                      style={{ background: "var(--bg-card)" }}
                    />
                  ) : (
                    <p className="text-sm leading-relaxed" style={{ color: "var(--text)" }}>{plan.plan_summary}</p>
                  )}
                </div>
                {(isEditing ? draftPlan?.phases : plan.phases)?.map((phase, i) => (
                  <div key={i} className="rounded-lg border p-3" style={{ borderColor: "var(--border-light)" }}>
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: "var(--lavender)" }}>{i + 1}</span>
                      {isEditing ? (
                        <input
                          value={phase.name}
                          onChange={e => {
                            const newPhases = [...(draftPlan?.phases || [])]
                            newPhases[i] = { ...newPhases[i], name: e.target.value }
                            setDraftPlan(d => d ? { ...d, phases: newPhases } : d)
                          }}
                          className="font-medium text-sm flex-1 px-2 py-0.5 rounded border outline-none"
                          style={{ borderColor: "var(--border)", background: "var(--bg-card)", color: "var(--text)" }}
                        />
                      ) : (
                        <span className="font-medium text-sm" style={{ color: "var(--text)" }}>{phase.name}</span>
                      )}
                      {isEditing ? (
                        <input
                          value={phase.duration}
                          onChange={e => {
                            const newPhases = [...(draftPlan?.phases || [])]
                            newPhases[i] = { ...newPhases[i], duration: e.target.value }
                            setDraftPlan(d => d ? { ...d, phases: newPhases } : d)
                          }}
                          className="text-[10px] px-2 py-0.5 rounded border w-24 outline-none"
                          style={{ borderColor: "var(--border)", background: "var(--bg-card)", color: "var(--text-muted)" }}
                        />
                      ) : (
                        <Badge variant="outline">{phase.duration}</Badge>
                      )}
                    </div>
                    {isEditing ? (
                      <Textarea
                        value={phase.goal}
                        onChange={e => {
                          const newPhases = [...(draftPlan?.phases || [])]
                          newPhases[i] = { ...newPhases[i], goal: e.target.value }
                          setDraftPlan(d => d ? { ...d, phases: newPhases } : d)
                        }}
                        placeholder="阶段目标..."
                        className="min-h-[50px] text-xs mb-2"
                      />
                    ) : (
                      <p className="text-xs mb-2" style={{ color: "var(--text-muted)" }}>{phase.goal}</p>
                    )}
                    {(phase.tasks?.length || 0) > 0 && (
                      <ul className="space-y-1 mb-2">
                        {(phase.tasks || []).map((t, j) => (
                          <li key={j} className="text-xs flex items-start gap-1.5 group" style={{ color: "var(--text)" }}>
                            <span className="mt-1 w-1 h-1 rounded-full shrink-0" style={{ background: "var(--lavender)" }} />
                            {isEditing ? (
                              <input
                                value={t}
                                onChange={e => {
                                  const newPhases = [...(draftPlan?.phases || [])]
                                  const newTasks = [...(newPhases[i].tasks || [])]
                                  newTasks[j] = e.target.value
                                  newPhases[i] = { ...newPhases[i], tasks: newTasks }
                                  setDraftPlan(d => d ? { ...d, phases: newPhases } : d)
                                }}
                                className="flex-1 px-2 py-0.5 rounded border outline-none text-xs"
                                style={{ borderColor: "var(--border)", background: "var(--bg-card)", color: "var(--text)" }}
                              />
                            ) : <span className="flex-1">{t}</span>}
                            {isEditing && (
                              <button
                                onClick={() => {
                                  const newPhases = [...(draftPlan?.phases || [])]
                                  const newTasks = (newPhases[i].tasks || []).filter((_, k) => k !== j)
                                  newPhases[i] = { ...newPhases[i], tasks: newTasks }
                                  setDraftPlan(d => d ? { ...d, phases: newPhases } : d)
                                }}
                                className="opacity-50 hover:opacity-100 shrink-0"
                              >
                                <X className="h-3 w-3" style={{ color: "var(--terracotta)" }} />
                              </button>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                    {isEditing && (
                      <button
                        onClick={() => {
                          const newPhases = [...(draftPlan?.phases || [])]
                          newPhases[i] = { ...newPhases[i], tasks: [...(newPhases[i].tasks || []), ""] }
                          setDraftPlan(d => d ? { ...d, phases: newPhases } : d)
                        }}
                        className="flex items-center gap-1 text-[10px] mt-1"
                        style={{ color: "var(--lavender)" }}
                      >
                        <Plus className="h-3 w-3" /> 添加任务
                      </button>
                    )}
                    {isEditing ? (
                      <div className="mt-1">
                        <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>每日重点：</span>
                        <input
                          value={phase.daily_focus || ""}
                          onChange={e => {
                            const newPhases = [...(draftPlan?.phases || [])]
                            newPhases[i] = { ...newPhases[i], daily_focus: e.target.value }
                            setDraftPlan(d => d ? { ...d, phases: newPhases } : d)
                          }}
                          className="w-full mt-1 px-2 py-1 rounded border outline-none text-xs"
                          style={{ borderColor: "var(--border)", background: "var(--bg-card)", color: "var(--text)" }}
                        />
                      </div>
                    ) : (
                      phase.daily_focus && <p className="text-xs" style={{ color: "var(--text-light)" }}>每日重点：{phase.daily_focus}</p>
                    )}
                  </div>
                ))}
                {plan.daily_schedule && (
                  <div className="grid grid-cols-3 gap-2">
                    {[{ k: "morning", l: "上午" }, { k: "afternoon", l: "下午" }, { k: "evening", l: "晚上" }].map(s => (
                      <div key={s.k} className="rounded-lg p-2.5" style={{ background: "var(--bg-soft)" }}>
                        <p className="text-xs font-medium mb-1" style={{ color: "var(--olive-dark)" }}>{s.l}</p>
                        {isEditing ? (
                          <Textarea
                            value={draftPlan?.daily_schedule?.[s.k as "morning"] || ""}
                            onChange={e => setDraftPlan(d => d ? {
                              ...d,
                              daily_schedule: { ...d.daily_schedule, [s.k]: e.target.value }
                            } : d)}
                            className="min-h-[60px] text-xs"
                          />
                        ) : (
                          <p className="text-xs leading-relaxed" style={{ color: "var(--text-muted)" }}>{plan.daily_schedule[s.k as "morning" | "afternoon" | "evening"]}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {plan.tips?.length > 0 && (
                  <div className="rounded-lg p-3" style={{ background: "var(--amber-light)" }}>
                    <p className="text-xs font-medium mb-1.5" style={{ color: "var(--amber)" }}>备考建议</p>
                    <ul className="space-y-1">
                      {(isEditing ? draftPlan?.tips : plan.tips)?.map((t, i) => (
                        <li key={i} className="text-xs flex items-center gap-1.5" style={{ color: "var(--text)" }}>
                          <span>·</span>
                          {isEditing ? (
                            <input
                              value={t}
                              onChange={e => {
                                const newTips = [...(draftPlan?.tips || [])]
                                newTips[i] = e.target.value
                                setDraftPlan(d => d ? { ...d, tips: newTips } : d)
                              }}
                              className="flex-1 px-2 py-0.5 rounded border outline-none text-xs"
                              style={{ borderColor: "var(--border)", background: "var(--bg-card)", color: "var(--text)" }}
                            />
                          ) : <span className="flex-1">{t}</span>}
                          {isEditing && (
                            <button
                              onClick={() => {
                                const newTips = (draftPlan?.tips || []).filter((_, k) => k !== i)
                                setDraftPlan(d => d ? { ...d, tips: newTips } : d)
                              }}
                              className="opacity-50 hover:opacity-100"
                            >
                              <X className="h-3 w-3" style={{ color: "var(--terracotta)" }} />
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                    {isEditing && (
                      <button
                        onClick={() => setDraftPlan(d => d ? { ...d, tips: [...(d.tips || []), ""] } : d)}
                        className="flex items-center gap-1 text-[10px] mt-1"
                        style={{ color: "var(--amber)" }}
                      >
                        <Plus className="h-3 w-3" /> 添加建议
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm flex items-center gap-2"><Zap className="h-4 w-4" style={{ color: "var(--amber)" }} /> 快速记录学习</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <select className={selectClass} style={selectStyle} value={sSubject} onChange={e => setSSubject(e.target.value)}>
                <option value="">科目（可选）</option>
                {data.subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
              <select className={selectClass} style={selectStyle} value={sType} onChange={e => setSType(e.target.value as StudySession["type"])}>
                {Object.entries(SESSION_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <Input type="number" min={5} value={sDuration} onChange={e => setSDuration(Number(e.target.value) || 0)} placeholder="分钟" />
            </div>
            <Input placeholder="学习内容简述..." value={sContent} onChange={e => setSContent(e.target.value)} />
            <Button onClick={addSession} disabled={sDuration <= 0 || !sContent.trim()} size="sm" className="gap-1">
              <Plus className="h-3.5 w-3.5" /> 记录
            </Button>
          </CardContent>
        </Card>
      </div>

      <div>
        <Card>
          <CardHeader><CardTitle className="text-sm flex items-center gap-2"><Clock className="h-4 w-4" style={{ color: "var(--olive)" }} /> 今日记录</CardTitle></CardHeader>
          <CardContent>
            {todaySessions.length === 0 ? (
              <p className="text-xs text-center py-6" style={{ color: "var(--text-light)" }}>今日还没有学习记录</p>
            ) : (
              <div className="space-y-2">
                {todaySessions.map(s => (
                  <div key={s.id} className="group rounded-lg p-2.5" style={{ background: "var(--bg-soft)" }}>
                    <div className="flex items-center justify-between mb-1">
                      <Badge variant="secondary">{SESSION_TYPE_LABELS[s.type]}</Badge>
                      <div className="flex items-center gap-1">
                        <span className="text-xs font-bold" style={{ color: "var(--olive-dark)" }}>{s.duration}min</span>
                        <button onClick={() => deleteSession(s.id)} className="p-0.5 rounded opacity-0 group-hover:opacity-100 hover:bg-[var(--bg-card)]">
                          <Trash2 className="h-3 w-3" style={{ color: "var(--terracotta)" }} />
                        </button>
                      </div>
                    </div>
                    {s.subjectId && <p className="text-xs mb-0.5" style={{ color: "var(--lavender)" }}>{data.subjects.find(x => x.id === s.subjectId)?.name}</p>}
                    <p className="text-xs" style={{ color: "var(--text)" }}>{s.content}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

      </div>
    </div>
  )
}

// ─── 统计复盘 Tab ─────────────────────────

function StatsTab({ data, update }: { data: ExamProject; update: (patch: Partial<ExamProject>) => void }) {
  const [weakness, setWeakness] = useState<WeaknessAnalysis | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [mName, setMName] = useState("")
  const [mDate, setMDate] = useState(new Date().toISOString().slice(0, 10))
  const [mScores, setMScores] = useState<{ subjectId: string; score: number; total: number }[]>([])
  const [mNotes, setMNotes] = useState("")

  const stats = getStudyStats(data.sessions)
  const mastery = getMasteryStats(data.subjects)
  const subjectName = (id: string) => data.subjects.find(s => s.id === id)?.name || "未知"
  const maxDay = Math.max(1, ...Object.values(stats.byDay))

  const masterySegments = (() => {
    const segs = [
      { value: mastery.mastered, color: "var(--olive-dark)" },
      { value: mastery.learning, color: "var(--amber)" },
      { value: mastery.needsReview, color: "var(--terracotta)" },
      { value: mastery.notStarted, color: "var(--slate)" },
    ].filter(s => s.value > 0)
    const total = segs.reduce((sum, s) => sum + s.value, 0) || 1
    let offset = 0
    return segs.map(s => { const pct = (s.value / total) * 100; const seg = { ...s, pct, start: offset }; offset += pct; return seg })
  })()

  const analyzeWeakness = async () => {
    setLoading(true); setError("")
    try {
      const subjectNames: Record<string, string> = {}
      data.subjects.forEach(s => { subjectNames[s.id] = s.name })
      const res = await fetch("/api/exam", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "analyze_weakness",
          data: {
            subjects: data.subjects.map(s => ({
              name: s.name,
              chapters: s.chapters.map(c => ({ name: c.name, points: c.points.map(p => ({ title: p.title, mastery: p.mastery })) })),
            })),
            wrongQuestions: data.wrongQuestions.map(q => ({ question: q.question, subjectId: q.subjectId })),
            mockExams: data.mockExams, subjectNames,
          },
        }),
      })
      const json = await res.json()
      if (json.success) setWeakness(json.data as WeaknessAnalysis)
      else setError(json.error || "分析失败")
    } catch { setError("网络错误") } finally { setLoading(false) }
  }

  const setScore = (subjectId: string, field: "score" | "total", value: number) =>
    setMScores(prev => {
      const existing = prev.find(s => s.subjectId === subjectId)
      if (existing) return prev.map(s => s.subjectId === subjectId ? { ...s, [field]: value } : s)
      const base = { subjectId, score: 0, total: 100 }
      return [...prev, { ...base, [field]: value }]
    })
  const getScore = (subjectId: string, field: "score" | "total") =>
    mScores.find(s => s.subjectId === subjectId)?.[field] ?? ""

  const addMockExam = () => {
    if (!mName.trim() || mScores.length === 0) return
    const totalScore = mScores.reduce((sum, s) => sum + s.score, 0)
    const exam: MockExam = {
      id: genId("mock"), date: mDate, name: mName.trim(), scores: mScores,
      totalScore, notes: mNotes.trim() || undefined, createdAt: new Date().toISOString(),
    }
    update({ mockExams: [exam, ...data.mockExams] })
    setMName(""); setMScores([]); setMNotes("")
  }
  const deleteMockExam = (id: string) => update({ mockExams: data.mockExams.filter(m => m.id !== id) })

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-4 gap-4">
        <Card><CardContent className="p-4">
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>今日</p>
          <p className="text-2xl font-bold" style={{ color: "var(--olive-dark)" }}>{stats.todayMinutes}<span className="text-sm font-normal" style={{ color: "var(--text-light)" }}> min</span></p>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>本周</p>
          <p className="text-2xl font-bold" style={{ color: "var(--olive-dark)" }}>{stats.weekMinutes}<span className="text-sm font-normal" style={{ color: "var(--text-light)" }}> min</span></p>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>总计</p>
          <p className="text-2xl font-bold" style={{ color: "var(--olive-dark)" }}>{stats.totalMinutes}<span className="text-sm font-normal" style={{ color: "var(--text-light)" }}> min</span></p>
        </CardContent></Card>
        <Card><CardContent className="p-4">
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>学习次数</p>
          <p className="text-2xl font-bold" style={{ color: "var(--olive-dark)" }}>{stats.totalSessions}</p>
        </CardContent></Card>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <Card>
          <CardHeader><CardTitle className="text-sm flex items-center gap-2"><BarChart3 className="h-4 w-4" style={{ color: "var(--olive)" }} /> 近 7 天学习时长</CardTitle></CardHeader>
          <CardContent>
            <div className="flex items-end justify-between gap-2 h-40">
              {Object.entries(stats.byDay).map(([day, minutes]) => {
                const h = Math.max(4, (minutes / maxDay) * 100)
                return (
                  <div key={day} className="flex-1 flex flex-col items-center gap-1">
                    <span className="text-[10px]" style={{ color: minutes > 0 ? "var(--olive-dark)" : "var(--text-light)" }}>{minutes}</span>
                    <div className="w-full rounded-t-md transition-all" style={{ height: `${h}%`, background: minutes > 0 ? "var(--olive)" : "var(--bg-soft)", minHeight: "4px" }} />
                    <span className="text-[10px]" style={{ color: "var(--text-light)" }}>{day.slice(5)}</span>
                  </div>
                )
              })}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm flex items-center gap-2"><Award className="h-4 w-4" style={{ color: "var(--olive)" }} /> 掌握度分布</CardTitle></CardHeader>
          <CardContent>
            {mastery.total === 0 ? (
              <p className="text-sm text-center py-8" style={{ color: "var(--text-light)" }}>暂无知识点数据</p>
            ) : (
              <div className="flex items-center gap-6">
                <div className="relative w-32 h-32 shrink-0">
                  <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                    {masterySegments.map((seg, i) => {
                      const circumference = 2 * Math.PI * 15.9155
                      const dash = (seg.pct / 100) * circumference
                      return (
                        <circle key={i} cx="18" cy="18" r="15.9155" fill="none" stroke={seg.color} strokeWidth="4"
                          strokeDasharray={`${dash} ${circumference - dash}`}
                          strokeDashoffset={-((seg.start / 100) * circumference)} />
                      )
                    })}
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center flex-col">
                    <span className="text-xl font-bold" style={{ color: "var(--text)" }}>{mastery.masteryRate}%</span>
                    <span className="text-[10px]" style={{ color: "var(--text-light)" }}>掌握率</span>
                  </div>
                </div>
                <div className="space-y-1.5 flex-1">
                  {[
                    { l: "已掌握", v: mastery.mastered, c: "var(--olive-dark)" },
                    { l: "学习中", v: mastery.learning, c: "var(--amber)" },
                    { l: "需复习", v: mastery.needsReview, c: "var(--terracotta)" },
                    { l: "未开始", v: mastery.notStarted, c: "var(--slate)" },
                  ].map(item => (
                    <div key={item.l} className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ background: item.c }} />
                        <span style={{ color: "var(--text-muted)" }}>{item.l}</span>
                      </div>
                      <span className="font-medium" style={{ color: "var(--text)" }}>{item.v}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2 space-y-4">
          <Card>
            <CardHeader><CardTitle className="text-sm flex items-center gap-2"><Award className="h-4 w-4" style={{ color: "var(--amber)" }} /> 模考成绩</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="rounded-lg p-3 space-y-2" style={{ background: "var(--bg-soft)" }}>
                <div className="grid grid-cols-2 gap-2">
                  <Input placeholder="模考名称，如：2025年真题第一套" value={mName} onChange={e => setMName(e.target.value)} />
                  <Input type="date" value={mDate} onChange={e => setMDate(e.target.value)} />
                </div>
                {data.subjects.map(s => (
                  <div key={s.id} className="flex items-center gap-2">
                    <span className="text-xs w-20 truncate" style={{ color: "var(--text-muted)" }}>{s.name}</span>
                    <Input type="number" placeholder="得分" value={getScore(s.id, "score")} onChange={e => setScore(s.id, "score", Number(e.target.value) || 0)} className="h-8 text-xs" />
                    <span className="text-xs" style={{ color: "var(--text-light)" }}>/</span>
                    <Input type="number" placeholder="满分" value={getScore(s.id, "total")} onChange={e => setScore(s.id, "total", Number(e.target.value) || 0)} className="h-8 text-xs" />
                  </div>
                ))}
                <Input placeholder="备注（可选）" value={mNotes} onChange={e => setMNotes(e.target.value)} />
                <Button onClick={addMockExam} disabled={!mName.trim() || mScores.length === 0} size="sm" className="gap-1">
                  <Plus className="h-3.5 w-3.5" /> 添加模考
                </Button>
              </div>

              {data.mockExams.length === 0 ? (
                <p className="text-sm text-center py-4" style={{ color: "var(--text-light)" }}>还没有模考记录</p>
              ) : (
                <div className="space-y-2">
                  {data.mockExams.map(m => (
                    <div key={m.id} className="group rounded-lg border p-3" style={{ borderColor: "var(--border-light)" }}>
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm" style={{ color: "var(--text)" }}>{m.name}</span>
                          <Badge variant="outline">{m.date.slice(0, 10)}</Badge>
                          <span className="text-sm font-bold" style={{ color: "var(--olive-dark)" }}>总分 {m.totalScore}</span>
                        </div>
                        <button onClick={() => deleteMockExam(m.id)} className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-[var(--bg-hover)]">
                          <Trash2 className="h-3.5 w-3.5" style={{ color: "var(--terracotta)" }} />
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {m.scores.map((s, i) => (
                          <Badge key={i} variant="secondary">{subjectName(s.subjectId)} {s.score}/{s.total}</Badge>
                        ))}
                      </div>
                      {m.notes && <p className="mt-1.5 text-xs" style={{ color: "var(--text-muted)" }}>{m.notes}</p>}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div>
          <Card style={{ borderColor: "var(--rose-light)" }}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm flex items-center gap-2"><TrendingUp className="h-4 w-4" style={{ color: "var(--rose)" }} /> AI 薄弱点分析</CardTitle>
                <Button onClick={analyzeWeakness} disabled={loading} size="sm" variant="outline" className="gap-1 h-7 text-xs">
                  {loading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />} 分析
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {error && <p className="text-sm" style={{ color: "var(--terracotta)" }}>{error}</p>}
              {!weakness && !loading && !error && (
                <p className="text-xs py-4 text-center" style={{ color: "var(--text-light)" }}>点击“分析”，AI 将根据错题、模考和掌握度分析薄弱点</p>
              )}
              {weakness && (
                <div className="space-y-3">
                  <p className="text-xs leading-relaxed" style={{ color: "var(--text)" }}>{weakness.weakness_summary}</p>
                  {weakness.priority_subjects?.length > 0 && (
                    <div>
                      <p className="text-xs font-medium mb-1" style={{ color: "var(--rose)" }}>优先复习</p>
                      <div className="flex flex-wrap gap-1">
                        {weakness.priority_subjects.map((s, i) => <Badge key={i} style={{ background: "var(--rose-light)", color: "var(--rose)" }}>{s}</Badge>)}
                      </div>
                    </div>
                  )}
                  {weakness.suggestions?.length > 0 && (
                    <div className="space-y-2">
                      {weakness.suggestions.map((s, i) => (
                        <div key={i} className="rounded-md p-2" style={{ background: "var(--bg-soft)" }}>
                          <p className="text-xs font-medium" style={{ color: "var(--text)" }}>{s.area}</p>
                          <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>{s.problem}</p>
                          <p className="text-xs mt-1" style={{ color: "var(--olive-dark)" }}>→ {s.action}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  {weakness.review_plan && (
                    <div className="rounded-md p-2" style={{ background: "var(--lavender-light)" }}>
                      <p className="text-xs font-medium mb-1" style={{ color: "var(--lavender)" }}>复习计划</p>
                      <p className="text-xs leading-relaxed" style={{ color: "var(--text)" }}>{weakness.review_plan}</p>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
