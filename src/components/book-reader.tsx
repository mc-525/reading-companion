"use client"

import { useEffect, useState, useRef, useCallback } from "react"
import {
  X, Copy, Check, Highlighter, Loader2, BookOpen, ChevronLeft, ChevronRight,
  Brain, Zap, PenLine, List, Settings, Sun, Moon, Leaf, Type, Minus, Plus,
  BookMarked, AlignLeft, AlignCenter, Clock, Bookmark,
} from "lucide-react"
import JSZip from "jszip"

export interface BookReaderBook {
  id: string
  title: string
  author?: string
  filePath?: string
  fileName?: string
}

interface Chapter {
  id: string
  title: string
  content: string
  order: number
}

interface Highlight {
  id: string
  text: string
  chapterId: string
  createdAt: string
}

type ThemeKey = "forest" | "sepia" | "night" | "light"

interface ReaderSettings {
  fontSize: number
  lineHeight: number
  theme: ThemeKey
  showToc: boolean
}

type JumpTarget = {
  key: string
  label: string
  href: string
  icon: typeof BookOpen
  color: string
}

const JUMP_TARGETS: JumpTarget[] = [
  { key: "reading", label: "阅读中心", href: "/reading", icon: BookOpen, color: "var(--teal-dark)" },
  { key: "reflections", label: "思考中心", href: "/reflections", icon: Brain, color: "var(--indigo-dark)" },
  { key: "inspiration", label: "灵感火花", href: "/inspiration", icon: Zap, color: "var(--amber-dark)" },
  { key: "writing", label: "写作中心", href: "/writing", icon: PenLine, color: "var(--terracotta-dark)" },
]

const LS_HIGHLIGHTS = (bookId: string) => `book-highlights-${bookId}`
const LS_PROGRESS = (bookId: string) => `book-progress-${bookId}`
const LS_SETTINGS = (bookId: string) => `book-settings-${bookId}`
// 与 PdfReader 共用同一个 key，目标页面统一通过 readPendingPdfExcerpt() 读取
const LS_PENDING_EXCERPT = "pendingPdfExcerpt"

const THEMES: Record<ThemeKey, { label: string; icon: typeof Sun; bg: string; text: string; accent: string; page: string }> = {
  forest: { label: "森林绿", icon: Leaf, bg: "#E8EDE6", text: "#3A4A3F", accent: "var(--sage-dark)", page: "#F0F4ED" },
  sepia: { label: "羊皮纸", icon: BookOpen, bg: "#F5EFE0", text: "#5C4A3D", accent: "var(--terracotta)", page: "#FAF5EA" },
  night: { label: "夜间", icon: Moon, bg: "#1E201E", text: "#B8BAB3", accent: "var(--sage)", page: "#242724" },
  light: { label: "明亮", icon: Sun, bg: "#F8F7F4", text: "#3A3A3A", accent: "var(--sienna-dark)", page: "#FFFFFF" },
}

function splitByHighlights(text: string, highlights: Highlight[]): { text: string; hl: boolean; hlId?: string }[] {
  if (!text) return [{ text: "", hl: false }]
  if (highlights.length === 0) return [{ text, hl: false }]

  const intervals: { start: number; end: number; id: string }[] = []
  for (const h of highlights) {
    if (!h.text || h.text.length < 2) continue
    let from = 0
    while (from <= text.length - h.text.length) {
      const idx = text.indexOf(h.text, from)
      if (idx === -1) break
      intervals.push({ start: idx, end: idx + h.text.length, id: h.id })
      from = idx + h.text.length
    }
  }
  if (intervals.length === 0) return [{ text, hl: false }]

  intervals.sort((a, b) => a.start - b.start || a.end - b.end)
  const merged: { start: number; end: number; id: string }[] = []
  for (const iv of intervals) {
    const last = merged[merged.length - 1]
    if (last && iv.start <= last.end) {
      last.end = Math.max(last.end, iv.end)
    } else {
      merged.push({ ...iv })
    }
  }

  const parts: { text: string; hl: boolean; hlId?: string }[] = []
  let cursor = 0
  for (const { start, end, id } of merged) {
    if (start > cursor) parts.push({ text: text.slice(cursor, start), hl: false })
    parts.push({ text: text.slice(start, end), hl: true, hlId: id })
    cursor = end
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), hl: false })
  return parts
}

// ─── TXT → 章节 ────────────────────────────────

function parseTxtChapters(text: string): Chapter[] {
  const clean = text.replace(/\r\n/g, "\n").trim()
  const lines = clean.split("\n")

  const chapterPatterns = [
    /^第[一二三四五六七八九十百千万零\d]+[章节部卷篇][\s、．\.：:].{0,40}$/,
    /^第[一二三四五六七八九十百千万零\d]+[章节部卷篇]$/,
    /^[一二三四五六七八九十百千万]+[、.．]\s*.{1,40}$/,
    /^Chapter\s+\d+/i,
    /^CHAPTER\s+\d+/,
  ]

  const chapters: Chapter[] = []
  let currentTitle = "正文"
  let currentLines: string[] = []
  let order = 0

  const flush = () => {
    const content = currentLines.join("\n").trim()
    if (content.length > 50 || chapters.length === 0) {
      chapters.push({
        id: `ch-${order}`,
        title: currentTitle,
        content,
        order,
      })
      order++
    }
  }

  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) {
      currentLines.push("")
      continue
    }

    const isChapter = chapterPatterns.some(p => p.test(trimmed))
    if (isChapter && currentLines.length > 0) {
      flush()
      currentTitle = trimmed
      currentLines = []
    } else {
      currentLines.push(line)
    }
  }

  if (currentLines.length > 0) flush()

  if (chapters.length <= 1) {
    const chunkSize = 3000
    const full = clean
    const chunks: Chapter[] = []
    for (let i = 0, j = 0; i < full.length; i += chunkSize, j++) {
      const chunk = full.slice(i, i + chunkSize)
      chunks.push({
        id: `ch-${j}`,
        title: j === 0 ? "正文" : `第 ${j + 1} 页`,
        content: chunk,
        order: j,
      })
    }
    return chunks
  }

  return chapters
}

// ─── EPUB → 章节 ────────────────────────────────

