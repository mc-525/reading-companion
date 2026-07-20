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

      // ─── 聊天历史（视频/博客） ──────────────────────
      if (path === "/api/chat-history" && method === "GET") {
        return jsonResponse({ success: true, data: [] })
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

      // ─── 视频分析（POST） ───────────────────────────
      if (path === "/api/video" && method === "POST") {
        const body = await parseBody(init)
        const videoUrl = (body.url || "").toString()
        const note = (body.note || "").toString()

        let platform = "其他"
        let title = "视频分析结果"
        if (videoUrl.includes("bilibili") || videoUrl.includes("b23.tv")) {
          platform = "B站"
          title = "B站视频分析"
        } else if (videoUrl.includes("youtube") || videoUrl.includes("youtu.be")) {
          platform = "YouTube"
          title = "YouTube视频分析"
        } else if (videoUrl.includes("douyin") || videoUrl.includes("tiktok")) {
          platform = "抖音"
          title = "抖音视频分析"
        } else if (videoUrl.includes("xiaohongshu")) {
          platform = "小红书"
          title = "小红书视频分析"
        }

        const data = {
          platform,
          content_summary: "这段视频围绕「阅读与成长」展开，主讲人分享了如何通过深度阅读构建个人知识体系。核心观点包括：碎片化阅读无法替代深度阅读，知识体系需要刻意构建，以及如何将阅读中的思考转化为行动。视频通过多个真实案例展示了阅读带来的改变，并提供了实用的阅读方法和工具推荐。",
          core_topics: ["深度阅读", "知识体系", "阅读方法", "个人成长"],
          key_viewpoints: [
            "碎片化阅读无法替代深度阅读，后者才能带来真正的认知改变",
            "知识体系不是被动积累，而是主动构建的结果",
            "阅读的价值在于思考和实践，而不是数量的积累",
            "好的阅读方法能大幅提升学习效率",
          ],
          key_quotes: [
            "深度阅读是构建知识体系的基石",
            "阅读的目的不是获取信息，而是改变自己",
          ],
          mind_map:
            "# 思维导图\n## 核心主题\n- 深度阅读的价值\n## 关键论点\n- 碎片化阅读的局限\n- 知识体系的构建方法\n- 阅读到行动的转化\n## 实用工具\n- 笔记工具\n- 思维导图\n- 阅读计划",
          deep_questions: ["如何在碎片化时代保持深度阅读？", "知识体系构建需要多长时间？"],
          further_reading: ["《如何阅读一本书》", "《认知觉醒》", "《卡片笔记写作法》"],
          emotions_evoked: ["启发", "平静"],
          timeline: [
            { time: "00:00", section: "开场", summary: "介绍深度阅读的重要性" },
            { time: "05:30", section: "核心观点", summary: "碎片化阅读的局限性分析" },
            { time: "12:00", section: "实践方法", summary: "如何构建知识体系" },
            { time: "20:00", section: "工具推荐", summary: "实用阅读工具介绍" },
          ],
          _meta: {
            id: `video-${Date.now()}`,
            url: videoUrl,
            platform,
            title,
            has_transcript: true,
            created_at: new Date().toISOString(),
            user_note: note,
          },
        }
        return jsonResponse({
          success: true,
          data,
          emotionAnalysis: {
            emotion: "启发",
            emotionDetail: "视频内容引发了对阅读方式的深度思考",
            response: "这段视频很有价值！深度阅读确实是构建知识体系的基石。建议你可以从今天开始，每天留出30分钟进行深度阅读，慢慢积累。",
            bookTitle: "如何阅读一本书",
            bookAuthor: "莫提默·J·艾德勒",
            bookReason: "这本书系统地介绍了不同层次的阅读方法，非常适合想要提升阅读效率的人。",
          },
        })
      }

      // ─── 视频列表（GET） ──────────────────────────────
      if (path === "/api/video" && method === "GET") {
        const demoVideos = [
          {
            platform: "B站",
            content_summary: "深度阅读方法分享，如何构建个人知识体系",
            core_topics: ["深度阅读", "知识体系"],
            _meta: {
              id: "video-demo-1",
              url: "https://www.bilibili.com/video/BV1xx411c7mZ",
              platform: "B站",
              title: "深度阅读入门指南",
              created_at: "2026-07-08T10:00:00.000Z",
            },
          },
          {
            platform: "YouTube",
            content_summary: "AI时代的学习方法，如何有效学习",
            core_topics: ["学习方法", "AI"],
            _meta: {
              id: "video-demo-2",
              url: "https://www.youtube.com/watch?v=abc123",
              platform: "YouTube",
              title: "AI时代的高效学习",
              created_at: "2026-07-05T15:00:00.000Z",
            },
          },
        ]
        return jsonResponse({ success: true, data: demoVideos })
      }

      // ─── 博客抓取分析（POST） ─────────────────────────
      if (path === "/api/blogs" && method === "POST") {
        const body = await parseBody(init)
        const blogUrl = (body.url || "").toString()
        const note = (body.note || "").toString()

        let platform = "博客"
        let title = "文章分析结果"
        if (blogUrl.includes("zhihu")) {
          platform = "知乎"
          title = "知乎文章分析"
        } else if (blogUrl.includes("weibo")) {
          platform = "微博"
          title = "微博文章分析"
        } else if (blogUrl.includes("xiaohongshu")) {
          platform = "小红书"
          title = "小红书文章分析"
        } else if (blogUrl.includes("mp.weixin")) {
          platform = "微信公众号"
          title = "微信公众号文章分析"
        }

        const data = {
          id: `blog-${Date.now()}`,
          url: blogUrl,
          title,
          platform,
          content_summary: "这篇文章探讨了「慢生活」在快节奏时代的价值。作者认为，在追求效率的同时，我们需要给自己留出「无用」的时间，让心灵得到休息和滋养。文章通过多个生活实例，展示了慢生活如何帮助人们重新发现生活的美好，提升幸福感。",
          summary: "文章探讨了慢生活的价值，主张在快节奏时代给自己留出「无用」的时间。",
          core_topics: ["慢生活", "生活哲学", "幸福感", "自我关怀"],
          key_viewpoints: [
            "快节奏不等于高效率，适当的慢才能带来真正的质量",
            "「无用」的时间不是浪费，而是心灵的滋养",
            "幸福感来源于对生活的深度体验，而非忙碌",
            "学会休息是一种重要的能力",
          ],
          key_quotes: [
            "慢下来，是为了更好地出发",
            "真正的富足，是拥有可以虚度的时间",
          ],
          deep_questions: ["如何在忙碌中保持内心的宁静？", "「无用」的时间有哪些价值？"],
          further_reading: ["《瓦尔登湖》", "《慢慢来，比较快》", "《当下的力量》"],
          emotions_evoked: ["平静", "反思"],
          createdAt: new Date().toISOString(),
        }
        return jsonResponse({ success: true, data })
      }

      // ─── 博客列表（GET） ──────────────────────────────
      if (path === "/api/blogs" && method === "GET") {
        const demoBlogs = [
          {
            id: "blog-demo-1",
            url: "https://zhihu.com/example",
            title: "慢生活的艺术",
            platform: "知乎",
            content_summary: "探讨慢生活在快节奏时代的价值",
            summary: "慢生活不是懒惰，而是一种智慧",
            core_topics: ["慢生活", "生活哲学"],
            createdAt: "2026-07-10T08:00:00.000Z",
          },
          {
            id: "blog-demo-2",
            url: "https://mp.weixin.qq.com/example",
            title: "阅读改变人生",
            platform: "微信公众号",
            content_summary: "分享阅读带来的认知改变",
            summary: "阅读是最低成本的自我提升",
            core_topics: ["阅读", "自我成长"],
            createdAt: "2026-07-07T12:00:00.000Z",
          },
        ]
        return jsonResponse({ success: true, data: demoBlogs })
      }

      // ─── 博客删除（DELETE） ───────────────────────────
      if (path === "/api/blogs" && method === "DELETE") {
        return jsonResponse({ success: true, deleted: searchParams.get("id") || "" })
      }

      // ─── 考试中心 AI（POST） ──────────────────────────
      if (path === "/api/exam" && method === "POST") {
        const body = await parseBody(init)
        const action = body.action || ""

        if (action === "generate_points") {
          const { examType, subjectName } = body.data || {}
          let mockChapters: any[] = []

          if (examType === "法考" && subjectName === "民法") {
            mockChapters = [
              {
                name: "民法总则",
                points: [
                  { title: "民事法律行为的效力", content: "民事法律行为是民事主体通过意思表示设立、变更、终止民事法律关系的行为。其效力分为有效、无效、可撤销、效力待定四种情形。" },
                  { title: "物权的基本原则", content: "物权法定原则：物权的种类和内容由法律规定。一物一权原则：一个物上只能设立一个所有权。公示原则：物权变动需要通过一定方式向外界表示。" },
                  { title: "债权与债务", content: "债权是请求特定人为特定行为的权利，债务是债务人应当履行的义务。债权具有相对性，仅对特定债务人有效。" },
                ],
              },
              {
                name: "物权法",
                points: [
                  { title: "所有权的取得", content: "所有权取得分为原始取得和继受取得。原始取得包括生产、先占、添附等；继受取得包括买卖、赠与、继承等。" },
                  { title: "抵押权", content: "抵押权是债权人对债务人或第三人提供的财产享有的优先受偿权。抵押财产不转移占有，抵押权人在债务人不履行债务时可依法处分抵押物。" },
                ],
              },
            ]
          } else {
            mockChapters = [
              {
                name: `${subjectName}基础`,
                points: [
                  { title: `${subjectName}概述`, content: `${subjectName}是${examType}的重要科目，涉及基础理论和实践应用。学习${subjectName}需要理解核心概念，掌握基本原理。` },
                  { title: `核心概念`, content: `${subjectName}的核心概念包括：定义、分类、基本原则等。这些概念是理解后续内容的基础。` },
                ],
              },
              {
                name: `${subjectName}实务`,
                points: [
                  { title: `应用技巧`, content: `在实际应用中，${subjectName}需要结合具体案例分析。掌握分析方法和解题思路是关键。` },
                  { title: `常见问题`, content: `${subjectName}常见问题包括概念混淆、应用错误等。需要通过大量练习来避免这些问题。` },
                ],
              },
            ]
          }

          return jsonResponse({ success: true, data: { chapters: mockChapters } })
        }

        if (action === "generate_plan") {
          const { examType, examDate, dailyGoal, subjects } = body.data || {}
          const daysLeft = Math.max(1, Math.ceil((new Date(examDate).getTime() - Date.now()) / 86400000))
          const subjectNames = subjects?.map((s: any) => s.name).join("、") || "各科目"

          return jsonResponse({
            success: true,
            data: {
              plan_summary: `根据你的${examType}备考目标，距离考试还有${daysLeft}天。建议采用「基础巩固→专题突破→模拟冲刺」的三阶段策略，每天保持${dailyGoal}分钟学习时间。`,
              phases: [
                {
                  name: "基础巩固阶段",
                  duration: `${Math.floor(daysLeft * 0.4)}天`,
                  goal: `系统梳理${subjectNames}的核心知识点，建立知识框架`,
                  tasks: ["精读教材和笔记", "完成基础章节练习", "制作思维导图", "定期复习已学内容"],
                  daily_focus: `${dailyGoal}分钟：40%精读 + 30%练习 + 30%复习`,
                },
                {
                  name: "专题突破阶段",
                  duration: `${Math.floor(daysLeft * 0.4)}天`,
                  goal: "针对薄弱环节进行专项训练，提升解题能力",
                  tasks: ["错题复盘与整理", "专项练习题训练", "真题分类练习", "模拟小测"],
                  daily_focus: `${dailyGoal}分钟：30%复习 + 50%专项训练 + 20%总结`,
                },
                {
                  name: "模拟冲刺阶段",
                  duration: `${Math.floor(daysLeft * 0.2)}天`,
                  goal: "全真模拟考试，调整答题节奏",
                  tasks: ["完整真题模拟", "错题查漏补缺", "调整作息和心态", "回顾高频考点"],
                  daily_focus: `${dailyGoal}分钟：60%模拟 + 30%分析 + 10%调整`,
                },
              ],
              daily_schedule: {
                morning: "上午适合进行需要高度专注的学习，建议安排精读教材、攻克难点知识点。",
                afternoon: "下午适合进行练习和巩固，建议安排刷题、整理笔记、制作思维导图。",
                evening: "晚上适合复习和总结，建议回顾当天所学、整理错题、制定次日计划。",
              },
              tips: [
                "每天保持固定的学习时间，建立学习节奏",
                "定期进行自测，及时发现知识漏洞",
                "保持充足睡眠，保证学习效率",
                "遇到困难不要死磕，适当休息后再尝试",
                "保持积极心态，相信自己的努力",
              ],
            },
          })
        }

        if (action === "quiz") {
          const { questionCount, knowledgePoints, uploadedText } = body.data || {}
          const count = Math.min(questionCount || 5, 10)
          const questions: any[] = []

          for (let i = 0; i < count; i++) {
            const types: ("choice" | "fill_blank" | "short_answer")[] = ["choice", "fill_blank", "short_answer"]
            const type = types[i % types.length]

            if (type === "choice") {
              questions.push({
                type: "choice",
                question: `这是第${i + 1}道选择题：关于学习方法，以下哪项是正确的？`,
                options: ["A. 只要努力就一定能成功", "B. 掌握正确方法比单纯努力更重要", "C. 学习不需要制定计划", "D. 熬夜学习效率最高"],
                answer: "B",
                explanation: "掌握正确的学习方法可以事半功倍，提高学习效率比盲目努力更重要。",
                knowledge_point: "学习方法",
              })
            } else if (type === "fill_blank") {
              questions.push({
                type: "fill_blank",
                question: `这是第${i + 1}道填空题：______是学习的关键，它能帮助我们更好地理解和记忆知识。`,
                answer: "理解",
                explanation: "理解是学习的核心，只有真正理解了知识才能灵活运用。",
                knowledge_point: "学习原理",
              })
            } else {
              questions.push({
                type: "short_answer",
                question: `这是第${i + 1}道简答题：简述如何有效复习所学知识。`,
                answer: "有效复习的方法包括：及时复习、间隔复习、主动回忆、制作思维导图、错题整理等。",
                explanation: "科学的复习方法能帮助巩固记忆，提高学习效果。",
                knowledge_point: "复习技巧",
              })
            }
          }

          return jsonResponse({ success: true, data: { questions } })
        }

        if (action === "extract_from_text") {
          const { text, extractType } = body.data || {}
          const questions: any[] = [
            {
              question: "从文本中提取的第1道题目内容是什么？",
              answer: "根据文本内容分析得出",
              analysis: "这是一道基于文本内容的分析题，需要仔细阅读原文。",
            },
            {
              question: "文本中提到的核心观点是什么？",
              answer: "核心观点需要从文本中提炼",
              analysis: "阅读文本时要注意把握主旨和中心思想。",
            },
          ]
          return jsonResponse({ success: true, data: { questions } })
        }

        if (action === "analyze_weakness") {
          const { subjects } = body.data || {}
          const subjectNames = subjects?.map((s: any) => s.name) || ["科目一", "科目二"]

          return jsonResponse({
            success: true,
            data: {
              weakness_summary: "根据你的学习数据和错题记录分析，目前存在以下薄弱环节需要重点关注。",
              priority_subjects: subjectNames.slice(0, 2),
              suggestions: [
                {
                  area: subjectNames[0] || "科目一",
                  problem: "基础知识掌握不够牢固，概念理解存在偏差",
                  action: "建议重新梳理基础知识点，制作概念清单，加强基础题练习",
                },
                {
                  area: subjectNames[1] || "科目二",
                  problem: "综合应用能力不足，解题思路不够清晰",
                  action: "建议多做综合练习题，总结解题方法，建立错题本",
                },
              ],
              review_plan: "建议每天安排30分钟复习薄弱科目，优先攻克错题集中的知识点，每周进行一次小测检验效果。",
            },
          })
        }

        if (action === "classify_material") {
          const { fileName, text, subjects } = body.data || {}
          const subjectList = subjects || []

          let subjectId: string | undefined
          let chapterId: string | undefined
          let confidence = 0.7

          if (subjectList.length > 0) {
            const lowerName = fileName?.toLowerCase() || ""
            const lowerText = (text || "").toLowerCase()

            for (let i = 0; i < subjectList.length; i++) {
              const s = subjectList[i]
              if (lowerName.includes(s.name.toLowerCase()) || lowerText.includes(s.name.toLowerCase())) {
                subjectId = s.id || `subj_${i}`
                if (s.chapters && s.chapters.length > 0) {
                  const firstChapter = s.chapters[0]
                  chapterId = firstChapter.id || `chap_${i}_0`
                }
                confidence = 0.85
                break
              }
            }

            if (!subjectId) {
              const first = subjectList[0]
              subjectId = first.id || "subj_0"
              if (first.chapters && first.chapters.length > 0) {
                chapterId = first.chapters[0].id || "chap_0_0"
              }
              confidence = 0.6
            }
          }

          return jsonResponse({
            success: true,
            data: {
              subjectId,
              chapterId,
              confidence,
              reason: subjectList.length > 0
                ? "根据文件名和内容特征，AI 自动匹配到最相关的知识分类"
                : "当前知识树为空，请先创建科目和章节",
            },
          })
        }

        if (action === "generate_knowledge_tree") {
          const { fileName, text } = body.data || {}
          const lowerName = (fileName || "").toLowerCase()
          const lowerText = (text || "").toLowerCase()

          // 根据内容特征生成不同的知识树
          let subjects: any[] = []

          if (lowerName.includes("学习") || lowerName.includes("method") || lowerText.includes("学习方法") || lowerText.includes("艾宾浩斯")) {
            subjects = [
              {
                name: "学习方法论",
                chapters: [
                  {
                    name: "第一章 主动学习",
                    points: [
                      { title: "主动学习 vs 被动学习", content: "主动学习是指学习者主动参与学习过程，包括提问、做笔记、讨论和实践，记忆留存率远高于被动听讲。" },
                      { title: "费曼学习法", content: "通过用简单的语言向他人解释概念来检验自己的理解，发现知识漏洞并巩固学习。" },
                      { title: "提问式学习", content: "在学习前先提出自己想知道的问题，带着问题去阅读，提高注意力和理解深度。" },
                    ],
                  },
                  {
                    name: "第二章 记忆规律",
                    points: [
                      { title: "艾宾浩斯遗忘曲线", content: "人类记忆随时间衰减的规律，学习后遗忘先快后慢，需在关键节点复习。" },
                      { title: "间隔重复法", content: "在即将遗忘时进行复习，逐步延长复习间隔（1天→3天→7天→15天→30天），将短期记忆转化为长期记忆。" },
                      { title: "记忆宫殿法", content: "利用空间记忆能力，将需要记忆的内容与熟悉的场景位置关联，大幅提升记忆容量和速度。" },
                    ],
                  },
                  {
                    name: "第三章 时间管理",
                    points: [
                      { title: "番茄工作法", content: "25分钟专注工作+5分钟休息，每4个周期休息15-30分钟，维持高效学习状态。" },
                      { title: "帕金森定律", content: "工作会自动膨胀到占满所有可用时间，设定更短的截止日期能提高效率。" },
                      { title: "四象限法则", content: "按重要和紧急程度划分任务，优先处理重要但不紧急的事，避免总是忙于救火。" },
                    ],
                  },
                  {
                    name: "第四章 知识体系",
                    points: [
                      { title: "思维导图", content: "以中心主题向外发散分支的可视化工具，帮助梳理知识框架和概念关系。" },
                      { title: "归纳总结法", content: "定期对所学知识进行整理归类，找出规律和联系，形成系统的知识结构。" },
                      { title: "知识迁移", content: "将一个领域学到的方法和原理应用到其他领域，加深理解并拓展应用范围。" },
                    ],
                  },
                ],
              },
            ]
          } else if (lowerName.includes("心理") || lowerText.includes("心理") || lowerText.includes("情绪")) {
            subjects = [
              {
                name: "心理学基础",
                chapters: [
                  {
                    name: "第一章 认知心理学",
                    points: [
                      { title: "认知偏差", content: "人们在思考和决策时系统性偏离理性的倾向，包括确认偏误、锚定效应等。" },
                      { title: "记忆机制", content: "感觉记忆、短时记忆和长时记忆的三级加工模型，以及影响记忆的各种因素。" },
                      { title: "问题解决", content: "从问题表征到策略选择的思维过程，算法式和启发式两种主要策略。" },
                    ],
                  },
                  {
                    name: "第二章 情绪调节",
                    points: [
                      { title: "情绪ABC理论", content: "激发事件A只是引发情绪和行为后果C的间接原因，直接原因是个体对A的认知和评价B。" },
                      { title: "正念冥想", content: "通过有目的地将注意力集中于当下，不加评判地观察，达到情绪调节和内心平静。" },
                      { title: "情绪重评", content: "改变对情绪事件的认知解释，从而改变情绪体验，是有效的情绪调节策略。" },
                    ],
                  },
                ],
              },
            ]
          } else {
            // 通用知识树模板
            subjects = [
              {
                name: "资料内容学习",
                chapters: [
                  {
                    name: "第一章 基础概念",
                    points: [
                      { title: "核心概念定义", content: "资料中涉及的主要概念和术语的定义，是理解后续内容的基础。" },
                      { title: "基本原理", content: "支撑整个知识体系的基本原理和理论框架。" },
                      { title: "发展历史", content: "该领域的发展历程和重要里程碑事件。" },
                    ],
                  },
                  {
                    name: "第二章 核心内容",
                    points: [
                      { title: "主要理论", content: "资料中详细阐述的主要理论和观点。" },
                      { title: "关键方法", content: "解决问题和进行分析的主要方法和步骤。" },
                      { title: "典型案例", content: "帮助理解理论的实际应用案例和分析。" },
                    ],
                  },
                  {
                    name: "第三章 实践应用",
                    points: [
                      { title: "应用场景", content: "理论和方法适用的具体场景和条件。" },
                      { title: "注意事项", content: "实践中需要注意的问题和常见误区。" },
                      { title: "效果评估", content: "如何衡量应用效果和进行持续改进。" },
                    ],
                  },
                ],
              },
            ]
          }

          return jsonResponse({
            success: true,
            data: { subjects },
          })
        }

        if (action === "ask") {
          const { question, materialName, materialText } = body.data || {}
          const q = (question || "").toLowerCase()
          const text = materialText || ""

          let reply = ""

          if (q.includes("核心观点") || q.includes("主要内容") || q.includes("讲什么")) {
            reply = text.length > 0
              ? `这份资料主要讲解了学习方法的核心原则。从资料内容来看，它强调了几个关键点：主动学习的重要性、记忆规律的科学运用（特别是艾宾浩斯遗忘曲线的复习策略）、时间管理技巧（如番茄工作法），以及如何构建完整的知识体系。资料认为，掌握科学的学习方法比单纯增加学习时间更重要，合理规划复习间隔能显著提升记忆效率。`
              : `这份资料主要讨论了学习方法的核心原则，包括主动学习、记忆规律、时间管理和知识体系构建等方面的内容。建议你仔细阅读资料，结合自己的学习情况来实践这些方法。`
          } else if (q.includes("艾宾浩斯") || q.includes("复习") || q.includes("记忆")) {
            reply = `艾宾浩斯遗忘曲线描述了人类记忆随时间衰减的规律。根据资料内容，建议的复习间隔是：学习后24小时内第一次复习，第3天、第7天、第15天、第30天分别进行后续复习。这种间隔重复的方法能有效对抗遗忘，将短期记忆转化为长期记忆。核心原理是在即将遗忘时进行复习，强化记忆痕迹，每次复习后记忆保持的时间会更长。`
          } else if (q.includes("番茄") || q.includes("时间管理") || q.includes("效率")) {
            reply = `番茄工作法是一种时间管理方法，资料中提到：每25分钟为一个专注工作周期，之后休息5分钟。每完成4个周期后，进行15-30分钟的长休息。这个方法的好处是通过固定的工作-休息节奏，帮助维持注意力集中，避免长时间学习导致的疲劳和效率下降。你可以根据自己的情况调整周期长度，比如有些人在45分钟周期下效果更好。`
          } else if (q.includes("思维导图") || q.includes("知识体系") || q.includes("归纳")) {
            reply = `资料中提到了两种构建知识体系的方法。思维导图是一种可视化工具，通过中心主题向外发散分支来展示知识间的关联，适合用来梳理章节框架和概念关系。归纳总结则是定期对所学知识进行整理，找出规律和联系，形成系统结构。两者结合使用效果最好：先用思维导图建立框架，再通过归纳总结填充细节和发现深层联系。`
          } else if (q.includes("主动学习") || q.includes("方法")) {
            reply = `主动学习是指学习者主动参与学习过程，而非被动接受知识。资料中列出了四种主动学习方法：一是提出问题，在学习前先思考自己想知道什么；二是做笔记，用自己的话记录重点；三是讨论交流，与他人分享学习心得；四是实践应用，将知识运用到实际中。研究表明，主动学习的记忆留存率远高于被动学习，因为主动参与能加深大脑对信息的处理深度。`
          } else if (q.includes("重点") || q.includes("记忆") || q.includes("考试")) {
            reply = `根据资料内容，以下是需要重点掌握的内容：主动学习的四种方法（提问、笔记、讨论、实践）、艾宾浩斯遗忘曲线的复习间隔（1天、3天、7天、15天、30天）、番茄工作法的时间分配（25分钟工作+5分钟休息）、思维导图和归纳总结两种知识体系构建方法。建议你把这些概念的定义、原理和应用方法都理解清楚，并尝试运用到实际学习中。`
          } else {
            reply = `这是一个很好的问题。根据你上传的资料内容，我的理解是：学习是一个需要科学方法指导的过程，不能只靠蛮力。资料中强调了主动参与、科学复习、合理规划时间以及构建知识体系的重要性。\n\n如果你能告诉我具体是哪个部分不太理解，我可以更有针对性地为你解释。你可以问我关于资料中提到的任何概念、方法或原理。`
          }

          return jsonResponse({
            success: true,
            data: { reply },
          })
        }

        return jsonResponse({ success: true, data: [] })
      }

      // ─── 考试中心文件上传 ────────────────────────────
      if (path === "/api/exam/upload" && method === "POST") {
        return jsonResponse({
          success: true,
          data: {
            fileName: "demo-study-material.pdf",
            filePath: `demo-${Date.now()}.pdf`,
            fileType: "pdf",
            extractedText: `第一章 学习方法概述

学习是人类获取知识和技能的重要途径。掌握科学的学习方法，可以事半功倍，提高学习效率。

第一节 主动学习
主动学习是指学习者主动参与学习过程，而不是被动接受知识。研究表明，主动学习的记忆留存率远高于被动学习。主动学习的方法包括：
1. 提出问题：在学习前先思考自己想知道什么
2. 做笔记：用自己的话记录重点内容
3. 讨论交流：与他人分享学习心得
4. 实践应用：将知识运用到实际中

第二节 记忆规律
根据艾宾浩斯遗忘曲线，人的记忆会随着时间的推移而逐渐衰退。因此，及时复习非常重要。建议的复习间隔是：
- 学习后24小时内第一次复习
- 第3天第二次复习
- 第7天第三次复习
- 第15天第四次复习
- 第30天第五次复习

第三节 时间管理
合理安排学习时间是提高效率的关键。番茄工作法是一种有效的时间管理方法：每25分钟为一个工作周期，专注学习后休息5分钟。每4个周期后休息15-30分钟。

第二章 知识体系构建
知识不是孤立的，而是相互联系的。构建完整的知识体系可以帮助我们更好地理解和记忆。

第一节 思维导图
思维导图是一种可视化的知识组织工具，通过中心主题向外发散分支，展示知识之间的关联。

第二节 归纳总结
定期对所学知识进行归纳总结，找出其中的规律和联系，有助于形成系统的知识结构。

结语
学习是一个持续的过程，需要耐心和坚持。希望这些方法能帮助你在学习道路上取得更好的成绩。`,
            hasText: true,
          },
        })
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
