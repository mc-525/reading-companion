/* eslint-disable @typescript-eslint/no-explicit-any -- 拦截器需处理多种动态 API 数据结构，用 any 简化处理 */
/**
 * 林间随笔 - 阅读伴侣 客户端 Demo 模式 fetch 拦截器
 *
 * 在浏览器端替换全局 fetch，将所有 /api/ 开头的请求拦截并返回示例数据，
 * 使整个 Next.js 应用可以在没有后端的情况下运行。
 *
 * 启用条件（满足任一）：
 *   1. localStorage 中 "demo-mode" === "true"
 *   2. 当前不在 localhost 上访问（如直接打开静态导出站点）
 *
 * 对于写入操作（POST 保存笔记 / 添加书籍 / 记录情绪等），
 * 新数据会持久化到 localStorage，并在后续 GET 请求中与示例数据合并返回。
 *
 * 搜索功能会真正在示例数据中匹配关键词。
 */

import {
  demoBooks,
  demoReadingNotes,
  demoReflections,
  demoEmotions,
  demoThemes,
  demoThemeItems,
  demoTreeholePosts,
  demoPdfText,
  demoAiResponses,
  demoStatsPage,
  demoHealth,
} from "./demo-data"

// ─── localStorage 持久化辅助 ─────────────────────────────────
// 每个集合在 localStorage 中维护一个数组，保存用户在 demo 模式下新增的数据。

const STORE_KEYS = {
  books: "demo-store-books",
  reflections: "demo-store-reflections",
  emotions: "demo-store-emotions",
  treehole: "demo-store-treehole",
  themes: "demo-store-themes",
  themeItems: "demo-store-theme-items",
  readingNotes: "demo-store-reading-notes",
} as const

function readStore<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T[]) : []
  } catch {
    return []
  }
}

function writeStore<T>(key: string, items: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(items))
  } catch {
    /* localStorage 不可用时静默失败 */
  }
}

function pushStore<T>(key: string, item: T): T {
  const items = readStore<T>(key)
  items.unshift(item)
  writeStore(key, items)
  return item
}

// 兼容 id 在顶层（如 book/reflection）或在 _meta.id（如 reading note）两种结构
function recordId(it: any): string {
  return it?.id || it?._meta?.id || ""
}

function removeFromStore<T>(key: string, id: string): boolean {
  const items = readStore<T>(key)
  const next = items.filter((it) => recordId(it) !== id)
  if (next.length !== items.length) {
    writeStore(key, next)
    return true
  }
  return false
}

// ─── 工具函数 ─────────────────────────────────────────────────

/** 构造 JSON Response */
function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

/** 解析 POST/PUT 请求体 */
async function parseBody(init?: RequestInit): Promise<any> {
  if (!init?.body) return {}
  try {
    if (typeof init.body === "string") return JSON.parse(init.body)
    // 支持 Blob / ArrayBuffer 等少见场景
    if (init.body instanceof Blob) return JSON.parse(await init.body.text())
    if (init.body instanceof ArrayBuffer) return JSON.parse(new TextDecoder().decode(init.body))
  } catch {
    /* 解析失败返回空对象 */
  }
  return {}
}

/** 按字段降序排序（newest first），兼容 created_at / createdAt / addedAt */
function sortByDateDesc<T extends Record<string, any>>(arr: T[]): T[] {
  return arr.slice().sort((a, b) => {
    const da = a._meta?.created_at || a.createdAt || a.addedAt || ""
    const db = b._meta?.created_at || b.createdAt || b.addedAt || ""
    return db.localeCompare(da)
  })
}

/** 取日期字符串 YYYY-MM-DD */
function dateKey(iso: string): string {
  return (iso || "").slice(0, 10)
}

// ─── 统计计算（基于合并后的阅读笔记动态计算） ─────────────────

