/**
 * 考试中心 - 本地存储层
 * 支持多门考试并行备考
 */

const STORAGE_KEY = "exam-center-data"

export type MasteryLevel = "not_started" | "learning" | "mastered" | "needs_review"

export interface KnowledgePoint {
  id: string
  title: string
  content: string
  mastery: MasteryLevel
  lastReviewed?: string
  nextReview?: string
  createdAt: string
}

export interface ExamChapter {
  id: string
  name: string
  points: KnowledgePoint[]
  locked?: boolean
  source?: "manual" | "ai"
}

export interface ExamSubject {
  id: string
  name: string
  chapters: ExamChapter[]
}

export interface WrongQuestion {
  id: string
  subjectId: string
  chapterId?: string
  pointId?: string
  question: string
  answer: string
  analysis?: string
  reviewCount: number
  nextReview: string
  lastReviewed?: string
  easeFactor: number
  interval: number
  createdAt: string
}

export interface StudySession {
  id: string
  date: string
  subjectId?: string
  duration: number
  content: string
  type: "study" | "practice" | "review" | "mock_exam"
  createdAt: string
}

export interface MockExam {
  id: string
  date: string
  name: string
  scores: { subjectId: string; score: number; total: number }[]
  totalScore: number
  notes?: string
  createdAt: string
}

export interface StudyPlanRecord {
  id: string
  plan: any
  locked: boolean
  createdAt: string
}

export interface Highlight {
  id: string
  start: number
  end: number
  text: string
  color: string
  note?: string
  createdAt: string
  pageIndex?: number
  rect?: { left: number; top: number; width: number; height: number }
}

export interface StudyNote {
  id: string
  materialId: string
  content: string
  linkedHighlightId?: string
  createdAt: string
  updatedAt: string
}

export interface StudyMaterial {
  id: string
  fileName: string
  filePath?: string
  fileType: string
  fileSize?: number
  extractedText: string
  hasText: boolean
  subjectId?: string
  chapterId?: string
  pointId?: string
  autoClassified?: boolean
  classificationConfidence?: number
  highlights: Highlight[]
  notes: StudyNote[]
  readProgress: number
  lastReadAt?: string
  createdAt: string
}

export interface ExamTarget {
  examType: string
  examDate: string
  dailyGoal: number
  practiceUrl?: string
  practiceLabel?: string
}

/** 单个考试项目 */
export interface ExamProject {
  id: string
  target: ExamTarget
  subjects: ExamSubject[]
  wrongQuestions: WrongQuestion[]
  sessions: StudySession[]
  mockExams: MockExam[]
  studyPlans: StudyPlanRecord[]
  materials: StudyMaterial[]
  createdAt: string
}

/** 顶层数据：包含所有考试项目 */
export interface ExamData {
  projects: ExamProject[]
  activeProjectId: string | null
}

const DEFAULT_DATA: ExamData = {
  projects: [],
  activeProjectId: null,
}

function isBrowser() {
  return typeof window !== "undefined"
}

export function getExamData(): ExamData {
  if (!isBrowser()) return DEFAULT_DATA
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_DATA
    const parsed = JSON.parse(raw)

    // 迁移旧格式（顶层有 target 字段，无 projects）
    if (parsed.target !== undefined && !parsed.projects) {
      const oldData = parsed as {
        target: ExamTarget | null
        subjects: ExamSubject[]
        wrongQuestions: WrongQuestion[]
        sessions: StudySession[]
        mockExams: MockExam[]
      }
      const projects: ExamProject[] = oldData.target
        ? [{
            id: genId("proj"),
            target: oldData.target,
            subjects: oldData.subjects || [],
            wrongQuestions: oldData.wrongQuestions || [],
            sessions: oldData.sessions || [],
            mockExams: oldData.mockExams || [],
            studyPlans: [],
            materials: [],
            createdAt: new Date().toISOString(),
          }]
        : []
      const migrated: ExamData = {
        projects,
        activeProjectId: projects.length > 0 ? projects[0].id : null,
      }
      saveExamData(migrated)
      return migrated
    }

    return { ...DEFAULT_DATA, ...parsed }
  } catch {
    return DEFAULT_DATA
  }
}

