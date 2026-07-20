"use client"

import { useState, useRef, useCallback, useEffect } from "react"
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  Upload, FileText, BookOpen, Trash2, X, Plus,
  Clock, ChevronDown, ChevronRight, Palette, Pencil,
  Highlighter, Search, Folder, Tag, Sparkles, Loader2,
  ArrowLeft, Save, MessageSquare, Send, Bot, User,
  BookType, FileImage, Type,
} from "lucide-react"
import {
  genId,
  type ExamProject,
  type StudyMaterial,
  type Highlight,
  type StudyNote,
  type ExamSubject,
  type ExamChapter,
} from "@/lib/exam-store"
import { extractFileContent, type ExtractProgress } from "@/lib/file-extract"

// 内存中缓存原始 File 对象和渲染后的页面数据
const fileCache = new Map<string, { file: File; pages: any[] }>()

// 从 sessionStorage 恢复缓存（页面刷新后）
function restoreCache() {
  try {
    const cached = sessionStorage.getItem("exam-pdf-cache")
    if (cached) {
      const data = JSON.parse(cached) as Record<string, { pages: any[] }>
      for (const [id, item] of Object.entries(data)) {
        if (item.pages && item.pages.length > 0) {
          fileCache.set(id, { file: null as any, pages: item.pages })
        }
      }
    }
  } catch {
    // 忽略解析错误
  }
}

// 保存缓存到 sessionStorage
function saveCache() {
  try {
    const data: Record<string, { pages: any[] }> = {}
    fileCache.forEach((value, key) => {
      if (value.pages && value.pages.length > 0) {
        data[key] = { pages: value.pages }
      }
    })
    sessionStorage.setItem("exam-pdf-cache", JSON.stringify(data))
  } catch {
    // 忽略存储错误
  }
}

// 初始化恢复缓存
restoreCache()

const HIGHLIGHT_COLORS = [
  { name: "黄色", value: "#FFEB3B", bg: "bg-yellow-200" },
  { name: "绿色", value: "#8BC34A", bg: "bg-green-200" },
  { name: "蓝色", value: "#64B5F6", bg: "bg-blue-200" },
  { name: "粉色", value: "#F48FB1", bg: "bg-pink-200" },
  { name: "紫色", value: "#CE93D8", bg: "bg-purple-200" },
]

const materialTypeLabel = (type: string) => {
  const map: Record<string, string> = {
    pdf: "PDF",
    docx: "Word",
    doc: "Word",
    txt: "文本",
    md: "Markdown",
  }
  return map[type.toLowerCase()] || type.toUpperCase()
}

