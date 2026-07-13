/**
 * 书架摘录跳转：在子项目页面读取待处理的书架摘录（PDF 或 EPUB/TXT）。
 * 书架阅读器选中文字 → 选「跳转到子项目」→ 写入 localStorage → 跳转。
 * 目标页面在 mount 时调用 readPendingPdfExcerpt() 读取并清除。
 */

export interface PendingPdfExcerpt {
  text: string
  bookTitle: string
  author: string
  page?: number
  chapter?: string
  bookId: string
  target: string
  createdAt: string
}

export const LS_PENDING_EXCERPT = "pendingPdfExcerpt"

/** 读取并清除 pendingPdfExcerpt；返回 null 表示没有待处理摘录 */
export function readPendingPdfExcerpt(): PendingPdfExcerpt | null {
  if (typeof window === "undefined") return null
  try {
    const raw = localStorage.getItem(LS_PENDING_EXCERPT)
    if (!raw) return null
    localStorage.removeItem(LS_PENDING_EXCERPT)
    return JSON.parse(raw) as PendingPdfExcerpt
  } catch {
    return null
  }
}

/** 格式化摘录为可粘贴到输入框的引用文本 */
export function formatExcerptAsQuote(excerpt: PendingPdfExcerpt): string {
  const authorPart = excerpt.author ? ` · ${excerpt.author}` : ""
  // 优先显示章节，其次显示页码
  const locPart = excerpt.chapter
    ? ` · ${excerpt.chapter}`
    : (excerpt.page ? ` · 第 ${excerpt.page} 页` : "")
  const header = `《${excerpt.bookTitle}》${authorPart}${locPart}`
  return `【来自书架摘录】${header}\n\n${excerpt.text}\n`
}