export function saveExamData(data: ExamData) {
  if (!isBrowser()) return
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  window.dispatchEvent(new Event("exam-data-updated"))
}

export function genId(prefix = "id"): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
}

/** 获取当前激活的考试项目 */
export function getActiveProject(data: ExamData): ExamProject | null {
  if (!data.activeProjectId) return null
  return data.projects.find(p => p.id === data.activeProjectId) || null
}

/** 创建新考试项目 */
export function createProject(target: ExamTarget, subjects: ExamSubject[]): ExamProject {
  return {
    id: genId("proj"),
    target,
    subjects,
    wrongQuestions: [],
    sessions: [],
    mockExams: [],
    studyPlans: [],
    materials: [],
    createdAt: new Date().toISOString(),
  }
}

// ─── 艾宾浩斯遗忘曲线复习调度 (简化版 SM-2) ────

const REVIEW_INTERVALS = [1, 2, 4, 7, 15, 30, 60]

export function scheduleNextReview(question: WrongQuestion, correct: boolean): string {
  if (!correct) {
    return new Date(Date.now() + 1 * 86400000).toISOString()
  }
  const nextIndex = Math.min(question.reviewCount, REVIEW_INTERVALS.length - 1)
  const days = REVIEW_INTERVALS[nextIndex]
  return new Date(Date.now() + days * 86400000).toISOString()
}

export function getTodayReviewQuestions(questions: WrongQuestion[]): WrongQuestion[] {
  const today = new Date().toISOString().slice(0, 10)
  return questions.filter(q => q.nextReview.slice(0, 10) <= today)
}

// ─── 预设考试科目模板 ─────────────────────

export const EXAM_TEMPLATES: Record<string, string[]> = {
  "法考": ["刑法", "民法", "刑诉法", "民诉法", "行政法", "商经法", "三国法", "理论法"],
  "CPA": ["会计", "审计", "税法", "经济法", "财务成本管理", "公司战略与风险管理"],
  "考研": ["政治", "英语", "数学", "专业课"],
  "考公": ["行测", "申论"],
  "自定义": [],
}

// ─── 统计辅助 ───────────────────────────

export function getMasteryStats(subjects: ExamSubject[]) {
  let total = 0
  let mastered = 0
  let learning = 0
  let notStarted = 0
  let needsReview = 0

  for (const subject of subjects) {
    for (const chapter of subject.chapters) {
      for (const point of chapter.points) {
        total++
        if (point.mastery === "mastered") mastered++
        else if (point.mastery === "learning") learning++
        else if (point.mastery === "needs_review") needsReview++
        else notStarted++
      }
    }
  }

  return { total, mastered, learning, notStarted, needsReview, masteryRate: total > 0 ? Math.round((mastered / total) * 100) : 0 }
}

export function getStudyStats(sessions: StudySession[]) {
  const now = new Date()
  const todayStr = now.toISOString().slice(0, 10)
  const weekAgo = new Date(now.getTime() - 7 * 86400000)

  const todayMinutes = sessions
    .filter(s => s.date.slice(0, 10) === todayStr)
    .reduce((sum, s) => sum + s.duration, 0)

  const weekMinutes = sessions
    .filter(s => new Date(s.date) >= weekAgo)
    .reduce((sum, s) => sum + s.duration, 0)

  const totalMinutes = sessions.reduce((sum, s) => sum + s.duration, 0)

  const byDay: Record<string, number> = {}
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400000)
    const key = d.toISOString().slice(0, 10)
    byDay[key] = 0
  }
  for (const s of sessions) {
    const key = s.date.slice(0, 10)
    if (key in byDay) byDay[key] += s.duration
  }

  return {
    todayMinutes,
    weekMinutes,
    totalMinutes,
    byDay,
    totalSessions: sessions.length,
  }
}