export function MaterialsTab({
  data: project,
  update,
}: {
  data: ExamProject
  update: (patch: Partial<ExamProject>) => void
}) {
  const [readingMaterial, setReadingMaterial] = useState<StudyMaterial | null>(null)
  const [filterSubject, setFilterSubject] = useState<string>("")
  const [search, setSearch] = useState("")
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState("")
  const [extractProgress, setExtractProgress] = useState<ExtractProgress | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // 多文件上传时的累计状态
  const [batchInfo, setBatchInfo] = useState<{ total: number; current: number; fileName: string } | null>(null)
  // 缓存多文件上传过程中累积的 subjects 和 materials
  const batchAccumRef = useRef<{ subjects: ExamSubject[]; materials: StudyMaterial[] }>({ subjects: [], materials: [] })

  const subjectName = (id: string) => project.subjects.find(s => s.id === id)?.name || "未分类"
  const chapterName = (subjectId: string, chapterId: string) =>
    project.subjects.find(s => s.id === subjectId)?.chapters.find(c => c.id === chapterId)?.name || ""

  const filteredMaterials = (project.materials || []).filter(m => {
    if (filterSubject && m.subjectId !== filterSubject) return false
    if (search && !m.fileName.toLowerCase().includes(search.toLowerCase())) return false
    return true
  })

  /** 处理单个文件：提取内容、生成知识树、返回新增的 subjects 和 material */
  async function processOneFile(
    file: File,
    existingSubjects: { id: string; name: string }[],
    onProgress: (p: ExtractProgress) => void
  ): Promise<{ subjects: ExamSubject[]; material: StudyMaterial }> {
    const result = await extractFileContent(file, onProgress)

    const newMaterial: StudyMaterial = {
      id: genId("mat"),
      fileName: file.name,
      fileType: result.fileType,
      fileSize: file.size,
      extractedText: result.text,
      hasText: result.hasText,
      highlights: [],
      notes: [],
      readProgress: 0,
      createdAt: new Date().toISOString(),
    }

    // 缓存原始文件和渲染数据
    fileCache.set(newMaterial.id, { file, pages: [] })

    const newSubjects: ExamSubject[] = []

    // 从资料内容 AI 自动生成知识树
    if (result.hasText && result.text.length > 200) {
      try {
        onProgress({ stage: "extracting", message: "AI 正在分析资料并生成知识树...", percent: 80 })

        const res = await fetch("/api/exam", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "generate_knowledge_tree",
            data: {
              fileName: file.name,
              text: result.text.substring(0, 8000),
              existingSubjects,
            },
          }),
        })
        const d = await res.json()

        if (d.success && d.data?.subjects?.length > 0) {
          for (const s of d.data.subjects as any[]) {
            const subject: ExamSubject = {
              id: genId("subj"),
              name: s.name,
              chapters: (s.chapters || []).map((c: any) => ({
                id: genId("chap"),
                name: c.name,
                points: (c.points || []).map((p: any) => ({
                  id: genId("point"),
                  title: p.title,
                  content: p.content || "",
                  mastery: "not_started" as const,
                  createdAt: new Date().toISOString(),
                })),
                source: "ai" as const,
              })),
            }
            newSubjects.push(subject)
          }

          // 关联资料归到第一个科目的第一章
          newMaterial.subjectId = newSubjects[0].id
          newMaterial.chapterId = newSubjects[0].chapters[0]?.id
          newMaterial.autoClassified = true
          newMaterial.classificationConfidence = 0.85
        }
      } catch {
        // 生成失败，降级到普通添加
      }
    }

    // 降级：知识树为空时创建默认科目
    if (!newMaterial.subjectId) {
      const baseSubjects = [...existingSubjects.map(s => {
        const found = project.subjects.find(ps => ps.id === s.id)
        return found
      }).filter(Boolean) as ExamSubject[]]

      if (baseSubjects.length === 0 && newSubjects.length === 0) {
        const defaultSubject: ExamSubject = {
          id: genId("subj"),
          name: "学习资料",
          chapters: [{
            id: genId("chap"),
            name: "通用资料",
            points: [],
          }],
        }
        newSubjects.push(defaultSubject)
        newMaterial.subjectId = defaultSubject.id
        newMaterial.chapterId = defaultSubject.chapters[0].id
        newMaterial.autoClassified = true
        newMaterial.classificationConfidence = 0.5
      } else if (newSubjects.length > 0) {
        newMaterial.subjectId = newSubjects[0].id
        newMaterial.chapterId = newSubjects[0].chapters[0]?.id
      } else {
        // 归入第一个已有科目
        newMaterial.subjectId = baseSubjects[0].id
        newMaterial.chapterId = baseSubjects[0].chapters[0]?.id
      }
    }

    return { subjects: newSubjects, material: newMaterial }
  }

  /** 处理多文件上传 */
  async function handleFiles(files: FileList | File[]) {
    const fileArr = Array.from(files)
    if (fileArr.length === 0) return

    setUploading(true)
    setUploadError("")
    batchAccumRef.current = { subjects: [], materials: [] }
    setBatchInfo({ total: fileArr.length, current: 0, fileName: fileArr[0].name })

    try {
      for (let i = 0; i < fileArr.length; i++) {
        const file = fileArr[i]
        setBatchInfo({ total: fileArr.length, current: i, fileName: file.name })
        setExtractProgress({ stage: "reading", message: `正在处理 ${file.name}（${i + 1}/${fileArr.length}）...`, percent: 5 })

        // 累计的已有科目（项目原有 + 本次批次新增）
        const accumulatedSubjects = [
          ...project.subjects,
          ...batchAccumRef.current.subjects,
        ].map(s => ({ id: s.id, name: s.name }))

        const { subjects, material } = await processOneFile(file, accumulatedSubjects, (p) => {
          setExtractProgress({
            ...p,
            message: `[${i + 1}/${fileArr.length}] ${p.message}`,
          })
        })

        batchAccumRef.current.subjects.push(...subjects)
        batchAccumRef.current.materials.push(material)
      }

      // 全部处理完成，一次性更新
      const finalSubjects = [...project.subjects, ...batchAccumRef.current.subjects]
      const finalMaterials = [...batchAccumRef.current.materials.reverse(), ...(project.materials || [])]
      update({ subjects: finalSubjects, materials: finalMaterials })

      setBatchInfo(null)
    } catch (err) {
      setUploadError("文件处理失败：" + (err instanceof Error ? err.message : "未知错误"))
    } finally {
      setUploading(false)
      setExtractProgress(null)
      setBatchInfo(null)
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0) return
    handleFiles(files)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragOver(false)
    if (uploading) return
    const files = e.dataTransfer.files
    if (files && files.length > 0) {
      handleFiles(files)
    }
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!uploading) setDragOver(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragOver(false)
  }

  const handleDelete = (id: string) => {
    if (!confirm("确定要删除这份资料吗？此操作不可撤销。")) return
    fileCache.delete(id)
    update({ materials: (project.materials || []).filter(m => m.id !== id) })
  }

  const openReader = (material: StudyMaterial) => {
    setReadingMaterial(material)
  }

  const updateMaterial = (material: StudyMaterial) => {
    update({
      materials: (project.materials || []).map(m => m.id === material.id ? material : m),
    })
    setReadingMaterial(material)
  }

  if (readingMaterial) {
    return (
      <MaterialReader
        material={readingMaterial}
        project={project}
        onClose={() => setReadingMaterial(null)}
        onUpdate={updateMaterial}
      />
    )
  }

  return (
    <div className="grid grid-cols-3 gap-6">
      <div className="col-span-2 space-y-4">
        {/* 上传区域 */}
        <Card style={{ borderColor: "var(--olive-light)" }}>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Upload className="h-4 w-4" style={{ color: "var(--olive-dark)" }} />
              上传学习资料
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {/* 拖拽上传区域 */}
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onClick={() => !uploading && fileInputRef.current?.click()}
              className="rounded-xl border-2 border-dashed transition-all cursor-pointer p-6 text-center"
              style={{
                borderColor: dragOver ? "var(--olive)" : "var(--border)",
                background: dragOver ? "var(--olive-light)" : "var(--bg-soft)",
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.docx,.doc,.txt,.md,.png,.jpg,.jpeg,.gif,.bmp,.webp"
                multiple
                onChange={handleUpload}
                className="hidden"
              />
              <div className="flex flex-col items-center gap-2">
                <div
                  className="w-12 h-12 rounded-full flex items-center justify-center"
                  style={{ background: "var(--olive-light)" }}
                >
                  {uploading
                    ? <Loader2 className="h-6 w-6 animate-spin" style={{ color: "var(--olive-dark)" }} />
                    : <Upload className="h-6 w-6" style={{ color: "var(--olive-dark)" }} />
                  }
                </div>
                <p className="text-sm font-medium" style={{ color: "var(--text)" }}>
                  {uploading
                    ? (batchInfo ? `正在处理 ${batchInfo.current + 1}/${batchInfo.total}：${batchInfo.fileName}` : "上传中...")
                    : "拖拽文件到此处，或点击选择"
                  }
                </p>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  支持多文件同时上传 · PDF（含扫描版）、Word、TXT、图片（OCR 识别）
                </p>
              </div>
            </div>
            {extractProgress && (
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs" style={{ color: "var(--olive-dark)" }}>
                  <Loader2 className="h-3 w-3 animate-spin" />
                  <span>{extractProgress.message}</span>
                  {extractProgress.percent !== undefined && (
                    <span className="ml-auto font-medium">{extractProgress.percent}%</span>
                  )}
                </div>
                {extractProgress.percent !== undefined && (
                  <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--bg-soft)" }}>
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{ width: `${extractProgress.percent}%`, background: "var(--olive)" }}
                    />
                  </div>
                )}
              </div>
            )}
            {uploadError && <p className="text-xs" style={{ color: "var(--terracotta)" }}>{uploadError}</p>}
            <p className="text-xs" style={{ color: "var(--text-light)" }}>
              💡 上传后 AI 自动从资料内容生成知识树（科目-章节-知识点），阅读时可随时问 AI
            </p>
          </CardContent>
        </Card>

        {/* 资料列表 */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm flex items-center gap-2">
              <FileText className="h-4 w-4" style={{ color: "var(--slate)" }} />
              我的资料（{(project.materials || []).length} 份）
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5" style={{ color: "var(--text-light)" }} />
                <Input
                  placeholder="搜索资料..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  className="pl-8 py-1.5 h-9 text-sm"
                />
              </div>
              <select
                value={filterSubject}
                onChange={e => setFilterSubject(e.target.value)}
                className="h-9 rounded-lg border px-3 text-sm"
                style={{ borderColor: "var(--border)", background: "var(--bg-card)", color: "var(--text)" }}
              >
                <option value="">全部科目</option>
                {project.subjects.map(s => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>

            {filteredMaterials.length === 0 ? (
              <div className="text-center py-12">
                <BookOpen className="h-8 w-8 mx-auto" style={{ color: "var(--text-light)" }} />
                <p className="mt-2 text-sm" style={{ color: "var(--text-muted)" }}>
                  {search || filterSubject ? "没有找到匹配的资料" : "还没有上传资料"}
                </p>
                <p className="mt-1 text-xs" style={{ color: "var(--text-light)" }}>
                  点击上方按钮上传你的第一份学习资料
                </p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[500px] overflow-y-auto">
                {filteredMaterials.map(material => (
                  <div
                    key={material.id}
                    className="group p-3 rounded-lg border hover:bg-[var(--bg-hover)]/30 transition-colors cursor-pointer"
                    style={{ borderColor: "var(--border-light)" }}
                    onClick={() => openReader(material)}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className="w-10 h-12 rounded flex items-center justify-center flex-shrink-0"
                        style={{ background: "var(--olive-light)" }}
                      >
                        <FileText className="h-5 w-5" style={{ color: "var(--olive-dark)" }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-sm font-medium truncate" style={{ color: "var(--text)" }}>
                            {material.fileName}
                          </p>
                          <Badge variant="outline" className="text-[10px]">
                            {materialTypeLabel(material.fileType)}
                          </Badge>
                          {material.autoClassified && (
                            <Badge variant="default" className="text-[10px]" style={{ background: "var(--lavender)" }}>
                              <Sparkles className="h-2.5 w-2.5 mr-1" />
                              AI 分类
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          {material.subjectId && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: "var(--bg-soft)", color: "var(--text-muted)" }}>
                              <Folder className="h-2.5 w-2.5 inline mr-1" />
                              {subjectName(material.subjectId)}
                              {material.chapterId && ` · ${chapterName(material.subjectId, material.chapterId)}`}
                            </span>
                          )}
                          <span className="text-[10px]" style={{ color: "var(--text-light)" }}>
                            <Clock className="h-2.5 w-2.5 inline mr-1" />
                            {new Date(material.createdAt).toLocaleDateString("zh-CN")}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 mt-2">
                          <span className="text-[10px]" style={{ color: "var(--text-light)" }}>
                            高亮 {material.highlights.length} · 笔记 {material.notes.length}
                          </span>
                          {material.readProgress > 0 && (
                            <div className="flex-1 max-w-[100px] h-1 rounded-full" style={{ background: "var(--bg-soft)" }}>
                              <div
                                className="h-full rounded-full"
                                style={{ width: `${Math.min(100, material.readProgress)}%`, background: "var(--olive)" }}
                              />
                            </div>
                          )}
                        </div>
                      </div>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDelete(material.id) }}
                        className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-red-50 transition-all"
                        title="删除"
                      >
                        <Trash2 className="h-3.5 w-3.5" style={{ color: "var(--terracotta)" }} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* 右侧信息 */}
      <div className="space-y-4">
        <Card>
          <CardHeader><CardTitle className="text-sm">学习统计</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <div className="flex justify-between text-xs">
              <span style={{ color: "var(--text-muted)" }}>资料总数</span>
              <span style={{ color: "var(--text)" }} className="font-medium">{(project.materials || []).length}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span style={{ color: "var(--text-muted)" }}>高亮标记</span>
              <span style={{ color: "var(--text)" }} className="font-medium">
                {(project.materials || []).reduce((sum, m) => sum + m.highlights.length, 0)}
              </span>
            </div>
            <div className="flex justify-between text-xs">
              <span style={{ color: "var(--text-muted)" }}>学习笔记</span>
              <span style={{ color: "var(--text)" }} className="font-medium">
                {(project.materials || []).reduce((sum, m) => sum + m.notes.length, 0)}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card style={{ borderColor: "var(--lavender-light)" }}>
          <CardHeader><CardTitle className="text-sm flex items-center gap-2"><Sparkles className="h-4 w-4" style={{ color: "var(--lavender)" }} /> AI 功能</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-xs" style={{ color: "var(--text-muted)" }}>
            <p>📚 上传资料后自动分类到知识树</p>
            <p>🖍️ 阅读时高亮标记重点内容</p>
            <p>📝 随时添加学习笔记</p>
            <p>🧠 关联知识点加深记忆</p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

// ─── 资料阅读器 ─────────────────────

function MaterialReader({
  material,
  project,
  onClose,
  onUpdate,
}: {
  material: StudyMaterial
  project: ExamProject
  onClose: () => void
  onUpdate: (m: StudyMaterial) => void
}) {
  const [selectedColor, setSelectedColor] = useState(HIGHLIGHT_COLORS[0].value)
  const [showColorPicker, setShowColorPicker] = useState(false)
  const [showNoteEditor, setShowNoteEditor] = useState(false)
  const [newNote, setNewNote] = useState("")
  const [selectedHighlight, setSelectedHighlight] = useState<Highlight | null>(null)
  const [editingClassification, setEditingClassification] = useState(false)
  const [editSubjectId, setEditSubjectId] = useState(material.subjectId || "")
  const [editChapterId, setEditChapterId] = useState(material.chapterId || "")
  const textRef = useRef<HTMLDivElement>(null)

  // PDF 使用原版模式（保留原始排版和颜色），非PDF使用书籍模式
  const isPdf = material.fileType === "pdf"
  const readMode = isPdf ? "original" : "book" as const

  // AI 问答状态
  const [showAiChat, setShowAiChat] = useState(false)
  const [aiMessages, setAiMessages] = useState<{ role: "user" | "assistant"; content: string }[]>([])
  const [aiInput, setAiInput] = useState("")
  const [aiLoading, setAiLoading] = useState(false)
  const chatEndRef = useRef<HTMLDivElement>(null)

  const subjectName = (id: string) => project.subjects.find(s => s.id === id)?.name || "未分类"
  const getSubjectChapters = (subjectId: string) =>
    project.subjects.find(s => s.id === subjectId)?.chapters || []

  const handleTextSelection = useCallback(() => {
    const selection = window.getSelection()
    if (!selection || selection.isCollapsed) return

    const range = selection.getRangeAt(0)
    const text = selection.toString().trim()
    if (!text) return

    const newHighlight: Highlight = {
      id: genId("hl"),
      start: 0,
      end: 0,
      text,
      color: selectedColor,
      createdAt: new Date().toISOString(),
    }

    const updated = {
      ...material,
      highlights: [...material.highlights, newHighlight],
    }
    onUpdate(updated)
    selection.removeAllRanges()
  }, [material, selectedColor, onUpdate])

  // PDF 原版模式下添加高亮（带位置信息）
  const addPdfHighlight = (text: string, color: string, pageIndex?: number, rect?: { left: number; top: number; width: number; height: number }) => {
    if (!text.trim()) return
    const newHighlight: Highlight = {
      id: genId("hl"),
      start: 0,
      end: 0,
      text,
      color,
      createdAt: new Date().toISOString(),
      pageIndex,
      rect,
    }
    onUpdate({
      ...material,
      highlights: [...material.highlights, newHighlight],
    })
  }

  const deleteHighlight = (id: string) => {
    onUpdate({
      ...material,
      highlights: material.highlights.filter(h => h.id !== id),
      notes: material.notes.filter(n => n.linkedHighlightId !== id),
    })
  }

  const addNote = () => {
    if (!newNote.trim()) return
    const note: StudyNote = {
      id: genId("note"),
      materialId: material.id,
      content: newNote.trim(),
      linkedHighlightId: selectedHighlight?.id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    onUpdate({
      ...material,
      notes: [...material.notes, note],
    })
    setNewNote("")
    setShowNoteEditor(false)
    setSelectedHighlight(null)
  }

  const deleteNote = (id: string) => {
    onUpdate({
      ...material,
      notes: material.notes.filter(n => n.id !== id),
    })
  }

  const saveClassification = () => {
    onUpdate({
      ...material,
      subjectId: editSubjectId || undefined,
      chapterId: editChapterId || undefined,
      autoClassified: false,
    })
    setEditingClassification(false)
  }

  // AI 问答
  const askAi = async () => {
    const q = aiInput.trim()
    if (!q || aiLoading) return

    const userMsg = { role: "user" as const, content: q }
    setAiMessages(prev => [...prev, userMsg])
    setAiInput("")
    setAiLoading(true)

    try {
      const res = await fetch("/api/exam", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ask",
          data: {
            materialName: material.fileName,
            materialText: material.extractedText,
            question: q,
            history: aiMessages.slice(-6).map(m => ({ role: m.role, content: m.content })),
          },
        }),
      })
      const d = await res.json()
      if (d.success && d.data?.reply) {
        setAiMessages(prev => [...prev, { role: "assistant", content: d.data.reply }])
      } else {
        setAiMessages(prev => [...prev, { role: "assistant", content: "抱歉，我暂时无法回答这个问题，请稍后再试。" }])
      }
    } catch {
      setAiMessages(prev => [...prev, { role: "assistant", content: "网络错误，请检查连接后重试。" }])
    } finally {
      setAiLoading(false)
      setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100)
    }
  }

  const displayText = material.extractedText || "（该资料暂无可提取的文本内容）"

  /** 将纯文本按空行分段，返回段落数组（用于书籍式排版） */
  const paragraphs = displayText.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean)

  /** 判断段落是否是标题（短文本、以第X章/节开头等） */
  const isHeading = (text: string): boolean => {
    if (text.length > 50) return false
    return /^(第[一二三四五六七八九十百千\d]+[章节课单元部分])|^[一二三四五六七八九十]+[、.．]|^\d+[\.．]\s|^#{1,6}\s/.test(text)
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[var(--bg-page)]">
      {/* 顶部工具栏 */}
      <div className="flex items-center gap-3 p-4 border-b" style={{ borderColor: "var(--border-light)", background: "var(--bg-card)" }}>
        <Button variant="outline" size="sm" onClick={onClose} className="gap-1">
          <ArrowLeft className="h-4 w-4" /> 返回
        </Button>
        <div className="flex-1 min-w-0">
          <h2 className="text-base font-semibold truncate" style={{ color: "var(--text)" }}>{material.fileName}</h2>
          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
            <Badge variant="outline" className="text-[10px]">{materialTypeLabel(material.fileType)}</Badge>
            {material.subjectId && (
              <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: "var(--bg-soft)", color: "var(--text-muted)" }}>
                <Folder className="h-2.5 w-2.5 inline mr-1" />
                {subjectName(material.subjectId)}
                {material.chapterId && ` · ${getSubjectChapters(material.subjectId).find(c => c.id === material.chapterId)?.name}`}
              </span>
            )}
            <span className="text-[10px]" style={{ color: "var(--text-light)" }}>
              {new Date(material.createdAt).toLocaleDateString("zh-CN")}
            </span>
          </div>
        </div>

        {/* 高亮颜色选择 */}
        <div className="relative">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowColorPicker(!showColorPicker)}
            className="gap-2"
          >
            <div className="w-4 h-4 rounded" style={{ background: selectedColor }} />
            <Highlighter className="h-4 w-4" />
          </Button>
          {showColorPicker && (
            <div className="absolute right-0 top-full mt-2 p-2 rounded-lg border shadow-lg z-10" style={{ background: "var(--bg-card)", borderColor: "var(--border)" }}>
              <p className="text-xs mb-2" style={{ color: "var(--text-muted)" }}>选择高亮颜色</p>
              <div className="flex gap-2">
                {HIGHLIGHT_COLORS.map(c => (
                  <button
                    key={c.value}
                    onClick={() => { setSelectedColor(c.value); setShowColorPicker(false) }}
                    className="w-8 h-8 rounded-full border-2 transition-all"
                    style={{
                      background: c.value,
                      borderColor: selectedColor === c.value ? "var(--text)" : "transparent",
                    }}
                    title={c.name}
                  />
                ))}
              </div>
              <p className="text-[10px] mt-2" style={{ color: "var(--text-light)" }}>选中文字后自动高亮</p>
            </div>
          )}
        </div>



        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowAiChat(!showAiChat)}
          className="gap-1"
          style={showAiChat ? { borderColor: "var(--lavender)", color: "var(--lavender)" } : {}}
        >
          <Bot className="h-4 w-4" /> AI 问答
        </Button>

        <Button variant="outline" size="sm" onClick={() => setShowNoteEditor(true)} className="gap-1">
          <Pencil className="h-4 w-4" /> 笔记
        </Button>
        <Button variant="outline" size="sm" onClick={() => setEditingClassification(true)} className="gap-1">
          <Tag className="h-4 w-4" /> 分类
        </Button>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* 阅读区域 */}
        <div className="flex-1 overflow-y-auto" style={readMode === "original" ? { background: "#525659" } : {}}>
          {readMode === "original" && isPdf ? (
            // PDF 原版展示模式
            <PdfOriginalView
              materialId={material.id}
              fileName={material.fileName}
              highlights={material.highlights}
              onAddHighlight={addPdfHighlight}
              selectedColor={selectedColor}
            />
          ) : (
            // 书籍式排版模式
            <div className="p-8" ref={textRef} onMouseUp={handleTextSelection}>
              <article
                className="max-w-3xl mx-auto select-text cursor-text"
                style={{ color: "var(--text)" }}
              >
                {paragraphs.length > 0 ? paragraphs.map((para, i) => {
                  const heading = isHeading(para)
                  if (heading) {
                    return (
                      <h2
                        key={i}
                        className="font-semibold mt-8 mb-4 first:mt-0"
                        style={{
                          fontSize: "1.25rem",
                          color: "var(--text)",
                          lineHeight: 1.4,
                        }}
                      >
                        {para}
                      </h2>
                    )
                  }
                  return (
                    <p
                      key={i}
                      className="mb-4"
                      style={{
                        fontFamily: "'Noto Serif SC', 'Source Han Serif SC', 'Songti SC', 'SimSun', Georgia, serif",
                        fontSize: "1.0625rem",
                        lineHeight: 1.9,
                        textIndent: "2em",
                        color: "var(--text)",
                      }}
                    >
                      {para}
                    </p>
                  )
                }) : (
                  <p style={{
                    fontFamily: "'Noto Serif SC', 'Source Han Serif SC', 'Songti SC', 'SimSun', Georgia, serif",
                    fontSize: "1.0625rem",
                    lineHeight: 1.9,
                    color: "var(--text-muted)",
                  }}>
                    {displayText}
                  </p>
                )}
              </article>
            </div>
          )}
        </div>

        {/* AI 问答面板 */}
        {showAiChat && (
          <div className="w-96 border-l flex flex-col" style={{ borderColor: "var(--border-light)", background: "var(--bg-card)" }}>
            <div className="flex items-center justify-between p-3 border-b" style={{ borderColor: "var(--border-light)" }}>
              <h3 className="text-sm font-medium flex items-center gap-2" style={{ color: "var(--text)" }}>
                <Bot className="h-4 w-4" style={{ color: "var(--lavender)" }} /> AI 学习助手
              </h3>
              <button onClick={() => setShowAiChat(false)} style={{ color: "var(--text-light)" }}>
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 消息列表 */}
            <div className="flex-1 overflow-y-auto p-3 space-y-3">
              {aiMessages.length === 0 ? (
                <div className="text-center py-8">
                  <Bot className="h-8 w-8 mx-auto" style={{ color: "var(--lavender)" }} />
                  <p className="mt-2 text-xs" style={{ color: "var(--text-muted)" }}>
                    有什么不懂的？直接问 AI 吧
                  </p>
                  <p className="mt-1 text-[10px]" style={{ color: "var(--text-light)" }}>
                    AI 会基于这份资料的内容来回答你的问题
                  </p>
                  <div className="mt-3 space-y-1.5 text-left">
                    {["这份资料的核心观点是什么？", "帮我解释一下第一节的内容", "有哪些重点需要记忆？"].map(s => (
                      <button
                        key={s}
                        onClick={() => setAiInput(s)}
                        className="block w-full text-left text-[11px] px-2.5 py-1.5 rounded-lg border hover:opacity-80 transition-opacity"
                        style={{ borderColor: "var(--border-light)", color: "var(--text-muted)" }}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                aiMessages.map((msg, i) => (
                  <div key={i} className={`flex gap-2 ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
                    <div
                      className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
                      style={{
                        background: msg.role === "user" ? "var(--olive-light)" : "var(--lavender-light)",
                      }}
                    >
                      {msg.role === "user"
                        ? <User className="h-3 w-3" style={{ color: "var(--olive-dark)" }} />
                        : <Bot className="h-3 w-3" style={{ color: "var(--lavender)" }} />
                      }
                    </div>
                    <div
                      className="flex-1 rounded-lg p-2.5 text-xs leading-relaxed whitespace-pre-wrap"
                      style={{
                        background: msg.role === "user" ? "var(--olive-light)" : "var(--bg-soft)",
                        color: "var(--text)",
                        maxWidth: "calc(100% - 36px)",
                      }}
                    >
                      {msg.content}
                    </div>
                  </div>
                ))
              )}
              {aiLoading && (
                <div className="flex gap-2">
                  <div className="w-6 h-6 rounded-full flex items-center justify-center shrink-0" style={{ background: "var(--lavender-light)" }}>
                    <Bot className="h-3 w-3" style={{ color: "var(--lavender)" }} />
                  </div>
                  <div className="flex-1 rounded-lg p-2.5 text-xs" style={{ background: "var(--bg-soft)" }}>
                    <Loader2 className="h-3 w-3 animate-spin inline mr-1" style={{ color: "var(--lavender)" }} />
                    正在思考...
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* 输入框 */}
            <div className="p-3 border-t" style={{ borderColor: "var(--border-light)" }}>
              <div className="flex gap-2">
                <Textarea
                  value={aiInput}
                  onChange={e => setAiInput(e.target.value)}
                  onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); askAi() } }}
                  placeholder="输入你的问题..."
                  className="flex-1 min-h-[40px] max-h-[120px] text-xs resize-none"
                  disabled={aiLoading}
                />
                <Button
                  size="sm"
                  onClick={askAi}
                  disabled={!aiInput.trim() || aiLoading}
                  className="self-end"
                  style={{ background: "var(--lavender)" }}
                >
                  <Send className="h-3.5 w-3.5" />
                </Button>
              </div>
              <p className="text-[10px] mt-1.5" style={{ color: "var(--text-light)" }}>
                按 Enter 发送，Shift+Enter 换行
              </p>
            </div>
          </div>
        )}

        {/* 右侧边栏：高亮和笔记 */}
        <div className="w-80 border-l overflow-y-auto" style={{ borderColor: "var(--border-light)", background: "var(--bg-soft)" }}>
          <div className="p-4 space-y-4">
            {/* 分类编辑 */}
            {editingClassification && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs flex items-center gap-2">
                    <Tag className="h-3 w-3" /> 调整分类
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <select
                    value={editSubjectId}
                    onChange={e => { setEditSubjectId(e.target.value); setEditChapterId("") }}
                    className="w-full h-8 rounded border px-2 text-xs"
                    style={{ borderColor: "var(--border)", background: "var(--bg-card)", color: "var(--text)" }}
                  >
                    <option value="">选择科目</option>
                    {project.subjects.map(s => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </select>
                  {editSubjectId && getSubjectChapters(editSubjectId).length > 0 && (
                    <select
                      value={editChapterId}
                      onChange={e => setEditChapterId(e.target.value)}
                      className="w-full h-8 rounded border px-2 text-xs"
                      style={{ borderColor: "var(--border)", background: "var(--bg-card)", color: "var(--text)" }}
                    >
                      <option value="">选择章节（可选）</option>
                      {getSubjectChapters(editSubjectId).map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  )}
                  <div className="flex gap-2">
                    <Button size="sm" onClick={saveClassification} className="flex-1 h-7 text-xs">保存</Button>
                    <Button size="sm" variant="ghost" onClick={() => setEditingClassification(false)} className="flex-1 h-7 text-xs">取消</Button>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* 高亮列表 */}
            <div>
              <h3 className="text-xs font-medium mb-2 flex items-center gap-1" style={{ color: "var(--text)" }}>
                <Highlighter className="h-3 w-3" /> 高亮标记（{material.highlights.length}）
              </h3>
              {material.highlights.length === 0 ? (
                <p className="text-xs py-4 text-center" style={{ color: "var(--text-light)" }}>
                  选中文字即可高亮
                </p>
              ) : (
                <div className="space-y-2">
                  {material.highlights.map(h => (
                    <div
                      key={h.id}
                      className="group p-2 rounded text-xs cursor-pointer hover:opacity-80 transition-opacity"
                      style={{ borderLeft: `3px solid ${h.color}`, background: "var(--bg-card)" }}
                      onClick={() => { setSelectedHighlight(h); setShowNoteEditor(true); setNewNote("") }}
                    >
                      <p className="line-clamp-3" style={{ color: "var(--text)" }}>{h.text}</p>
                      <div className="flex items-center justify-between mt-1">
                        <span className="text-[10px]" style={{ color: "var(--text-light)" }}>
                          {new Date(h.createdAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" })}
                        </span>
                        <button
                          onClick={(e) => { e.stopPropagation(); deleteHighlight(h.id) }}
                          className="opacity-0 group-hover:opacity-100 text-[10px] transition-opacity"
                          style={{ color: "var(--terracotta)" }}
                        >
                          删除
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 笔记列表 */}
            <div>
              <h3 className="text-xs font-medium mb-2 flex items-center gap-1" style={{ color: "var(--text)" }}>
                <Pencil className="h-3 w-3" /> 学习笔记（{material.notes.length}）
              </h3>
              {material.notes.length === 0 ? (
                <p className="text-xs py-4 text-center" style={{ color: "var(--text-light)" }}>
                  点击上方"笔记"按钮添加
                </p>
              ) : (
                <div className="space-y-2">
                  {material.notes.map(n => (
                    <div
                      key={n.id}
                      className="group p-2 rounded text-xs"
                      style={{ background: "var(--bg-card)" }}
                    >
                      <p className="whitespace-pre-wrap" style={{ color: "var(--text)" }}>{n.content}</p>
                      <div className="flex items-center justify-between mt-1">
                        <span className="text-[10px]" style={{ color: "var(--text-light)" }}>
                          {new Date(n.createdAt).toLocaleDateString("zh-CN")}
                        </span>
                        <button
                          onClick={() => deleteNote(n.id)}
                          className="opacity-0 group-hover:opacity-100 text-[10px] transition-opacity"
                          style={{ color: "var(--terracotta)" }}
                        >
                          删除
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 笔记编辑器弹窗 */}
      {showNoteEditor && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/30 backdrop-blur-sm p-4" onClick={() => setShowNoteEditor(false)}>
          <div className="w-full max-w-lg rounded-2xl shadow-2xl" style={{ background: "var(--bg-card)" }} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b" style={{ borderColor: "var(--border-light)" }}>
              <h3 className="text-sm font-medium" style={{ color: "var(--text)" }}>
                {selectedHighlight ? "为高亮添加笔记" : "添加学习笔记"}
              </h3>
              <button onClick={() => { setShowNoteEditor(false); setSelectedHighlight(null) }} style={{ color: "var(--text-light)" }}>
                <X className="h-4 w-4" />
              </button>
            </div>
            {selectedHighlight && (
              <div className="px-4 pt-3">
                <div className="p-2 rounded text-xs" style={{ borderLeft: `3px solid ${selectedHighlight.color}`, background: "var(--bg-soft)" }}>
                  <p className="line-clamp-3" style={{ color: "var(--text-muted)" }}>{selectedHighlight.text}</p>
                </div>
              </div>
            )}
            <div className="p-4">
              <Textarea
                value={newNote}
                onChange={e => setNewNote(e.target.value)}
                placeholder="写下你的想法、感悟、疑问..."
                className="min-h-[150px] text-sm"
                autoFocus
              />
            </div>
            <div className="flex justify-end gap-2 p-4 border-t" style={{ borderColor: "var(--border-light)" }}>
              <Button variant="ghost" size="sm" onClick={() => { setShowNoteEditor(false); setSelectedHighlight(null) }}>取消</Button>
              <Button size="sm" onClick={addNote} disabled={!newNote.trim()} className="gap-1">
                <Save className="h-4 w-4" /> 保存
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── PDF 原版展示组件 ─────────────────────

function PdfOriginalView({ materialId, fileName, highlights, onAddHighlight, selectedColor }: {
  materialId: string
  fileName: string
  highlights: Highlight[]
  onAddHighlight: (text: string, color: string, pageIndex?: number, rect?: { left: number; top: number; width: number; height: number }) => void
  selectedColor: string
}) {
  const [pages, setPages] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [loadedCount, setLoadedCount] = useState(0)
  const [totalPages, setTotalPages] = useState(0)
  const [scale, setScale] = useState(() => {
    const saved = sessionStorage.getItem("exam-pdf-scale")
    return saved ? parseFloat(saved) : 1.5
  })
  const containerRef = useRef<HTMLDivElement>(null)
  const renderIdRef = useRef(0)
  const renderedSetRef = useRef<Set<number>>(new Set())
  const pdfRef = useRef<any>(null)

  useEffect(() => {
    sessionStorage.setItem("exam-pdf-scale", scale.toString())
  }, [scale])

  useEffect(() => {
    const cached = fileCache.get(materialId)
    if (cached && cached.pages.length > 0) {
      setPages(cached.pages)
      setTotalPages(cached.pages.length)
      setLoadedCount(cached.pages.length)
      setLoading(false)
      renderedSetRef.current = new Set(cached.pages.map(p => p.pageNum))
      return
    }

    let cancelled = false
    const currentRenderId = ++renderIdRef.current

    async function initPdf() {
      const cachedData = fileCache.get(materialId)
      if (!cachedData || !cachedData.file) {
        setError("原始文件不可用（刷新页面后会丢失，请重新上传）")
        setLoading(false)
        return
      }

      try {
        const pdfjs: any = await import("pdfjs-dist")
        pdfjs.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`

        const arrayBuffer = await cachedData.file.arrayBuffer()
        const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise
        pdfRef.current = pdf
        setTotalPages(pdf.numPages)
        setLoading(false)

        renderPages([1, 2, 3])
      } catch (err) {
        if (!cancelled && renderIdRef.current === currentRenderId) {
          setError("PDF 加载失败：" + (err instanceof Error ? err.message : "未知错误"))
          setLoading(false)
        }
      }
    }

    initPdf()
    return () => { cancelled = true }
  }, [materialId])

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const pageNum = parseInt(entry.target.getAttribute("data-page") || "1")
            const pagesToRender = [pageNum - 1, pageNum, pageNum + 1].filter(n => n > 0 && n <= totalPages)
            if (pdfRef.current) {
              renderPages(pagesToRender)
            }
          }
        }
      },
      { rootMargin: "500px" }
    )

    const pageElements = containerRef.current?.querySelectorAll("[data-page]")
    pageElements?.forEach(el => observer.observe(el))

    return () => observer.disconnect()
  }, [pages, totalPages])

  async function renderPages(pageNums: number[]) {
    if (!pdfRef.current) return

    const pdf = pdfRef.current
    const newPages: any[] = [...pages]

    for (const i of pageNums) {
      if (renderedSetRef.current.has(i)) continue
      if (i < 1 || i > pdf.numPages) continue

      const page = await pdf.getPage(i)
      const viewport = page.getViewport({ scale })

      const canvas = document.createElement("canvas")
      const context = canvas.getContext("2d")!
      canvas.width = viewport.width
      canvas.height = viewport.height

      await page.render({ canvasContext: context, viewport }).promise
      const dataUrl = canvas.toDataURL("image/png")

      const textContent = await page.getTextContent()

      const pageData = {
        pageNum: i,
        dataUrl,
        width: viewport.width,
        height: viewport.height,
        textContent,
      }

      newPages[i - 1] = pageData
      renderedSetRef.current.add(i)
      setLoadedCount(prev => Math.max(prev, i))
    }

    setPages(newPages)

    const cacheEntry = fileCache.get(materialId)
    if (cacheEntry) {
      fileCache.set(materialId, { ...cacheEntry, pages: newPages })
      saveCache()
    }
  }

  // 处理文本选择
  const handleTextSelection = (pageIndex: number) => {
    const selection = window.getSelection()
    if (!selection || selection.isCollapsed) return

    const selectedText = selection.toString().trim()
    if (!selectedText) return

    // 获取选区的位置
    const range = selection.getRangeAt(0)
    const rect = range.getBoundingClientRect()
    const containerRect = containerRef.current?.getBoundingClientRect()

    if (containerRect) {
      onAddHighlight(selectedText, selectedColor, pageIndex, {
        left: rect.left - containerRect.left,
        top: rect.top - containerRect.top,
        width: rect.width,
        height: rect.height,
      })
    } else {
      onAddHighlight(selectedText, selectedColor, pageIndex)
    }

    selection.removeAllRanges()
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-full p-8">
        <div className="text-center max-w-md">
          <FileImage className="h-10 w-10 mx-auto mb-3" style={{ color: "#aaa" }} />
          <p className="text-sm mb-2" style={{ color: "#ddd" }}>{error}</p>
          <p className="text-xs" style={{ color: "#999" }}>
            提示：原版模式需要原始文件，刷新页面后文件会丢失。
            <br />你可以切换到「书籍」模式继续阅读。
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center py-6 px-4" ref={containerRef}>
      {/* 工具栏 */}
      <div className="sticky top-0 z-20 mb-4 flex items-center gap-3 px-4 py-2 rounded-lg" style={{ background: "rgba(0,0,0,0.7)", color: "#fff" }}>
        {loading ? (
          <span className="text-sm flex items-center gap-2">
            <Loader2 className="h-4 w-4 animate-spin" />
            正在渲染 PDF... {loadedCount}/{totalPages} 页
          </span>
        ) : (
          <span className="text-sm">{totalPages} 页</span>
        )}
        <div className="h-4 w-px" style={{ background: "rgba(255,255,255,0.2)" }} />
        <button
          onClick={() => setScale(s => Math.max(0.75, s - 0.25))}
          className="text-sm px-2 py-0.5 rounded hover:bg-white/10 transition-colors"
        >A-</button>
        <span className="text-xs">{Math.round(scale * 100)}%</span>
        <button
          onClick={() => setScale(s => Math.min(3, s + 0.25))}
          className="text-sm px-2 py-0.5 rounded hover:bg-white/10 transition-colors"
        >A+</button>
      </div>

      {/* PDF 页面 */}
      {Array.from({ length: totalPages }, (_, idx) => {
        const page = pages[idx]
        if (!page) {
          return (
            <div
              key={idx}
              data-page={idx + 1}
              className="relative mb-4 shadow-lg"
              style={{
                width: 612 * scale,
                height: 792 * scale,
                background: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Loader2 className="h-6 w-6 animate-spin" style={{ color: "#ccc" }} />
            </div>
          )
        }
        return (
          <PdfPageCanvas
            key={`${page.pageNum}-${scale}`}
            page={page}
            pageIndex={idx}
            onSelect={() => handleTextSelection(idx)}
            highlights={highlights.filter(h => h.pageIndex === idx)}
          />
        )
      })}

      {loading && pages.length === 0 && (
        <div className="flex items-center justify-center h-96">
          <Loader2 className="h-8 w-8 animate-spin" style={{ color: "#aaa" }} />
        </div>
      )}
    </div>
  )
}

// ─── 单页 PDF 渲染组件 ─────────────────────

function PdfPageCanvas({ page, pageIndex, onSelect, highlights }: {
  page: any
  pageIndex: number
  onSelect: () => void
  highlights: Highlight[]
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const textLayerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!textLayerRef.current || !page.textContent) return

    const textContent = page.textContent
    const viewport = { width: page.width, height: page.height }

    // 构建文本层
    const textDivs: HTMLDivElement[] = []
    const textItems = textContent.items

    for (let i = 0; i < textItems.length; i++) {
      const item = textItems[i]
      if (!item.str) continue

      // transform: [scaleX, skewY, skewX, scaleY, translateX, translateY]
      const tx = item.transform[4] // x 位置
      const ty = item.transform[5] // y 位置（PDF 坐标系，从底部算起）
      const fontHeight = item.height || item.transform[3] || 12

      const div = document.createElement("div")
      div.textContent = item.str
      div.style.position = "absolute"
      div.style.left = `${tx}px`
      div.style.top = `${viewport.height - ty - fontHeight}px`
      div.style.fontSize = `${fontHeight}px`
      div.style.fontFamily = "sans-serif"
      div.style.color = "transparent" // 透明，只用于选择
      div.style.whiteSpace = "pre"
      div.style.transformOrigin = "0 0"
      div.style.webkitUserSelect = "text"
      div.style.userSelect = "text"
      div.style.cursor = "text"
      div.style.lineHeight = "normal"

      // 如果有字体变换（旋转等），简单处理
      if (item.transform[1] || item.transform[2]) {
        const a = item.transform[0]
        const b = item.transform[1]
        const c = item.transform[2]
        const d = item.transform[3]
        div.style.transform = `matrix(${a}, ${b}, ${c}, ${d}, 0, 0)`
      }

      textDivs.push(div)
      textLayerRef.current.appendChild(div)
    }

    return () => {
      if (textLayerRef.current) {
        textLayerRef.current.innerHTML = ""
      }
    }
  }, [page])

  return (
    <div
      className="relative mb-4 shadow-lg"
      style={{
        width: page.width,
        height: page.height,
        background: "#fff",
      }}
      onMouseUp={onSelect}
    >
      {/* 背景图：保留原始排版和颜色 */}
      <img
        ref={canvasRef as any}
        src={page.dataUrl}
        alt={`第 ${pageIndex + 1} 页`}
        className="absolute inset-0 w-full h-full select-none"
        style={{ pointerEvents: "none" }}
        draggable={false}
      />

      {/* 文本层：透明文字，用于选择 */}
      <div
        ref={textLayerRef}
        className="absolute inset-0 select-text"
        style={{
          pointerEvents: "auto",
          cursor: "text",
        }}
      />

      {/* 高亮层：已保存的高亮 */}
      {highlights.map((hl, i) => (
        <div
          key={i}
          className="absolute opacity-40 rounded-sm"
          style={{
            left: hl.rect?.left || 0,
            top: hl.rect?.top || 0,
            width: hl.rect?.width || 100,
            height: hl.rect?.height || 20,
            background: hl.color,
            pointerEvents: "none",
          }}
        />
      ))}
    </div>
  )
}
