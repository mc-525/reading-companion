"use client"

import { useEffect, useState, useRef, useCallback } from "react"
import {
  X, Copy, Check, Highlighter, Loader2, FileText, ChevronLeft, ChevronRight,
  BookOpen, Brain, Zap, PenLine, Trash2, ExternalLink, AlignJustify, LayoutGrid,
  AlertCircle,
} from "lucide-react"

export interface PdfReaderBook {
  id: string
  title: string
  author?: string
  filePath?: string
  fileName?: string
}

interface ExtractedPage {
  page: number
  text: string
}

interface ExtractionResult {
  pages: ExtractedPage[]
  totalPages: number
  totalChars: number
  preview: string
  note?: string
}

interface Highlight {
  id: string
  text: string
  page: number
  createdAt: string
}

interface SelectionMenu {
  x: number
  y: number
  text: string
  page: number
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

const LS_TEXT_CACHE = (bookId: string) => `pdf-text-${bookId}`
const LS_HIGHLIGHTS = (bookId: string) => `pdf-highlights-${bookId}`
const LS_PENDING_EXCERPT = "pendingPdfExcerpt"

/** 把页面文本按高亮区间切分，返回可渲染的片段数组 */
function splitByHighlights(text: string, highlights: Highlight[]): { text: string; hl: boolean }[] {
  if (!text) return [{ text: "", hl: false }]
  if (highlights.length === 0) return [{ text, hl: false }]

  // 收集所有匹配区间 [start, end)
  const intervals: [number, number][] = []
  for (const h of highlights) {
    if (!h.text || h.text.length < 1) continue
    let from = 0
    while (from <= text.length - h.text.length) {
      const idx = text.indexOf(h.text, from)
      if (idx === -1) break
      intervals.push([idx, idx + h.text.length])
      from = idx + h.text.length // 不重叠匹配
    }
  }
  if (intervals.length === 0) return [{ text, hl: false }]

  intervals.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  // 合并重叠
  const merged: [number, number][] = []
  for (const iv of intervals) {
    const last = merged[merged.length - 1]
    if (last && iv[0] <= last[1]) {
      last[1] = Math.max(last[1], iv[1])
    } else {
      merged.push([iv[0], iv[1]])
    }
  }

  const parts: { text: string; hl: boolean }[] = []
  let cursor = 0
  for (const [s, e] of merged) {
    if (s > cursor) parts.push({ text: text.slice(cursor, s), hl: false })
    parts.push({ text: text.slice(s, e), hl: true })
    cursor = e
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), hl: false })
  return parts
}