async function parseEpubChapters(arrayBuffer: ArrayBuffer): Promise<Chapter[]> {
  const zip = new JSZip()
  const content = await zip.loadAsync(arrayBuffer)

  // 找 container.xml 中的 OPF 路径
  const containerFile = content.file("META-INF/container.xml")
  if (!containerFile) throw new Error("无效的 EPUB 文件：缺少 container.xml")

  const containerXml = await containerFile.async("string")
  const opfPathMatch = containerXml.match(/full-path="([^"]+)"/)
  if (!opfPathMatch) throw new Error("无效的 EPUB 文件：找不到 OPF 路径")

  const opfPath = opfPathMatch[1]
  const opfDir = opfPath.includes("/") ? opfPath.slice(0, opfPath.lastIndexOf("/") + 1) : ""

  const opfFile = content.file(opfPath)
  if (!opfFile) throw new Error("无效的 EPUB 文件：找不到 OPF 文件")

  const opfXml = await opfFile.async("string")

  // 解析 manifest (id → href 映射)
  const manifestMap = new Map<string, string>()
  const manifestMatch = opfXml.match(/<manifest>([\s\S]*?)<\/manifest>/)
  if (manifestMatch) {
    const itemRegex = /<item[^>]*id="([^"]*)"[^>]*href="([^"]*)"[^>]*>/g
    let m
    while ((m = itemRegex.exec(manifestMatch[1])) !== null) {
      manifestMap.set(m[1], m[2])
    }
  }

  // 解析 spine (阅读顺序)
  const spineIds: string[] = []
  const spineMatch = opfXml.match(/<spine[^>]*>([\s\S]*?)<\/spine>/)
  if (spineMatch) {
    const itemrefRegex = /<itemref[^>]*idref="([^"]*)"[^>]*>/g
    let m
    while ((m = itemrefRegex.exec(spineMatch[1])) !== null) {
      spineIds.push(m[1])
    }
  }

  // 解析 toc.ncx 获取章节标题（如果有）
  let tocTitles: Map<string, string> = new Map()
  const ncxId = [...manifestMap.entries()].find(([, href]) => href.endsWith(".ncx"))?.[0]
  if (ncxId) {
    const ncxHref = manifestMap.get(ncxId)!
    const ncxFile = content.file(opfDir + ncxHref)
    if (ncxFile) {
      const ncxXml = await ncxFile.async("string")
      const navPointRegex = /<navPoint[\s\S]*?<navLabel>\s*<text>([^<]*)<\/text>[\s\S]*?<content src="([^"]*)"/g
      let m
      while ((m = navPointRegex.exec(ncxXml)) !== null) {
        const title = m[1].trim()
        const src = m[2].split("#")[0]
        tocTitles.set(src, title)
      }
    }
  }

  // 从 spine 构建章节
  const chapters: Chapter[] = []
  let order = 0

  for (const id of spineIds) {
    const href = manifestMap.get(id)
    if (!href) continue

    const fullPath = opfDir + href
    const file = content.file(fullPath)
    if (!file) continue

    const html = await file.async("string")
    const { title, text } = extractHtmlContent(html)

    const baseName = href.split("/").pop() || href
    const tocTitle = tocTitles.get(baseName) || tocTitles.get(href)

    chapters.push({
      id: `ch-${order}`,
      title: tocTitle || title || `第 ${order + 1} 章`,
      content: text,
      order,
    })
    order++
  }

  // 过滤空章节
  return chapters.filter(c => c.content.trim().length > 20)
}

function extractHtmlContent(html: string): { title: string; text: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  const title = titleMatch ? titleMatch[1].trim() : ""

  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i)
  let body = bodyMatch ? bodyMatch[1] : html

  body = body.replace(/<script[\s\S]*?<\/script>/gi, "")
  body = body.replace(/<style[\s\S]*?<\/style>/gi, "")
  body = body.replace(/<\/(p|div|h[1-6]|li|br)>/gi, "\n")
  body = body.replace(/<br\s*\/?>/gi, "\n")
  body = body.replace(/<[^>]+>/g, "")
  body = body.replace(/&nbsp;/g, " ")
  body = body.replace(/&amp;/g, "&")
  body = body.replace(/&lt;/g, "<")
  body = body.replace(/&gt;/g, ">")
  body = body.replace(/&quot;/g, '"')
  body = body.replace(/[ \t]+/g, " ")
  body = body.replace(/\n{3,}/g, "\n\n")

  return { title, text: body.trim() }
}

