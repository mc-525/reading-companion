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
  const fileInputRef = useRef<HTMLInputElement>(null)

  const subjectName = (id: string) => project.subjects.find(s => s.id === id)?.name || "未分类"
  const chapterName = (subjectId: string, chapterId: string) =>
    project.subjects.find(s => s.id === subjectId)?.chapters.find(c => c.id === chapterId)?.name || ""

  const filteredMaterials = (project.materials || []).filter(m => {
    if (filterSubject && m.subjectId !== filterSubject) return false
    if (search && !m.fileName.toLowerCase().includes(search.toLowerCase())) return false
    return true
  })

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    setUploadError("")
    setExtractProgress({ stage: "reading", message: "正在读取文件...", percent: 5 })

    try {
      // 客户端提取文件内容（支持 OCR）
      const result = await extractFileContent(file, (p) => setExtractProgress(p))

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

      // AI 自动分类
      if (result.hasText && project.subjects.length > 0) {
        try {
          const classifyRes = await fetch("/api/exam", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "classify_material",
              data: {
                fileName: file.name,
                text: result.text.substring(0, 2000),
                subjects: project.subjects.map(s => ({
                  id: s.id,
                  name: s.name,
                  chapters: s.chapters.map(c => ({ id: c.id, name: c.name })),
                })),
              },
            }),
          })
          const classifyData = await classifyRes.json()
          if (classifyData.success && classifyData.data) {
            newMaterial.subjectId = classifyData.data.subjectId
            newMaterial.chapterId = classifyData.data.chapterId
            newMaterial.autoClassified = true
            newMaterial.classificationConfidence = classifyData.data.confidence
          }
        } catch { /* 分类失败不影响上传 */ }
      }

      update({ materials: [newMaterial, ...(project.materials || [])] })
    } catch (err) {
      setUploadError("文件处理失败：" + (err instanceof Error ? err.message : "未知错误"))
    } finally {
      setUploading(false)
      setExtractProgress(null)
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  const handleDelete = (id: string) => {
    if (!confirm("确定要删除这份资料吗？此操作不可撤销。")) return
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
                支持 PDF（含扫描版）、Word、TXT、图片（OCR 识别）
              </span>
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
              💡 上传后 AI 会自动分类到知识树，阅读时可随时问 AI 问题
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
        <div className="flex-1 overflow-y-auto p-8">
          <div
            ref={textRef}
            className="max-w-3xl mx-auto text-sm leading-relaxed select-text cursor-text whitespace-pre-wrap"
            style={{ color: "var(--text)" }}
            onMouseUp={handleTextSelection}
          >
            {displayText}
          </div>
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