export default function PdfReader({ book, onClose }: { book: PdfReaderBook; onClose: () => void }) {
  const [extracting, setExtracting] = useState(true)
  const [extractError, setExtractError] = useState("")
  const [data, setData] = useState<ExtractionResult | null>(null)
  const [activePage, setActivePage] = useState(1)
  const [layout, setLayout] = useState<"split" | "pdf" | "text">("split")
  const [highlights, setHighlights] = useState<Highlight[]>(() => {
    try {
      const raw = localStorage.getItem(LS_HIGHLIGHTS(book.id))
      return raw ? (JSON.parse(raw) as Highlight[]) : []
    } catch {
      return []
    }
  })
  const [menu, setMenu] = useState<SelectionMenu | null>(null)
  const [copied, setCopied] = useState(false)
  const [showHighlights, setShowHighlights] = useState(true)
  const textPanelRef = useRef<HTMLDivElement>(null)

  const fileUrl = book.filePath
    ? `/api/bookshelf/file?f=${encodeURIComponent(book.filePath)}`
    : ""

  // 提取文本（带 localStorage 缓存）
  const extract = useCallback(async () => {
    setExtracting(true)
    setExtractError("")
    try {
      // 先读缓存
      const cached = typeof window !== "undefined"
        ? localStorage.getItem(LS_TEXT_CACHE(book.id))
        : null
      if (cached) {
        const parsed = JSON.parse(cached) as ExtractionResult
        setData(parsed)
        setExtracting(false)
        if (parsed.pages.length > 0) setActivePage(parsed.pages[0].page)
        return
      }
      const res = await fetch(
        `/api/bookshelf/extract-text?f=${encodeURIComponent(book.filePath || "")}&bookId=${book.id}`
      )
      const json = await res.json()
      if (json.success) {
        setData(json.data)
        if (json.data.pages.length > 0) setActivePage(json.data.pages[0].page)
        // 写缓存（仅当不太大时）
        if (json.data.totalChars < 500000) {
          localStorage.setItem(LS_TEXT_CACHE(book.id), JSON.stringify(json.data))
        }
      } else {
        setExtractError(json.error || "文本提取失败")
      }
    } catch (e) {
      setExtractError(e instanceof Error ? e.message : "网络错误")
    } finally {
      setExtracting(false)
    }
  }, [book.id, book.filePath])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 书籍切换时触发文本提取，setState 是数据加载的标准模式
    extract()
  }, [book.id, extract])

  // 监听文本面板内的选择
  useEffect(() => {
    const panel = textPanelRef.current
    if (!panel) return

    const handleSelection = () => {
      const sel = window.getSelection()
      if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
        setMenu(null)
        return
      }
      const text = sel.toString().trim()
      if (text.length < 1) {
        setMenu(null)
        return
      }
      const range = sel.getRangeAt(0)
      const rect = range.getBoundingClientRect()
      if (rect.width === 0 && rect.height === 0) {
        setMenu(null)
        return
      }
      // 确认选择在文本面板内
      if (!panel.contains(range.commonAncestorContainer)) {
        setMenu(null)
        return
      }
      // 找到所在页
      const pageEl = (range.commonAncestorContainer as Node).parentElement?.closest("[data-page]")
      const page = pageEl ? Number(pageEl.getAttribute("data-page")) : activePage

      setMenu({
        x: rect.left + rect.width / 2,
        y: rect.top - 8,
        text,
        page,
      })
    }

    document.addEventListener("selectionchange", handleSelection)
    return () => document.removeEventListener("selectionchange", handleSelection)
  }, [activePage])

  // ESC 关闭
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (menu) setMenu(null)
        else onClose()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [menu, onClose])

  const saveHighlights = (list: Highlight[]) => {
    setHighlights(list)
    localStorage.setItem(LS_HIGHLIGHTS(book.id), JSON.stringify(list))
  }

  const addHighlight = (text: string, page: number) => {
    const hl: Highlight = {
      id: `hl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text,
      page,
      createdAt: new Date().toISOString(),
    }
    saveHighlights([hl, ...highlights])
    setMenu(null)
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
    setMenu(null)
    window.getSelection()?.removeAllRanges()
  }

  const jumpTo = (target: JumpTarget, text: string, page: number) => {
    const payload = {
      text,
      bookTitle: book.title,
      author: book.author || "",
      page,
      bookId: book.id,
      target: target.key,
      createdAt: new Date().toISOString(),
    }
    localStorage.setItem(LS_PENDING_EXCERPT, JSON.stringify(payload))
    setMenu(null)
    window.getSelection()?.removeAllRanges()
    window.location.assign(target.href)
  }

  const currentPageData = data?.pages.find(p => p.page === activePage) || null
  const pageHighlights = highlights.filter(h => h.page === activePage)

  const goPrev = () => {
    if (!data) return
    const idx = data.pages.findIndex(p => p.page === activePage)
    if (idx > 0) setActivePage(data.pages[idx - 1].page)
  }
  const goNext = () => {
    if (!data) return
    const idx = data.pages.findIndex(p => p.page === activePage)
    if (idx >= 0 && idx < data.pages.length - 1) setActivePage(data.pages[idx + 1].page)
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex flex-col"
      style={{ background: "var(--bg-page)" }}
    >
      {/* 顶栏 */}
      <div
        className="flex items-center justify-between gap-4 px-4 py-3 border-b shrink-0"
        style={{ background: "var(--bg-card)", borderColor: "var(--sienna-light)" }}
      >
        <div className="flex items-center gap-3 min-w-0">
          <FileText className="h-5 w-5 shrink-0" style={{ color: "var(--sienna-dark)" }} />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold truncate" style={{ color: "var(--text)" }}>
              {book.title}
            </h2>
            <p className="text-[11px] truncate" style={{ color: "var(--text-light)" }}>
              {book.author || "未知作者"}
              {data ? ` · ${data.totalPages} 页 · ${data.totalChars.toLocaleString()} 字` : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* 布局切换 */}
          <div
            className="flex items-center rounded-lg border overflow-hidden"
            style={{ borderColor: "var(--border)" }}
          >
            <button
              onClick={() => setLayout("pdf")}
              className="p-1.5 transition-colors"
              title="仅 PDF"
              style={{
                background: layout === "pdf" ? "var(--sienna-light)" : "transparent",
                color: layout === "pdf" ? "var(--sienna-dark)" : "var(--text-light)",
              }}
            >
              <FileText className="h-4 w-4" />
            </button>
            <button
              onClick={() => setLayout("split")}
              className="p-1.5 transition-colors"
              title="PDF + 文本"
              style={{
                background: layout === "split" ? "var(--sienna-light)" : "transparent",
                color: layout === "split" ? "var(--sienna-dark)" : "var(--text-light)",
              }}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              onClick={() => setLayout("text")}
              className="p-1.5 transition-colors"
              title="仅文本"
              style={{
                background: layout === "text" ? "var(--sienna-light)" : "transparent",
                color: layout === "text" ? "var(--sienna-dark)" : "var(--text-light)",
              }}
            >
              <AlignJustify className="h-4 w-4" />
            </button>
          </div>

          {fileUrl && (
            <a
              href={fileUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs transition-colors hover:bg-[var(--bg-hover)]"
              style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
              title="在新窗口打开原始 PDF"
            >
              <ExternalLink className="h-3.5 w-3.5" /> 新窗口
            </a>
          )}

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg transition-colors hover:bg-[var(--bg-hover)]"
            style={{ color: "var(--text-muted)" }}
            title="关闭 (Esc)"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* 主体 */}
      <div className="flex-1 flex min-h-0">
        {/* PDF 视图 */}
        {layout !== "text" && fileUrl && (
          <div
            className={layout === "split" ? "w-1/2 border-r" : "w-full"}
            style={{ borderColor: "var(--border)" }}
          >
            <iframe
              src={`${fileUrl}#view=FitH&toolbar=1&navpanes=0`}
              className="w-full h-full"
              title={book.title}
            />
          </div>
        )}

        {/* 文本面板 */}
        {layout !== "pdf" && (
          <div className={layout === "split" ? "w-1/2 flex flex-col min-w-0" : "w-full flex flex-col min-w-0"}>
            {/* 文本工具栏 */}
            <div
              className="flex items-center justify-between gap-2 px-3 py-2 border-b shrink-0"
              style={{ borderColor: "var(--border-light)", background: "var(--bg-soft)" }}
            >
              <div className="flex items-center gap-1">
                <button
                  onClick={goPrev}
                  disabled={!data || activePage <= (data.pages[0]?.page ?? 1)}
                  className="p-1 rounded hover:bg-[var(--bg-hover)] disabled:opacity-30"
                  style={{ color: "var(--text-muted)" }}
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <span className="text-xs px-2" style={{ color: "var(--text-muted)" }}>
                  {data && data.pages.length > 0 ? (
                    <>
                      第 <span className="font-semibold" style={{ color: "var(--sienna-dark)" }}>{activePage}</span> / {data.totalPages} 页
                    </>
                  ) : "无文本"}
                </span>
                <button
                  onClick={goNext}
                  disabled={!data || activePage >= (data.pages[data.pages.length - 1]?.page ?? 1)}
                  className="p-1 rounded hover:bg-[var(--bg-hover)] disabled:opacity-30"
                  style={{ color: "var(--text-muted)" }}
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <span
                  className="text-[11px] flex items-center gap-1"
                  style={{ color: "var(--text-light)" }}
                  title="已划线条数"
                >
                  <Highlighter className="h-3 w-3" />
                  {highlights.length}
                </span>
                <button
                  onClick={() => setShowHighlights(s => !s)}
                  className="text-[11px] px-2 py-0.5 rounded border transition-colors hover:bg-[var(--bg-hover)]"
                  style={{
                    borderColor: "var(--border)",
                    color: showHighlights ? "var(--sienna-dark)" : "var(--text-light)",
                  }}
                >
                  {showHighlights ? "隐藏摘录" : "显示摘录"}
                </button>
              </div>
            </div>

            {/* 提取状态 */}
            {extracting && (
              <div className="flex flex-col items-center justify-center py-16 gap-2">
                <Loader2 className="h-6 w-6 animate-spin" style={{ color: "var(--sienna)" }} />
                <p className="text-xs" style={{ color: "var(--text-light)" }}>正在识别 PDF 内容…</p>
              </div>
            )}

            {!extracting && extractError && (
              <div className="flex flex-col items-center justify-center py-16 gap-3 px-6 text-center">
                <AlertCircle className="h-6 w-6" style={{ color: "var(--terracotta)" }} />
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  文本提取失败：{extractError}
                </p>
                <p className="text-[11px]" style={{ color: "var(--text-light)" }}>
                  你仍可在左侧 PDF 中阅读、复制；或在右侧手动粘贴摘录后跳转记录。
                </p>
                <button
                  onClick={extract}
                  className="text-xs px-3 py-1.5 rounded-lg border"
                  style={{ borderColor: "var(--sienna)", color: "var(--sienna-dark)" }}
                >
                  重试提取
                </button>
              </div>
            )}

            {!extracting && !extractError && data && data.pages.length === 0 && (
              <div className="flex flex-col items-center justify-center py-16 gap-2 px-6 text-center">
                <AlignJustify className="h-6 w-6" style={{ color: "var(--text-light)" }} />
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  {data.note || "该 PDF 未提取到文本（可能是扫描件）"}
                </p>
                <p className="text-[11px]" style={{ color: "var(--text-light)" }}>
                  仍可在左侧阅读 PDF，复制后用「手动摘录」跳转记录。
                </p>
                <ManualExcerptButton book={book} />
              </div>
            )}

            {/* 文本内容 */}
            {!extracting && !extractError && data && data.pages.length > 0 && currentPageData && (
              <div
                ref={textPanelRef}
                className="flex-1 overflow-y-auto px-6 py-5 select-text"
                style={{ color: "var(--text)" }}
                onMouseDown={() => menu && setMenu(null)}
              >
                <div
                  data-page={activePage}
                  className="text-sm leading-7 whitespace-pre-wrap break-words"
                  style={{ fontFamily: "var(--font-serif, Georgia, serif)" }}
                >
                  {splitByHighlights(currentPageData.text, pageHighlights).map((part, i) =>
                    part.hl ? (
                      <mark
                        key={i}
                        className="rounded px-0.5"
                        style={{ background: "var(--amber-light)", color: "inherit" }}
                      >
                        {part.text}
                      </mark>
                    ) : (
                      <span key={i}>{part.text}</span>
                    )
                  )}
                </div>
              </div>
            )}

            {/* 摘录列表 */}
            {!extracting && showHighlights && highlights.length > 0 && (
              <div
                className="border-t shrink-0 max-h-[35%] overflow-y-auto"
                style={{ borderColor: "var(--border-light)", background: "var(--bg-soft)" }}
              >
                <div className="px-4 py-2 text-[11px] font-semibold sticky top-0" style={{ color: "var(--text-muted)", background: "var(--bg-soft)" }}>
                  划线 / 摘录 ({highlights.length})
                </div>
                <div className="px-3 pb-3 space-y-2">
                  {highlights.map(hl => (
                    <div
                      key={hl.id}
                      className="rounded-lg border p-2.5 group"
                      style={{ borderColor: "var(--border-light)", background: "var(--bg-card)" }}
                    >
                      <p className="text-xs leading-relaxed line-clamp-3" style={{ color: "var(--text)" }}>
                        {hl.text}
                      </p>
                      <div className="flex items-center justify-between mt-1.5">
                        <span className="text-[10px]" style={{ color: "var(--text-light)" }}>
                          P{hl.page}
                        </span>
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => copyText(hl.text)}
                            className="p-1 rounded hover:bg-[var(--bg-hover)]"
                            title="复制"
                            style={{ color: "var(--text-muted)" }}
                          >
                            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                          </button>
                          <button
                            onClick={() => setActivePage(hl.page)}
                            className="p-1 rounded hover:bg-[var(--bg-hover)] text-[10px] px-1.5"
                            title="跳到该页"
                            style={{ color: "var(--text-muted)" }}
                          >
                            跳转
                          </button>
                          <button
                            onClick={() => removeHighlight(hl.id)}
                            className="p-1 rounded hover:bg-[var(--bg-hover)]"
                            title="删除"
                            style={{ color: "var(--terracotta)" }}
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 选中浮动菜单 */}
      {menu && (
        <div
          className="fixed z-[110] flex items-center gap-0.5 rounded-xl shadow-2xl border px-1 py-1"
          style={{
            left: menu.x,
            top: menu.y,
            transform: "translate(-50%, -100%)",
            background: "var(--bg-card)",
            borderColor: "var(--sienna-light)",
          }}
          onMouseDown={(e) => e.preventDefault()}
        >
          <MenuBtn
            icon={copied ? Check : Copy}
            label={copied ? "已复制" : "复制"}
            color="var(--text-muted)"
            onClick={() => copyText(menu.text)}
          />
          <MenuBtn
            icon={Highlighter}
            label="划线"
            color="var(--amber-dark)"
            onClick={() => addHighlight(menu.text, menu.page)}
          />
          <div className="w-px h-4 mx-0.5" style={{ background: "var(--border-light)" }} />
          {JUMP_TARGETS.map(t => {
            const Icon = t.icon
            return (
              <MenuBtn
                key={t.key}
                icon={Icon}
                label={t.label}
                color={t.color}
                onClick={() => jumpTo(t, menu.text, menu.page)}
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
      className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium transition-colors hover:bg-[var(--bg-hover)]"
      style={{ color }}
      title={label}
    >
      <Icon className="h-3 w-3" />
      <span className="hidden sm:inline">{label}</span>
    </button>
  )
}

/** 手动摘录入口：当自动提取失败或扫描件时，让用户粘贴文本后跳转 */
function ManualExcerptButton({ book }: { book: PdfReaderBook }) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState("")
  const [page, setPage] = useState(1)

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="text-xs px-3 py-1.5 rounded-lg border"
        style={{ borderColor: "var(--sienna)", color: "var(--sienna-dark)" }}
      >
        手动摘录并跳转
      </button>
    )
  }

  const jump = (target: JumpTarget) => {
    if (!text.trim()) return
    const payload = {
      text: text.trim(),
      bookTitle: book.title,
      author: book.author || "",
      page,
      bookId: book.id,
      target: target.key,
      createdAt: new Date().toISOString(),
    }
    localStorage.setItem(LS_PENDING_EXCERPT, JSON.stringify(payload))
    window.location.assign(target.href)
  }

  return (
    <div className="mt-3 w-full max-w-md space-y-2">
      <textarea
        value={text}
        onChange={e => setText(e.target.value)}
        placeholder="粘贴从 PDF 复制的文字…"
        className="w-full rounded-lg border px-3 py-2 text-xs min-h-[80px] outline-none"
        style={{ borderColor: "var(--border)", background: "var(--bg-card)", color: "var(--text)" }}
      />
      <div className="flex items-center gap-2">
        <input
          type="number"
          value={page}
          onChange={e => setPage(Number(e.target.value) || 1)}
          min={1}
          className="w-16 rounded-lg border px-2 py-1 text-xs outline-none"
          style={{ borderColor: "var(--border)", background: "var(--bg-card)", color: "var(--text)" }}
        />
        <span className="text-[11px]" style={{ color: "var(--text-light)" }}>页码</span>
        <div className="flex flex-wrap gap-1 ml-auto">
          {JUMP_TARGETS.map(t => {
            const Icon = t.icon
            return (
              <button
                key={t.key}
                onClick={() => jump(t)}
                disabled={!text.trim()}
                className="flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] disabled:opacity-40"
                style={{ borderColor: t.color, color: t.color }}
              >
                <Icon className="h-3 w-3" /> {t.label}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