function computeStats(notes: any[]) {
  const now = new Date()
  const thisMonth = now.getMonth()
  const thisYear = now.getFullYear()

  const categories: Record<string, number> = {}
  const byDate: Record<string, number> = {}

  for (const n of notes) {
    const created = n._meta?.created_at || n.created_at || ""
    const d = dateKey(created)
    if (d) byDate[d] = (byDate[d] || 0) + 1
    const cat = n.content_type || n.category || n._meta?.type || "uncategorized"
    categories[cat] = (categories[cat] || 0) + 1
  }

  return {
    total: notes.length,
    thisMonth: notes.filter((n) => {
      const created = n._meta?.created_at || n.created_at || ""
      const d = new Date(created)
      return d.getMonth() === thisMonth && d.getFullYear() === thisYear
    }).length,
    categories,
    byDate,
  }
}

// ─── 搜索（真正在示例数据中匹配关键词） ───────────────────────

function searchDemoData(query: string) {
  const q = query.toLowerCase().trim()
  if (!q) return []

  const results: any[] = []

  // 1. 阅读笔记
  for (const n of demoReadingNotes) {
    const text = [
      n.content_summary, n.author_viewpoint, n.key_logic,
      n.values_analysis, n.reading_observation, n.mind_map,
      ...(n.core_topics || []), ...(n.key_quotes || []),
      ...(n.deep_questions || []), ...(n.emotions_evoked || []),
      n._meta?.source_text,
    ].filter(Boolean).join(" ").toLowerCase()
    if (text.includes(q)) {
      results.push({
        id: n._meta?.id,
        type: "reading",
        title: n.core_topics?.[0] || (n._meta?.source_text as string)?.slice(0, 40) || "阅读笔记",
        snippet: (n.content_summary as string)?.slice(0, 120) || "",
        date: n._meta?.created_at || "",
        tags: n.core_topics?.slice(0, 3),
        url: "/reading",
      })
    }
  }

  // 2. 思考记录
  const allReflections = mergeReflections()
  for (const r of allReflections) {
    const text = [r.content, r.linkedTitle, r.linkedQuote, r.linkedAuthor].filter(Boolean).join(" ").toLowerCase()
    if (text.includes(q)) {
      results.push({
        id: r.id,
        type: "reflection",
        title: r.linkedTitle || r.content?.slice(0, 40) || "思考记录",
        snippet: r.content?.slice(0, 120) || "",
        date: r.createdAt || "",
        url: "/reflections",
      })
    }
  }

  // 3. 情绪记录
  const allEmotions = mergeEmotions()
  for (const e of allEmotions) {
    const text = [e.emotion, e.content, e.note].filter(Boolean).join(" ").toLowerCase()
    if (text.includes(q)) {
      results.push({
        id: e.id,
        type: "emotion",
        title: `${e.emoji || ""} ${e.emotion || "情绪记录"}`.trim(),
        snippet: e.content?.slice(0, 120) || "",
        date: e.createdAt || "",
        url: "/emotions",
      })
    }
  }

  // 4. 书架
  for (const b of mergeBooks()) {
    const text = [b.title, b.author, b.notes, b.tag].filter(Boolean).join(" ").toLowerCase()
    if (text.includes(q)) {
      results.push({
        id: b.id,
        type: "book",
        title: b.title || "未命名书籍",
        snippet: `${b.author || ""} — ${b.notes?.slice(0, 80) || ""}`,
        date: b.addedAt || "",
        url: "/bookshelf",
      })
    }
  }

  // 5. 主题
  for (const t of mergeThemes()) {
    const text = [t.name, t.description].filter(Boolean).join(" ").toLowerCase()
    if (text.includes(q)) {
      results.push({
        id: t.id,
        type: "theme",
        title: t.name || "未命名主题",
        snippet: t.description?.slice(0, 120) || "",
        date: t.createdAt || "",
        url: "/themes",
      })
    }
  }

  // 6. 树洞帖子
  for (const p of mergeTreehole()) {
    const text = [p.content, p.emotionLabel].filter(Boolean).join(" ").toLowerCase()
    if (text.includes(q)) {
      results.push({
        id: p.id,
        type: "treehole",
        title: `${p.emotionLabel ? p.emotionLabel + " " : ""}${p.content?.slice(0, 30) || "树洞"}`,
        snippet: p.content?.slice(0, 120) || "",
        date: p.createdAt || "",
        url: "/emotions",
      })
    }
  }

  results.sort((a, b) => (b.date || "").localeCompare(a.date || ""))
  return results.slice(0, 30)
}