export default function BookReader({ book, onClose }: { book: BookReaderBook; onClose: () => void }) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [chapters, setChapters] = useState<Chapter[]>([])
  const [activeChapterId, setActiveChapterId] = useState("")
  const [settings, setSettings] = useState<ReaderSettings>(() => {
    try {
      const raw = localStorage.getItem(LS_SETTINGS(book.id))
      return raw ? JSON.parse(raw) : { fontSize: 17, lineHeight: 1.8, theme: "forest" as ThemeKey, showToc: true }
    } catch {
      return { fontSize: 17, lineHeight: 1.8, theme: "forest" as ThemeKey, showToc: true }
    }
  })
  const [highlights, setHighlights] = useState<Highlight[]>(() => {
    try {
      const raw = localStorage.getItem(LS_HIGHLIGHTS(book.id))
      return raw ? JSON.parse(raw) : []
    } catch { return [] }
  })
  const [showSettings, setShowSettings] = useState(false)
  const [selectionMenu, setSelectionMenu] = useState<{ x: number; y: number; text: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const contentRef = useRef<HTMLDivElement>(null)

  const theme = THEMES[settings.theme]
  const activeChapter = chapters.find(c => c.id === activeChapterId) || null
  const activeIndex = chapters.findIndex(c => c.id === activeChapterId)
  const chapterHighlights = highlights.filter(h => h.chapterId === activeChapterId)

  const saveProgress = useCallback((chapterId: string) => {
    localStorage.setItem(LS_PROGRESS(book.id), JSON.stringify({ chapterId, time: Date.now() }))
  }, [book.id])

  const saveSettings = useCallback((s: ReaderSettings) => {
    setSettings(s)
    localStorage.setItem(LS_SETTINGS(book.id), JSON.stringify(s))
  }, [book.id])

  const saveHighlights = (list: Highlight[]) => {
    setHighlights(list)
    localStorage.setItem(LS_HIGHLIGHTS(book.id), JSON.stringify(list))
  }

  // 加载书籍内容
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- 数据加载 effect，setState 是标准模式 */
    let cancelled = false

    async function load() {
      setLoading(true)
      setError("")

      try {
        // 先尝试从 localStorage 缓存读取章节
        const cached = localStorage.getItem(`book-chapters-${book.id}`)
        if (cached) {
          const parsed = JSON.parse(cached) as Chapter[]
          if (parsed.length > 0) {
            setChapters(parsed)
            // 恢复进度
            const prog = localStorage.getItem(LS_PROGRESS(book.id))
            if (prog) {
              try {
                const p = JSON.parse(prog)
                if (parsed.find(c => c.id === p.chapterId)) {
                  setActiveChapterId(p.chapterId)
                } else {
                  setActiveChapterId(parsed[0].id)
                }
              } catch { setActiveChapterId(parsed[0].id) }
            } else {
              setActiveChapterId(parsed[0].id)
            }
            setLoading(false)
            return
          }
        }

        if (!book.filePath) {
          throw new Error("没有文件路径")
        }

        const ext = book.filePath.split(".").pop()?.toLowerCase()
        const isDemo = !window.location.hostname.includes("localhost") ||
          localStorage.getItem("demo-mode") === "true"

        let buffer: ArrayBuffer
        let format: string

        if (isDemo && book.filePath.startsWith("demo-")) {
          // demo 模式：从示例文本生成
          const sampleChapters = generateDemoChapters(book.title, ext)
          if (!cancelled) {
            setChapters(sampleChapters)
            setActiveChapterId(sampleChapters[0].id)
            saveProgress(sampleChapters[0].id)
            if (sampleChapters.reduce((s, c) => s + c.content.length, 0) < 200000) {
              localStorage.setItem(`book-chapters-${book.id}`, JSON.stringify(sampleChapters))
            }
            setLoading(false)
          }
          return
        }

        const fileUrl = `/api/bookshelf/file?f=${encodeURIComponent(book.filePath)}`
        const res = await fetch(fileUrl)
        if (!res.ok) throw new Error("文件加载失败")

        buffer = await res.arrayBuffer()
        format = ext || "txt"

        let bookChapters: Chapter[]
        if (format === "epub") {
          bookChapters = await parseEpubChapters(buffer)
        } else {
          const text = new TextDecoder("utf-8").decode(buffer)
          bookChapters = parseTxtChapters(text)
        }

        if (bookChapters.length === 0) {
          throw new Error("未能解析出可读内容")
        }

        if (!cancelled) {
          setChapters(bookChapters)
          setActiveChapterId(bookChapters[0].id)
          saveProgress(bookChapters[0].id)
          // 缓存（限制大小）
          const totalChars = bookChapters.reduce((s, c) => s + c.content.length, 0)
          if (totalChars < 200000) {
            try { localStorage.setItem(`book-chapters-${book.id}`, JSON.stringify(bookChapters)) } catch {}
          }
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "加载失败")
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => { cancelled = true }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [book.id, book.filePath, book.title, saveProgress])

  // 章节切换时保存进度
  useEffect(() => {
    if (activeChapterId) saveProgress(activeChapterId)
  }, [activeChapterId, saveProgress])

  // 选择文本
  useEffect(() => {
    const panel = contentRef.current
    if (!panel) return

    const handleSelection = () => {
      const sel = window.getSelection()
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
        setSelectionMenu(null)
        return
      }
      const text = sel.toString().trim()
      if (text.length < 2) {
        setSelectionMenu(null)
        return
      }
      const range = sel.getRangeAt(0)
      const rect = range.getBoundingClientRect()
      if (rect.width === 0 && rect.height === 0) {
        setSelectionMenu(null)
        return
      }
      if (!panel.contains(range.commonAncestorContainer)) {
        setSelectionMenu(null)
        return
      }
      setSelectionMenu({
        x: rect.left + rect.width / 2,
        y: rect.top - 10,
        text,
      })
    }

    document.addEventListener("selectionchange", handleSelection)
    return () => document.removeEventListener("selectionchange", handleSelection)
  }, [activeChapterId])

  // ESC 关闭
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (selectionMenu) setSelectionMenu(null)
        else if (showSettings) setShowSettings(false)
        else onClose()
      }
      if (e.key === "ArrowLeft") { goPrev() }
      if (e.key === "ArrowRight") { goNext() }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectionMenu, showSettings, onClose, chapters, activeIndex])

  const goPrev = () => {
    if (activeIndex > 0) setActiveChapterId(chapters[activeIndex - 1].id)
  }
  const goNext = () => {
    if (activeIndex >= 0 && activeIndex < chapters.length - 1) setActiveChapterId(chapters[activeIndex + 1].id)
  }

  const addHighlight = (text: string) => {
    const hl: Highlight = {
      id: `hl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text,
      chapterId: activeChapterId,
      createdAt: new Date().toISOString(),
    }
    saveHighlights([hl, ...highlights])
    setSelectionMenu(null)
    window.getSelection()?.removeAllRanges()
  }

  const removeHighlight = (id: string) => {
    saveHighlights(highlights.filter(h => h.id !== id))
  }

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {}
    setSelectionMenu(null)
    window.getSelection()?.removeAllRanges()
  }

  const jumpTo = (target: JumpTarget, text: string) => {
    const payload = {
      text,
      bookTitle: book.title,
      author: book.author || "",
      chapter: activeChapter?.title || "",
      bookId: book.id,
      target: target.key,
      createdAt: new Date().toISOString(),
    }
    localStorage.setItem(LS_PENDING_EXCERPT, JSON.stringify(payload))
    setSelectionMenu(null)
    window.getSelection()?.removeAllRanges()
    // 用 location.href 跳转，确保新页面重新挂载并读取摘录
    window.location.href = target.href
  }

  const progressPercent = chapters.length > 1
    ? Math.round(((activeIndex + 1) / chapters.length) * 100)
    : 0

  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col"
      style={{ background: theme.bg, color: theme.text }}
    >
      {/* 顶栏 */}
      <div
        className="flex items-center justify-between gap-3 px-4 py-3 border-b shrink-0"
        style={{ borderColor: `${theme.text}15`, background: theme.page }}
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg transition-colors shrink-0"
            style={{ color: theme.text, opacity: 0.7 }}
            onMouseEnter={(e) => e.currentTarget.style.opacity = "1"}
            onMouseLeave={(e) => e.currentTarget.style.opacity = "0.7"}
            title="返回书架 (Esc)"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="min-w-0">
            <h2 className="text-sm font-semibold truncate" style={{ color: theme.text }}>
              {book.title}
            </h2>
            <p className="text-[11px] truncate" style={{ color: theme.text, opacity: 0.6 }}>
              {book.author || "未知作者"}
              {chapters.length > 0 ? ` · ${chapters.length} 章` : ""}
              {activeChapter ? ` · ${activeChapter.title}` : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setSettings(s => ({ ...s, showToc: !s.showToc }))}
            className="p-2 rounded-lg transition-colors"
            style={{ color: settings.showToc ? theme.accent : theme.text, opacity: settings.showToc ? 1 : 0.6 }}
            title="目录"
          >
            <List className="h-4 w-4" />
          </button>
          <button
            onClick={() => setShowSettings(s => !s)}
            className="p-2 rounded-lg transition-colors"
            style={{ color: showSettings ? theme.accent : theme.text, opacity: showSettings ? 1 : 0.6 }}
            title="阅读设置"
          >
            <Settings className="h-4 w-4" />
          </button>
          <button
            onClick={goPrev}
            disabled={activeIndex <= 0}
            className="p-2 rounded-lg transition-colors disabled:opacity-30"
            style={{ color: theme.text, opacity: 0.6 }}
            title="上一章 (←)"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="text-[11px] px-1 min-w-[3em] text-center" style={{ color: theme.text, opacity: 0.5 }}>
            {activeIndex + 1}/{chapters.length}
          </span>
          <button
            onClick={goNext}
            disabled={activeIndex < 0 || activeIndex >= chapters.length - 1}
            className="p-2 rounded-lg transition-colors disabled:opacity-30"
            style={{ color: theme.text, opacity: 0.6 }}
            title="下一章 (→)"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 进度条 */}
      <div className="h-0.5 shrink-0" style={{ background: `${theme.text}10` }}>
        <div
          className="h-full transition-all duration-300"
          style={{ width: `${progressPercent}%`, background: theme.accent, opacity: 0.6 }}
        />
      </div>

      {/* 主体 */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* 目录侧边栏 */}
        {settings.showToc && (
          <div
            className="w-60 border-r flex flex-col shrink-0 overflow-hidden"
            style={{ borderColor: `${theme.text}10`, background: theme.page }}
          >
            <div className="px-4 py-3 border-b shrink-0" style={{ borderColor: `${theme.text}10` }}>
              <div className="flex items-center gap-2">
                <BookMarked className="h-3.5 w-3.5" style={{ color: theme.accent }} />
                <span className="text-xs font-semibold" style={{ color: theme.text, opacity: 0.8 }}>目录</span>
                <span className="text-[10px] ml-auto" style={{ color: theme.text, opacity: 0.4 }}>
                  {chapters.length} 章
                </span>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto py-1">
              {chapters.map((ch, i) => (
                <button
                  key={ch.id}
                  onClick={() => setActiveChapterId(ch.id)}
                  className="w-full text-left px-4 py-2 text-xs transition-colors"
                  style={{
                    color: ch.id === activeChapterId ? theme.accent : theme.text,
                    opacity: ch.id === activeChapterId ? 1 : 0.7,
                    background: ch.id === activeChapterId ? `${theme.accent}10` : "transparent",
                    borderLeft: `3px solid ${ch.id === activeChapterId ? theme.accent : "transparent"}`,
                    paddingLeft: ch.id === activeChapterId ? "13px" : "16px",
                  }}
                >
                  <span className="truncate block">{ch.title}</span>
                </button>
              ))}
            </div>
            {/* 摘录列表 */}
            {highlights.length > 0 && (
              <div className="border-t shrink-0" style={{ borderColor: `${theme.text}10` }}>
                <div className="px-4 py-2 text-[10px] font-semibold" style={{ color: theme.text, opacity: 0.5 }}>
                  <Highlighter className="h-3 w-3 inline mr-1" style={{ color: theme.accent }} />
                  划线摘录 ({highlights.length})
                </div>
                <div className="max-h-40 overflow-y-auto px-2 pb-2 space-y-1">
                  {highlights.slice(0, 10).map(hl => {
                    const ch = chapters.find(c => c.id === hl.chapterId)
                    return (
                      <div
                        key={hl.id}
                        className="group rounded-lg px-2 py-1.5 cursor-pointer transition-colors"
                        style={{ background: `${theme.accent}08` }}
                        onClick={() => setActiveChapterId(hl.chapterId)}
                      >
                        <p className="text-[10px] line-clamp-2 leading-relaxed" style={{ color: theme.text, opacity: 0.8 }}>
                          {hl.text}
                        </p>
                        <div className="flex items-center justify-between mt-1">
                          <span className="text-[9px]" style={{ color: theme.text, opacity: 0.4 }}>
                            {ch?.title || ""}
                          </span>
                          <button
                            onClick={(e) => { e.stopPropagation(); removeHighlight(hl.id) }}
                            className="text-[9px] opacity-0 group-hover:opacity-100 transition-opacity"
                            style={{ color: theme.accent }}
                          >
                            删除
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 阅读区域 */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* 加载中 */}
          {loading && (
            <div className="flex-1 flex flex-col items-center justify-center gap-3">
              <Loader2 className="h-6 w-6 animate-spin" style={{ color: theme.accent }} />
              <p className="text-xs" style={{ color: theme.text, opacity: 0.6 }}>正在加载书籍…</p>
            </div>
          )}

          {/* 错误 */}
          {!loading && error && (
            <div className="flex-1 flex flex-col items-center justify-center gap-3 px-6 text-center">
              <BookOpen className="h-8 w-8" style={{ color: theme.accent, opacity: 0.4 }} />
              <p className="text-sm" style={{ color: theme.text, opacity: 0.7 }}>加载失败：{error}</p>
              <p className="text-xs" style={{ color: theme.text, opacity: 0.4 }}>
                请检查文件格式是否正确
              </p>
            </div>
          )}

          {/* 阅读内容 */}
          {!loading && !error && activeChapter && (
            <div
              ref={contentRef}
              className="flex-1 overflow-y-auto"
              style={{
                fontFamily: "'Noto Serif SC', 'Source Han Serif', Georgia, 'Times New Roman', serif",
              }}
              onMouseDown={() => selectionMenu && setSelectionMenu(null)}
            >
              <div
                className="mx-auto px-8 py-10 max-w-2xl"
                style={{
                  fontSize: `${settings.fontSize}px`,
                  lineHeight: settings.lineHeight,
                  color: theme.text,
                }}
              >
                <h1
                  className="text-xl font-bold mb-6 text-center"
                  style={{ color: theme.accent, opacity: 0.9 }}
                >
                  {activeChapter.title}
                </h1>
                <div className="whitespace-pre-wrap break-words" style={{ textIndent: "2em" }}>
                  {splitByHighlights(activeChapter.content, chapterHighlights).map((part, i) =>
                    part.hl ? (
                      <mark
                        key={i}
                        className="rounded px-0.5"
                        style={{
                          background: settings.theme === "night"
                            ? "rgba(255, 214, 102, 0.25)"
                            : "var(--amber-light)",
                          color: "inherit",
                        }}
                      >
                        {part.text}
                      </mark>
                    ) : (
                      <span key={i}>{part.text}</span>
                    )
                  )}
                </div>

                {/* 章节底部操作 */}
                <div className="mt-12 pt-6 border-t flex items-center justify-between" style={{ borderColor: `${theme.text}10` }}>
                  <button
                    onClick={goPrev}
                    disabled={activeIndex <= 0}
                    className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg transition-colors disabled:opacity-30"
                    style={{ color: theme.accent }}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    上一章
                  </button>
                  <span className="text-[11px]" style={{ color: theme.text, opacity: 0.4 }}>
                    {progressPercent}%
                  </span>
                  <button
                    onClick={goNext}
                    disabled={activeIndex >= chapters.length - 1}
                    className="flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg transition-colors disabled:opacity-30"
                    style={{ color: theme.accent }}
                  >
                    下一章
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 设置面板 */}
        {showSettings && (
          <div
            className="w-60 border-l flex flex-col shrink-0 overflow-y-auto"
            style={{ borderColor: `${theme.text}10`, background: theme.page }}
          >
            <div className="px-4 py-3 border-b shrink-0" style={{ borderColor: `${theme.text}10` }}>
              <span className="text-xs font-semibold" style={{ color: theme.text, opacity: 0.8 }}>阅读设置</span>
            </div>

            {/* 主题 */}
            <div className="px-4 py-3 border-b" style={{ borderColor: `${theme.text}08` }}>
              <p className="text-[11px] mb-2 font-medium" style={{ color: theme.text, opacity: 0.6 }}>阅读主题</p>
              <div className="grid grid-cols-4 gap-2">
                {(Object.keys(THEMES) as ThemeKey[]).map(k => {
                  const t = THEMES[k]
                  const Icon = t.icon
                  const active = settings.theme === k
                  return (
                    <button
                      key={k}
                      onClick={() => saveSettings({ ...settings, theme: k })}
                      className="flex flex-col items-center gap-1 p-2 rounded-lg transition-all"
                      style={{
                        background: active ? `${t.accent}15` : "transparent",
                        border: active ? `1px solid ${t.accent}` : `1px solid transparent`,
                      }}
                      title={t.label}
                    >
                      <div
                        className="w-7 h-7 rounded-full flex items-center justify-center"
                        style={{ background: t.bg, border: `1px solid ${t.text}20` }}
                      >
                        <Icon className="h-3.5 w-3.5" style={{ color: t.accent }} />
                      </div>
                      <span className="text-[9px]" style={{ color: theme.text, opacity: active ? 0.9 : 0.5 }}>
                        {t.label}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* 字号 */}
            <div className="px-4 py-3 border-b" style={{ borderColor: `${theme.text}08` }}>
              <div className="flex items-center justify-between mb-2">
                <p className="text-[11px] font-medium" style={{ color: theme.text, opacity: 0.6 }}>字号</p>
                <span className="text-[11px]" style={{ color: theme.accent }}>{settings.fontSize}px</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => saveSettings({ ...settings, fontSize: Math.max(12, settings.fontSize - 1) })}
                  className="p-1.5 rounded border"
                  style={{ borderColor: `${theme.text}15`, color: theme.text, opacity: 0.6 }}
                >
                  <Minus className="h-3 w-3" />
                </button>
                <div className="flex-1 h-1 rounded-full" style={{ background: `${theme.text}10` }}>
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${((settings.fontSize - 12) / 14) * 100}%`,
                      background: theme.accent,
                      opacity: 0.6,
                    }}
                  />
                </div>
                <button
                  onClick={() => saveSettings({ ...settings, fontSize: Math.min(26, settings.fontSize + 1) })}
                  className="p-1.5 rounded border"
                  style={{ borderColor: `${theme.text}15`, color: theme.text, opacity: 0.6 }}
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>

            {/* 行距 */}
            <div className="px-4 py-3 border-b" style={{ borderColor: `${theme.text}08` }}>
              <div className="flex items-center justify-between mb-2">
                <p className="text-[11px] font-medium" style={{ color: theme.text, opacity: 0.6 }}>行距</p>
                <span className="text-[11px]" style={{ color: theme.accent }}>{settings.lineHeight.toFixed(1)}</span>
              </div>
              <div className="flex gap-2">
                {[1.4, 1.6, 1.8, 2.0, 2.2].map(lh => (
                  <button
                    key={lh}
                    onClick={() => saveSettings({ ...settings, lineHeight: lh })}
                    className="flex-1 py-1 text-[10px] rounded border transition-colors"
                    style={{
                      borderColor: settings.lineHeight === lh ? theme.accent : `${theme.text}15`,
                      color: settings.lineHeight === lh ? theme.accent : theme.text,
                      opacity: settings.lineHeight === lh ? 1 : 0.5,
                    }}
                  >
                    {lh.toFixed(1)}
                  </button>
                ))}
              </div>
            </div>

            {/* 阅读信息 */}
            <div className="px-4 py-3">
              <p className="text-[11px] font-medium mb-2" style={{ color: theme.text, opacity: 0.6 }}>阅读信息</p>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span style={{ color: theme.text, opacity: 0.5 }}>章节数</span>
                  <span style={{ color: theme.text, opacity: 0.8 }}>{chapters.length}</span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span style={{ color: theme.text, opacity: 0.5 }}>当前章节</span>
                  <span style={{ color: theme.accent }}>第 {activeIndex + 1} 章</span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span style={{ color: theme.text, opacity: 0.5 }}>阅读进度</span>
                  <span style={{ color: theme.accent }}>{progressPercent}%</span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span style={{ color: theme.text, opacity: 0.5 }}>划线摘录</span>
                  <span style={{ color: theme.accent }}>{highlights.length} 条</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 底部进度条 */}
      <div className="shrink-0 px-6 py-2 border-t" style={{ borderColor: `${theme.text}08`, background: theme.page }}>
        <div className="flex items-center gap-3">
          <span className="text-[10px] shrink-0" style={{ color: theme.text, opacity: 0.4 }}>
            {activeChapter?.title || ""}
          </span>
          <div className="flex-1 h-1 rounded-full" style={{ background: `${theme.text}08` }}>
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${progressPercent}%`, background: theme.accent, opacity: 0.5 }}
            />
          </div>
          <span className="text-[10px] shrink-0" style={{ color: theme.text, opacity: 0.4 }}>
            {progressPercent}%
          </span>
        </div>
      </div>

      {/* 选中浮动菜单 */}
      {selectionMenu && (
        <div
          className="fixed z-[110] flex items-center gap-0.5 rounded-xl shadow-2xl border px-1 py-1"
          style={{
            left: selectionMenu.x,
            top: selectionMenu.y,
            transform: "translate(-50%, -100%)",
            background: theme.page,
            borderColor: `${theme.accent}30`,
            color: theme.text,
          }}
          onMouseDown={(e) => e.preventDefault()}
        >
          <MenuBtn
            icon={copied ? Check : Copy}
            label={copied ? "已复制" : "复制"}
            color={theme.accent}
            onClick={() => copyText(selectionMenu.text)}
          />
          <MenuBtn
            icon={Highlighter}
            label="划线"
            color={theme.accent}
            onClick={() => addHighlight(selectionMenu.text)}
          />
          <div className="w-px h-4 mx-0.5" style={{ background: `${theme.text}15` }} />
          {JUMP_TARGETS.map(t => {
            const Icon = t.icon
            return (
              <MenuBtn
                key={t.key}
                icon={Icon}
                label={t.label}
                color={t.color}
                onClick={() => jumpTo(t, selectionMenu.text)}
              />
            )
          })}
        </div>
      )}
    </div>
  )
}

function MenuBtn({
  icon: Icon,
  label,
  color,
  onClick,
}: {
  icon: typeof Copy
  label: string
  color: string
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors"
      style={{ color }}
      title={label}
      onMouseEnter={(e) => e.currentTarget.style.background = `${color}10`}
      onMouseLeave={(e) => e.currentTarget.style.background = "transparent"}
    >
      <Icon className="h-3 w-3" />
      <span className="hidden sm:inline">{label}</span>
    </button>
  )
}

// ─── Demo 章节生成 ──────────────────────────────

function generateDemoChapters(title: string, format?: string): Chapter[] {
  const isEpub = format === "epub"
  if (title.includes("人间失格")) {
    return [
      {
        id: "ch-0", order: 0, title: "序言",
        content: `我这一生，尽是可耻之事。\n\n我无法理解人类的生活。我从小体弱多病，常常卧病在床，总是带着淡淡的悲哀，望着天花板上的污点发呆。\n\n我生长在东北的乡下，第一次见到火车，是在小学高年级的时候。我在桥上俯视着铁轨上的火车，心中并没有觉得它有什么了不起，反而觉得它不过是在地上跑的虫子罢了。\n\n我不吃饭，是因为我不饿。这件事对我来说，是最难解释的事情。每当家人问我饿不饿的时候，我总是不知道该怎么回答。我只是不想吃饭而已，我从来没有真正感受过饥饿是什么滋味。\n\n我对人类的生活一无所知。我害怕人类，害怕他们的暴力，害怕他们的虚伪，害怕他们的一切。我只能用搞笑来掩饰我的恐惧，只能用滑稽的表演来换取一丝安全感。\n\n我是个胆小鬼，连幸福都害怕。碰到棉花也会受伤，遇到幸福也会受伤。我总是在担心，担心美好的事物会在我不经意间溜走，担心幸福只是昙花一现，转眼就会消失得无影无踪。`
      },
      {
        id: "ch-1", order: 1, title: "第一手札",
        content: `我过着一种充满羞耻的生活。\n\n我从小就害怕人类。面对人类，我总是紧张不安，总是战战兢兢。我不知道该怎么和人相处，不知道该说什么话，不知道该做什么表情。\n\n为了掩饰这种恐惧，我学会了搞笑。我用滑稽的表情和动作，来讨好周围的人。我成了大家的开心果，成了所有人都喜欢的孩子。但没有人知道，在那些搞笑的背后，隐藏着多么深的恐惧和不安。\n\n我对人类充满了疑惑。他们为什么要吃饭？为什么要睡觉？为什么要工作？为什么要活着？这些问题在我看来，都是那么的不可思议。\n\n我从来没有真正感受到饥饿的滋味。对我来说，吃饭只是一种义务，一种不得不完成的任务。每当家人叫我吃饭的时候，我总是拖着沉重的脚步，走向餐桌，勉强咽下那些食物。\n\n我害怕人类的暴力。我害怕他们的愤怒，害怕他们的争吵，害怕他们的一切冲突。每当看到有人吵架，我就会感到一阵眩晕，感到整个世界都在旋转。\n\n我是个胆小的人。我害怕一切，害怕所有人。我只能用搞笑来保护自己，只能用滑稽来掩饰我的软弱。`
      },
      {
        id: "ch-2", order: 2, title: "第二手札",
        content: `我在学校里，也是个异类。\n\n我学习成绩不好，也不擅长运动。我总是一个人坐在角落里，默默地看着窗外。我不知道该怎么和同学相处，不知道该加入他们的游戏，还是该继续一个人待着。\n\n我最擅长的事情，就是搞笑。在课堂上，我会故意做出滑稽的表情，说出搞笑的话，让全班同学都笑起来。老师虽然会批评我，但也忍不住露出笑容。\n\n我用这种方式，换取了一点点安全感。只要大家在笑，我就觉得自己是安全的。只要大家觉得我是个搞笑的人，我就不用担心他们会伤害我。\n\n但这种安全感是虚假的，是脆弱的。我知道，只要我停止搞笑，只要我露出真实的自己，大家就会讨厌我，就会抛弃我。\n\n所以我只能一直笑，一直表演，一直做那个搞笑的孩子。我不能停下来，也不敢停下来。\n\n我对人类的恐惧，与日俱增。我害怕他们的眼光，害怕他们的评价，害怕他们的期待。我只能用搞笑来逃避，只能用滑稽来掩饰。\n\n我是个小丑，一个戴着面具的小丑。我在舞台上表演，台下的观众在笑。但没有人知道，面具背后的那张脸，在流着泪。`
      },
      {
        id: "ch-3", order: 3, title: "第三手札",
        content: `我长大后，来到了东京。\n\n都市的繁华，让我感到更加的孤独和不安。到处都是人，到处都是陌生的面孔，到处都是我无法理解的事情。\n\n我在一间咖啡馆里打工，认识了一个叫竹一的男人。他看穿了我的伪装，看穿了我搞笑背后的软弱和恐惧。他对我说，你这样下去，是不行的。\n\n竹一的话，像一把尖刀，刺进了我的心里。我第一次被人看穿，第一次被人说出了我最深处的秘密。\n\n我开始画画。我画的是一些奇怪的画，一些充满了痛苦和绝望的画。画画的时候，我可以暂时忘记恐惧，可以暂时做回我自己。\n\n但画画并不能拯救我。我依然害怕人类，依然无法正常地生活。我只能继续我的搞笑，继续我的表演。\n\n我和一个叫恒子的女人在一起了。恒子是个善良的女人，她对我很好，她不嫌弃我的软弱和无能。\n\n但我还是伤害了她。我是个无能的人，是个只会给别人带来痛苦的人。我离开了恒子，独自一人走向了更深的黑暗。\n\n我这一生，尽是可耻之事。我对不起所有关心我的人，对不起所有爱过我的人。我是个废物，是个垃圾，是个不该活在这个世界上的人。`
      },
      {
        id: "ch-4", order: 4, title: "后记",
        content: `我写下这些手札，不是为了博取同情，也不是为了辩解什么。\n\n我只是想记录下我这可耻的一生，记录下我所有的懦弱、所有的虚伪、所有的罪恶。\n\n也许有人会说，你没有那么坏，你只是太敏感了。但我知道，我就是这样的人。我生来就是这样，我改变不了。\n\n我对不起我的父母，对不起我的妻子，对不起我的孩子。我给他们带来了太多的痛苦和耻辱。\n\n如果有来生，如果有机会重新做人，我想做一个正常的人，做一个可以正常吃饭、正常睡觉、正常工作、正常生活的人。\n\n但今生今世，我只能这样了。我这一生，尽是可耻之事。\n\n——大庭叶藏`
      },
    ]
  }

  if (title.includes("瓦尔登湖") || title.includes("梭罗")) {
    return [
      {
        id: "ch-0", order: 0, title: "经济篇",
        content: `当我写后面那些篇页，或者后面那一大堆文字的时候，我是在孤独地生活着，在森林中，在马萨诸塞州的康科德城，瓦尔登湖的湖岸上，在我亲手建筑的木屋里，距离任何邻居一英里，只靠着我双手劳动，养活我自己。\n\n在那里，我住了两年又两个月。目前，我又是文明生活中的过客了。\n\n我无意写一首闷闷不乐的颂歌，却要像破晓晨鸡在栖木上引吭啼唱，只要能唤醒我的左邻右舍就好。\n\n本书中所记录下来的，大都是我两年多日常生活中的所见所闻所思所感。也许有人会问，一个人住在森林里，过着那样孤独的生活，有什么好写的呢？\n\n我的回答是：每一个人，都应该去探索自己的生活方式，去寻找自己真正想要的东西。大多数人，过着平静的绝望生活。他们心中没有歌，眼中没有光，只是机械地重复着每一天。\n\n我不愿意过那样的生活。我希望活得深刻，吸取生命中所有的精华，把非生命的一切都击溃，以免当我生命终结时，发现自己从没有活过。\n\n我到林中去，因为我希望谨慎地生活，只面对生活的基本事实，看看我是否学得到生活要教育我的东西，免得到了临死的时候，才发现我根本就没有生活过。`
      },
      {
        id: "ch-1", order: 1, title: "我生活的地方；我为何生活",
        content: `在我们能够阅读、能够开始真正的阅读之前，我们还需要一些准备。我们需要一个安静的地方，一个可以让我们静下心来的地方。\n\n对我来说，瓦尔登湖就是这样的一个地方。湖水清澈，四周环绕着森林，远离尘嚣，远离人类的喧嚣。\n\n每天清晨，我都会来到湖边，看着朝阳从湖面升起，看着金色的阳光洒在水面上，波光粼粼，美不胜收。\n\n这样的时刻，让我感到内心的宁静，感到生命的美好。我不再焦虑，不再迷茫，我只是静静地存在着，感受着这一切。\n\n我常常想，为什么大多数人都过着那样忙碌的生活？他们不停地工作，不停地赚钱，不停地消费，却从来没有停下来，问问自己，这一切到底是为了什么？\n\n生活的意义是什么？难道就是为了赚更多的钱，住更大的房子，买更好的车吗？\n\n不，不是的。生活的意义，不在于物质的积累，而在于精神的丰富。一个人的内心，如果充满了爱和美，充满了智慧和慈悲，那么他就是富有的。\n\n我在瓦尔登湖的生活，虽然简朴，却很充实。我有时间阅读，有时间思考，有时间感受自然的美好。我觉得，这才是真正的生活。`
      },
      {
        id: "ch-2", order: 2, title: "阅读",
        content: `我们应该像古代的圣贤一样，用最崇高的思想来充实我们的头脑。我们应该阅读最好的书，思考最深刻的问题，追求最崇高的理想。\n\n但大多数人，却只阅读一些浅薄的东西，一些娱乐性的东西，一些让他们暂时忘记痛苦的东西。\n\n他们不喜欢阅读那些需要思考的书，不喜欢那些挑战他们观念的书，不喜欢那些让他们感到不安的书。\n\n但真正的阅读，恰恰应该是这样的。真正的阅读，应该让我们感到不安，感到困惑，感到挑战。只有这样，我们才能成长，才能进步。\n\n我喜欢阅读经典的著作，喜欢那些经过时间考验的书。这些书，蕴含着人类最深刻的智慧，最美好的情感，最崇高的理想。\n\n每当我读到一本好书，我就觉得自己好像交了一个好朋友。这个朋友，不会离我而去，不会背叛我，会一直陪伴着我，给我智慧和力量。\n\n我希望更多的人，能够爱上阅读，能够在书中找到自己的精神家园。因为只有这样，我们的生活才会有意义，我们的人生才会有价值。`
      },
      {
        id: "ch-3", order: 3, title: "孤独",
        content: `孤独，是一种美妙的感觉。\n\n当我独自一人，走在森林中，走在湖边，我感到一种深深的宁静。我不再需要表演，不再需要伪装，我可以做我自己。\n\n很多人害怕孤独，害怕一个人待着。他们总是想要和别人在一起，总是想要找些什么事情来做，总是想要填满每一分每一秒的时间。\n\n但他们不知道，孤独是一种礼物，是一种珍贵的体验。只有在孤独中，我们才能真正地面对自己，才能真正地思考人生，才能真正地找到内心的平静。\n\n我从不感到孤独，也从不感到寂寞。因为我有大自然作伴，有阅读作伴，有思考作伴。这些，比任何人类的陪伴都更加珍贵，更加持久。\n\n有时候，我会遇到一些从城里来的访客。他们来看望我，来和我聊天，来了解我的生活。我很高兴见到他们，但当他们离开的时候，我也不感到难过。\n\n因为我知道，真正的友谊，不在于距离的远近，也不在于见面的频繁。真正的友谊，在于心灵的相通，在于精神的共鸣。\n\n我在瓦尔登湖的生活，虽然孤独，却很充实。我感到自己是一个完整的人，一个自由的人，一个真正活着的人。`
      },
    ]
  }

  // 默认：通用章节
  return [
    {
      id: "ch-0", order: 0, title: `${isEpub ? "第一章" : "第一部分"} 开篇`,
      content: `这是《${title}》的开篇部分。\n\n一本书的开始，就像一段旅程的起点。我们带着好奇和期待，踏上这段未知的旅途。我们不知道前方会有什么，不知道会遇到什么样的人，什么样的事，什么样的风景。\n\n但正是这种未知，让阅读变得如此迷人。每一页，都可能带来新的发现；每一章，都可能带来新的感悟。\n\n读书，就像是和作者进行一场对话。作者把他的思想、他的情感、他的经历，写在纸上。而我们读者，则通过阅读，去理解，去感受，去共鸣。\n\n在这个快节奏的时代，能够静下心来，好好地读一本书，是一件多么奢侈的事情。但也是一件多么必要的事情。\n\n因为只有通过阅读，我们才能超越眼前的生活，才能看到更广阔的世界，才能理解更多的人生。\n\n愿这本书，能够带给你一些启发，一些感动，一些美好。愿你在阅读中，找到属于自己的那片森林，那片湖泊。`
    },
    {
      id: "ch-1", order: 1, title: `${isEpub ? "第二章" : "第二部分"} 深入`,
      content: `随着阅读的深入，我们逐渐走进了书的世界。\n\n我们认识了书中的人物，了解了他们的性格，他们的命运，他们的喜怒哀乐。我们跟着他们一起欢笑，一起流泪，一起成长。\n\n一本好书，就像一个好朋友。它不会背叛你，不会离开你，会一直陪伴着你。在你快乐的时候，它会和你分享快乐；在你悲伤的时候，它会给你安慰和力量。\n\n我常常想，人类最伟大的发明是什么？是火？是车轮？是电？还是计算机？\n\n不，我觉得，人类最伟大的发明，是文字。因为有了文字，我们的思想才得以传承，我们的情感才得以传递，我们的文明才得以延续。\n\n在文字出现之前，人类的智慧，只能靠口耳相传，只能靠记忆。记忆是靠不住的，会衰退，会变形，会消失。但文字不会，文字可以穿越时空，穿越千年，把古人的智慧，传到我们的手中。\n\n这是多么神奇的事情啊！当我们翻开一本几千年前的书，我们其实是在和几千年前的智者对话。他们的思想，他们的情感，他们的智慧，通过文字，跨越了时空，来到了我们面前。\n\n所以，让我们珍惜每一次阅读的机会吧。因为每一次阅读，都是一次穿越时空的对话，都是一次与伟大心灵的相遇。`
    },
    {
      id: "ch-2", order: 2, title: `${isEpub ? "第三章" : "第三部分"} 高潮`,
      content: `故事的高潮，总是最扣人心弦的部分。\n\n我们屏住呼吸，跟随着主人公，经历着一场又一场的考验。我们为他们的成功而欢呼，为他们的失败而叹息，为他们的选择而思索。\n\n好的故事，不仅仅是故事。它是一面镜子，照见我们自己的生活，自己的选择，自己的命运。\n\n我们在书中看到的，不只是别人的故事，更是我们自己的影子。我们在主人公身上，看到了自己的渴望，自己的恐惧，自己的挣扎。\n\n这就是文学的力量。它让我们在别人的故事里，流自己的眼泪；在别人的命运里，思考自己的人生。\n\n我相信，每一个爱读书的人，都有过这样的体验：读到某一页，某一段，某一句话，突然感到心头一震，好像被什么东西击中了一样。\n\n那句话，好像就是写给你的，好像就是你想说而说不出来的。那一刻，你感到自己被理解了，被看见了，被深深地触动了。\n\n这就是阅读最美妙的时刻。那一刻，你和作者之间，建立了一种深刻的连接。你知道，在这个世界上，有人和你一样，思考着同样的问题，感受着同样的情感。\n\n你不再孤独了。`
    },
    {
      id: "ch-3", order: 3, title: `${isEpub ? "第四章" : "第四部分"} 尾声`,
      content: `书读完了，但思考不会停止。\n\n合上书本，我们回到了现实生活。但书中的那些人物、那些故事、那些思想，已经深深地印在了我们的脑海里，融入了我们的血液里。\n\n它们会在某个不经意的时刻，突然浮现在我们的脑海中，给我们启发，给我们力量，给我们安慰。\n\n这就是读书的意义。它不是为了炫耀，不是为了功利，而是为了丰富我们的内心，提升我们的境界，让我们成为更好的人。\n\n我希望，这本《${title}》，能够在你的心中，留下一些什么。也许是一个难忘的人物，也许是一句动人的话语，也许是一个深刻的道理。\n\n无论是什么，只要它曾经触动过你，曾经让你停下来思考，曾经让你的内心变得更加柔软，更加丰富，那么这次阅读，就是有意义的。\n\n感谢你读完了这本书。感谢你愿意花时间，和我一起走完这段旅程。\n\n愿你的人生，也像一本好书，有精彩的开篇，有动人的高潮，有圆满的结局。\n\n愿你在人生的旅途中，永远有书相伴，永远有爱相随，永远有光指引。\n\n—— 完 ——`
    },
  ]
}