// ─── 合并示例数据 + localStorage 新增数据 ─────────────────────

function mergeBooks(): any[] {
  return sortByDateDesc([...demoBooks, ...readStore<any>(STORE_KEYS.books)])
}
function mergeReflections(): any[] {
  return sortByDateDesc([...demoReflections, ...readStore<any>(STORE_KEYS.reflections)])
}
function mergeEmotions(): any[] {
  return sortByDateDesc([...demoEmotions, ...readStore<any>(STORE_KEYS.emotions)]).slice(0, 20)
}
function mergeThemes(): any[] {
  return sortByDateDesc([...demoThemes, ...readStore<any>(STORE_KEYS.themes)])
}
function mergeThemeItems(): any[] {
  return sortByDateDesc([...demoThemeItems, ...readStore<any>(STORE_KEYS.themeItems)])
}
function mergeTreehole(): any[] {
  return sortByDateDesc([...demoTreeholePosts, ...readStore<any>(STORE_KEYS.treehole)])
}
function mergeReadingNotes(): any[] {
  return sortByDateDesc([...demoReadingNotes, ...readStore<any>(STORE_KEYS.readingNotes)])
}

// ─── 简易内容分类（用于 quick-capture） ───────────────────────

function classifyContent(text: string): { type: string; title: string } {
  const t = text.toLowerCase()
  const emotionWords = ["感动", "难受", "开心", "共鸣", "悲伤", "焦虑", "平静", "释然", "震撼", "温暖", "孤独", "害怕"]
  const videoWords = ["视频", "观后", "刷到", "b站", "youtube", "抖音"]
  const reflectionWords = ["我想", "我觉得", "反思", "为什么", "是不是", "也许", "思考"]
  if (emotionWords.some((w) => t.includes(w))) return { type: "emotion", title: text.slice(0, 20) }
  if (videoWords.some((w) => t.includes(w))) return { type: "video", title: text.slice(0, 20) }
  if (reflectionWords.some((w) => t.includes(w))) return { type: "reflection", title: text.slice(0, 20) }
  return { type: "reading", title: text.slice(0, 20) }
}

// ─── 主拦截逻辑 ───────────────────────────────────────────────

export function initDemoFetch() {
  if (typeof window === "undefined") return

  // 避免重复安装
  if ((window as any).__demoFetchInstalled) return

  const isEnabled =
    localStorage.getItem("demo-mode") === "true" ||
    !window.location.hostname.includes("localhost")

  if (!isEnabled) return

  const originalFetch = window.fetch.bind(window)

  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.href : input.url

    // 只拦截 /api/ 开头的请求，其余放行
    if (!url.includes("/api/")) {
      return originalFetch(input as any, init)
    }

    // 解析路径与查询参数
    let path = ""
    let searchParams = new URLSearchParams()
    try {
      const u = new URL(url, window.location.origin)
      path = u.pathname
      searchParams = u.searchParams
    } catch {
      return originalFetch(input as any, init)
    }

    const method = (init?.method || "GET").toUpperCase()

    try {
      // ─── 阅读笔记列表 ───────────────────────────────
      if (path === "/api/reading/list" && method === "GET") {
        const notes = mergeReadingNotes()
        const stats = computeStats(notes)
        return jsonResponse({ success: true, data: notes, stats })
      }

      // ─── 统计页面 ───────────────────────────────────
      if (path === "/api/stats" && method === "GET") {
        return jsonResponse({ success: true, data: demoStatsPage })
      }

      // ─── 阅读分析（POST） ───────────────────────────
      if (path === "/api/reading" && method === "POST") {
        const body = await parseBody(init)
        const content = (body.content || "").toString()
        const data = {
          ...demoAiResponses.reading,
          _meta: {
            id: `rn-${Date.now()}`,
            created_at: new Date().toISOString(),
            source_text: content.slice(0, 500),
          },
        }
        // 持久化到 localStorage，使其出现在列表中
        pushStore(STORE_KEYS.readingNotes, data)
        return jsonResponse({
          success: true,
          data,
          emotionAnalysis: demoAiResponses.emotion,
        })
      }

      // ─── 书架 ───────────────────────────────────────
      if (path === "/api/bookshelf" && method === "GET") {
        return jsonResponse({ success: true, data: mergeBooks() })
      }
      if (path === "/api/bookshelf" && method === "POST") {
        const body = await parseBody(init)
        const book = {
          id: `book-${Date.now()}`,
          title: body.title || "未命名",
          author: body.author || "未知",
          notes: body.notes || "",
          sourceNoteId: body.sourceNoteId || null,
          coverUrl: body.coverUrl || "",
          status: body.status || "reading",
          tag: body.tag || "",
          filePath: body.filePath || "",
          fileName: body.fileName || "",
          addedAt: new Date().toISOString(),
        }
        pushStore(STORE_KEYS.books, book)
        return jsonResponse({ success: true, data: book })
      }
      if (path === "/api/bookshelf" && method === "DELETE") {
        const id = searchParams.get("id") || ""
        removeFromStore<any>(STORE_KEYS.books, id)
        return jsonResponse({ success: true, deleted: id })
      }

      // ─── 书架搜索 ───────────────────────────────────
      if (path === "/api/bookshelf/search" && method === "GET") {
        const q = (searchParams.get("q") || "").toLowerCase().trim()
        const books = mergeBooks().filter((b) =>
          [b.title, b.author, b.notes, b.tag].filter(Boolean).join(" ").toLowerCase().includes(q)
        )
        return jsonResponse({ success: true, data: books })
      }

      // ─── 书架上传（demo 模式下返回虚拟路径） ─────────
      if (path === "/api/bookshelf/upload" && method === "POST") {
        return jsonResponse({
          success: true,
          data: { filePath: `demo-${Date.now()}.pdf`, fileName: "demo-upload.pdf" },
        })
      }

      // ─── PDF 文本提取 ───────────────────────────────
      if (path === "/api/bookshelf/extract-text" && method === "GET") {
        const bookId = searchParams.get("bookId") || undefined
        return jsonResponse({ success: true, data: demoPdfText, bookId })
      }

      // ─── 书籍文件下载（重定向到示例 PDF） ───────────
      if (path === "/api/bookshelf/file" && method === "GET") {
        return new Response(null, {
          status: 302,
          headers: { Location: "/demo/sample.pdf" },
        })
      }

      // ─── 主题分类（AI 分类，demo 返回固定建议） ─────
      if (path === "/api/theme-classify" && method === "POST") {
        return jsonResponse({
          success: true,
          data: { themeId: "theme-1", themeName: "生命的重量", confidence: 0.82 },
        })
      }

      // ─── 写作辅助 ───────────────────────────────────
      if (path === "/api/writing" && method === "POST") {
        const body = await parseBody(init)
        const action = body.action || "continue"
        const writing = demoAiResponses.writing as Record<string, string>
        const data = writing[action] || writing.continue
        return jsonResponse({ success: true, data, action })
      }

      // ─── 情绪分析 + 书籍推荐 ────────────────────────
      if (path === "/api/emotion-analyze" && method === "POST") {
        return jsonResponse({ success: true, data: demoAiResponses.emotion })
      }

      // ─── 思考记录 ───────────────────────────────────
      if (path === "/api/reflections-save" && method === "GET") {
        return jsonResponse({ success: true, data: mergeReflections() })
      }
      if (path === "/api/reflections-save" && method === "POST") {
        const body = await parseBody(init)
        const reflection = {
          id: `ref-${Date.now()}`,
          content: body.content || "",
          reviewType: body.reviewType || "personal",
          linkedNoteId: body.linkedNoteId || null,
          linkedTitle: body.linkedTitle || null,
          linkedAuthor: body.linkedAuthor || null,
          linkedQuote: body.linkedQuote || null,
          createdAt: new Date().toISOString(),
        }
        pushStore(STORE_KEYS.reflections, reflection)
        return jsonResponse({ success: true, data: reflection })
      }

      // ─── 思考深度分析（AI coaching） ────────────────
      if (path === "/api/reflection" && method === "POST") {
        return jsonResponse({
          success: true,
          data:
            "这段思考很珍贵。你提到的「焦虑有用」其实是一种被内化的效率叙事——它让我们误以为只有可衡量的产出才值得被认真对待。\n\n试着问自己：如果这件事确实「没用」，但让你更靠近自己，它算不算一种价值？也许真正的成长，不是消灭焦虑，而是学会在焦虑中仍能选择对自己温柔一些。",
        })
      }

      // ─── 情绪快速记录 ───────────────────────────────
      if (path === "/api/emotion-quick" && method === "GET") {
        return jsonResponse({ success: true, data: mergeEmotions() })
      }
      if (path === "/api/emotion-quick" && method === "POST") {
        const body = await parseBody(init)
        const record = {
          id: `em-${Date.now()}`,
          emotion: body.emotion || "未识别",
          emoji: body.emoji || "💖",
          intensity: body.intensity || 3,
          content: body.content || body.note || "",
          note: body.note || body.content || "",
          createdAt: new Date().toISOString(),
        }
        pushStore(STORE_KEYS.emotions, record)
        return jsonResponse({ success: true, data: record })
      }

      // ─── 情绪聊天（小暖） ───────────────────────────
      if (path === "/api/emotion-chat" && method === "POST") {
        return jsonResponse({ success: true, data: demoAiResponses.emotionChat })
      }

      // ─── 主题 ───────────────────────────────────────
      if (path === "/api/themes" && method === "GET") {
        return jsonResponse({ success: true, data: mergeThemes() })
      }
      if (path === "/api/themes" && method === "POST") {
        const body = await parseBody(init)
        const theme = {
          id: `theme-${Date.now()}`,
          name: body.name || "未命名主题",
          description: body.description || "",
          coverUrl: body.coverUrl || "",
          color: body.color || "var(--sage)",
          itemCount: 0,
          createdAt: new Date().toISOString(),
        }
        pushStore(STORE_KEYS.themes, theme)
        return jsonResponse({ success: true, data: theme })
      }
      if (path === "/api/themes" && method === "PUT") {
        const body = await parseBody(init)
        const items = readStore<any>(STORE_KEYS.themeItems)
        // 更新本地新增主题的 itemCount；示例主题的 itemCount 不变
        if (body.id) {
          const themes = readStore<any>(STORE_KEYS.themes)
          const idx = themes.findIndex((t) => t.id === body.id)
          if (idx >= 0) {
            if (body.itemCount !== undefined) themes[idx].itemCount = body.itemCount
            writeStore(STORE_KEYS.themes, themes)
            return jsonResponse({ success: true, data: themes[idx] })
          }
        }
        return jsonResponse({ success: true, data: { id: body.id, itemCount: items.length } })
      }

      // ─── 主题条目 ───────────────────────────────────
      if (path === "/api/themes-items" && method === "GET") {
        return jsonResponse({ success: true, data: mergeThemeItems() })
      }
      if (path === "/api/themes-items" && method === "POST") {
        const body = await parseBody(init)
        const item = {
          id: `ti-${Date.now()}`,
          themeId: body.themeId,
          type: body.type || "note",
          title: body.title || "",
          content: body.content || "",
          sourceUrl: body.sourceUrl || "",
          createdAt: new Date().toISOString(),
        }
        pushStore(STORE_KEYS.themeItems, item)
        return jsonResponse({ success: true, data: item })
      }

      // ─── 全局搜索 ───────────────────────────────────
      if (path === "/api/search" && method === "GET") {
        const q = searchParams.get("q") || ""
        const results = searchDemoData(q)
        return jsonResponse({ success: true, results, total: results.length })
      }

      // ─── 健康检查 ───────────────────────────────────
      if (path === "/api/health" && method === "GET") {
        return jsonResponse({ ...demoHealth, timestamp: Date.now() })
      }

      // ─── 随机一条阅读笔记 ───────────────────────────
      if (path === "/api/random" && method === "GET") {
        const notes = mergeReadingNotes()
        if (notes.length === 0) return jsonResponse({ success: true, data: null, note: "暂无记录" })
        const n = notes[Math.floor(Math.random() * notes.length)]
        return jsonResponse({
          success: true,
          data: {
            summary: n.content_summary || "",
            topics: n.core_topics || [],
            author_viewpoint: n.author_viewpoint?.slice(0, 200) || "",
            deep_questions: n.deep_questions || [],
            date: n._meta?.created_at || "",
            content_type: n.content_type || "",
          },
        })
      }

      // ─── 树洞 ───────────────────────────────────────
      if (path === "/api/treehole" && method === "GET") {
        return jsonResponse({ success: true, data: mergeTreehole() })
      }
      if (path === "/api/treehole" && method === "POST") {
        const body = await parseBody(init)
        const anonymous = body.anonymous !== false
        const post = {
          id: `post-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          content: (body.content || "").trim(),
          emotion: body.emotion || "💭",
          emotionLabel: body.emotionLabel || "想说点什么",
          anonymous,
          userId: "current-user",
          userName: anonymous ? "匿名树洞" : body.userName || "我",
          userAvatar: anonymous ? "🌫️" : body.userAvatar || "🙂",
          likes: 0,
          commentCount: 0,
          comments: [],
          createdAt: new Date().toISOString(),
        }
        pushStore(STORE_KEYS.treehole, post)
        return jsonResponse({ success: true, data: post })
      }

      // ─── 树洞点赞 ───────────────────────────────────
      if (path === "/api/treehole-like" && method === "POST") {
        const body = await parseBody(init)
        const postId = body.postId
        const posts = mergeTreehole()
        const post = posts.find((p) => p.id === postId)
        if (post) {
          post.likes = (post.likes || 0) + 1
          // 若是本地新增的帖子，写回 localStorage
          const localPosts = readStore<any>(STORE_KEYS.treehole)
          const idx = localPosts.findIndex((p) => p.id === postId)
          if (idx >= 0) {
            localPosts[idx] = post
            writeStore(STORE_KEYS.treehole, localPosts)
          }
        }
        return jsonResponse({ success: true, data: { likes: post?.likes || 0 } })
      }

      // ─── 树洞评论 ───────────────────────────────────
      if (path === "/api/treehole-comments" && method === "GET") {
        const postId = searchParams.get("postId")
        const posts = mergeTreehole()
        const post = posts.find((p) => p.id === postId)
        return jsonResponse({ success: true, data: post?.comments || [] })
      }
      if (path === "/api/treehole-comments" && method === "POST") {
        const body = await parseBody(init)
        const { postId, content, userName, userAvatar, anonymous } = body
        const isAnon = anonymous !== false
        const comment = {
          id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          postId,
          userId: isAnon ? "anonymous" : "current-user",
          userName: isAnon ? "匿名树洞" : userName || "我",
          userAvatar: isAnon ? "🌫️" : userAvatar || "🙂",
          content: (content || "").trim(),
          likes: 0,
          createdAt: new Date().toISOString(),
        }
        // 写回本地帖子（仅本地新增的帖子可写回；示例帖子的评论不持久化，仅返回成功）
        const localPosts = readStore<any>(STORE_KEYS.treehole)
        const idx = localPosts.findIndex((p) => p.id === postId)
        if (idx >= 0) {
          localPosts[idx].comments = localPosts[idx].comments || []
          localPosts[idx].comments.push(comment)
          localPosts[idx].commentCount = localPosts[idx].comments.length
          writeStore(STORE_KEYS.treehole, localPosts)
        }
        return jsonResponse({ success: true, data: comment })
      }

      // ─── 聊天 ───────────────────────────────────────
      if (path === "/api/chat" && method === "POST") {
        return jsonResponse({ success: true, data: demoAiResponses.chat })
      }

      // ─── 快速捕获（quick-capture） ──────────────────
      if (path === "/api/quick-capture" && method === "POST") {
        const body = await parseBody(init)
        const content = (body.content || "").toString()
        const { type, title } = classifyContent(content)

        let data: any
        if (type === "reading" || type === "video") {
          data = {
            ...demoAiResponses.reading,
            _meta: {
              id: `rn-${Date.now()}`,
              created_at: new Date().toISOString(),
              source_text: content.slice(0, 500),
            },
          }
          pushStore(STORE_KEYS.readingNotes, data)
        } else if (type === "reflection") {
          data = {
            id: `ref-${Date.now()}`,
            content,
            reviewType: "personal",
            createdAt: new Date().toISOString(),
          }
          pushStore(STORE_KEYS.reflections, data)
        } else if (type === "emotion") {
          data = {
            id: `em-${Date.now()}`,
            content,
            emotion: "未识别",
            intensity: 3,
            createdAt: new Date().toISOString(),
          }
          pushStore(STORE_KEYS.emotions, data)
        } else {
          data = { id: `idea-${Date.now()}`, content, status: "draft", createdAt: new Date().toISOString() }
        }
        return jsonResponse({ success: true, type, title, data })
      }
      if (path === "/api/quick-capture" && method === "GET") {
        const limit = parseInt(searchParams.get("limit") || "30")
        const items: any[] = []
        for (const n of mergeReadingNotes()) {
          items.push({
            id: n._meta?.id || "",
            category: "reading",
            type: n.content_type || "reading",
            content: (n._meta?.source_text || "").slice(0, 120),
            title: (n._meta?.source_text || "").slice(0, 30) || "阅读笔记",
            createdAt: n._meta?.created_at || "",
          })
        }
        for (const r of mergeReflections()) {
          items.push({
            id: r.id,
            category: "reflection",
            type: "reflection",
            content: (r.content || "").slice(0, 120),
            title: (r.content || "").slice(0, 30) || "思考记录",
            createdAt: r.createdAt || "",
          })
        }
        for (const e of mergeEmotions()) {
          items.push({
            id: e.id,
            category: "emotion",
            type: e.emotion || "emotion",
            content: (e.content || "").slice(0, 120),
            title: `${e.emoji || ""} ${e.emotion || ""}`.trim() || "情绪记录",
            createdAt: e.createdAt || "",
          })
        }
        items.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""))
        return jsonResponse({ success: true, items: items.slice(0, limit), total: items.length })
      }
      if (path === "/api/quick-capture" && method === "DELETE") {
        const id = searchParams.get("id") || ""
        const category = searchParams.get("category") || ""
        const keyMap: Record<string, string> = {
          reading: STORE_KEYS.readingNotes,
          reflection: STORE_KEYS.reflections,
          emotion: STORE_KEYS.emotions,
          video: STORE_KEYS.readingNotes,
          idea: STORE_KEYS.reflections,
        }
        const key = keyMap[category]
        if (key) removeFromStore<any>(key, id)
        return jsonResponse({ success: true, deleted: id })
      }

      // ─── 博客 / 视频（demo 模式下返回空列表） ───────
      if (path === "/api/blogs" && method === "GET") {
        return jsonResponse({ success: true, data: [] })
      }
      if (path === "/api/blogs" && method === "POST") {
        return jsonResponse({ success: true, data: { id: `blog-${Date.now()}`, createdAt: new Date().toISOString() } })
      }
      if (path === "/api/blogs" && method === "DELETE") {
        return jsonResponse({ success: true, deleted: searchParams.get("id") || "" })
      }
      if (path === "/api/video" && method === "GET") {
        return jsonResponse({ success: true, data: [] })
      }
      if (path === "/api/video" && method === "POST") {
        return jsonResponse({ success: true, data: { id: `video-${Date.now()}`, createdAt: new Date().toISOString() } })
      }

      // ─── 其它未匹配的 /api/ 请求：返回通用成功 ──────
      return jsonResponse({ success: true, data: [] })
    } catch (err) {
      // 拦截器内部异常时回退到原始 fetch，避免阻断应用
      console.warn("[demo-fetch] 拦截失败，回退到原始请求:", err)
      return originalFetch(input as any, init)
    }
  }

  ;(window as any).__demoFetchInstalled = true
}
