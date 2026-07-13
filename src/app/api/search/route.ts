import { NextRequest, NextResponse } from "next/server"
import fs from "fs"
import path from "path"

const PROJECT_ROOT = path.join(process.cwd(), "data")

interface SearchResult {
  id: string
  type: "reading" | "reflection" | "emotion" | "video" | "book" | "theme" | "blog" | "treehole" | "writing"
  title: string
  snippet: string
  date: string
  tags?: string[]
  url: string
}

function safeReadDir(dir: string): string[] {
  try {
    if (!fs.existsSync(dir)) return []
    return fs.readdirSync(dir).filter(f => f.endsWith(".json") && !f.startsWith("."))
  } catch { return [] }
}

function safeReadJson(filePath: string): any {
  try { return JSON.parse(fs.readFileSync(filePath, "utf-8")) } catch { return null }
}

// 记录搜索行为到成长档案
function recordSearchAction(query: string, resultCount: number) {
  try {
    const statsDir = path.join(PROJECT_ROOT, "search_history")
    if (!fs.existsSync(statsDir)) fs.mkdirSync(statsDir, { recursive: true })
    const record = {
      id: `search-${Date.now()}`,
      query,
      resultCount,
      timestamp: new Date().toISOString(),
    }
    fs.writeFileSync(
      path.join(statsDir, `${record.id}.json`),
      JSON.stringify(record, null, 2),
      "utf-8"
    )
  } catch { /* 静默失败，不影响搜索 */ }
}

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")
  if (!q || q.trim().length < 1) {
    return NextResponse.json({ success: true, results: [] })
  }

  const query = q.toLowerCase().trim()
  const results: SearchResult[] = []

  // 1. 阅读笔记
  const readingDir = path.join(PROJECT_ROOT, "reading_notes")
  for (const file of safeReadDir(readingDir)) {
    const data = safeReadJson(path.join(readingDir, file))
    if (!data) continue
    const searchText = [
      data.content_summary, data.author_viewpoint, data.key_logic,
      data.values_analysis, data.reading_observation,
      ...(data.core_topics || []), ...(data.key_quotes || []),
      ...(data.deep_questions || []), ...(data.emotions_evoked || []),
      data._meta?.source_text, data.raw,
    ].filter(Boolean).join(" ").toLowerCase()
    if (searchText.includes(query)) {
      results.push({
        id: data._meta?.id || file.replace(".json", ""),
        type: data._meta?.id?.startsWith("video-") ? "video" : "reading",
        title: data.core_topics?.[0] || data._meta?.source_text?.slice(0, 40) || "阅读笔记",
        snippet: data.content_summary?.slice(0, 120) || data._meta?.source_text?.slice(0, 120) || "",
        date: data._meta?.created_at || "",
        tags: data.core_topics?.slice(0, 3),
        url: data._meta?.id?.startsWith("video-") ? "/videos" : "/reading",
      })
    }
  }

  // 2. 思考记录
  const refDir = path.join(PROJECT_ROOT, "reflections")
  for (const file of safeReadDir(refDir)) {
    const data = safeReadJson(path.join(refDir, file))
    if (!data) continue
    const searchText = [data.content, data.analysis, data.linkedTitle, data.linkedQuote]
      .filter(Boolean).join(" ").toLowerCase()
    if (searchText.includes(query)) {
      results.push({
        id: data.id || file.replace(".json", ""),
        type: "reflection",
        title: data.linkedTitle || data.content?.slice(0, 40) || "思考记录",
        snippet: data.content?.slice(0, 120) || "",
        date: data.createdAt || "",
        url: "/reflections",
      })
    }
  }

  // 3. 情绪记录
  const emDir = path.join(PROJECT_ROOT, "emotions")
  for (const file of safeReadDir(emDir)) {
    const data = safeReadJson(path.join(emDir, file))
    if (!data) continue
    const searchText = [data.emotion, data.content, data.analysis?.raw, data.note]
      .filter(Boolean).join(" ").toLowerCase()
    if (searchText.includes(query)) {
      results.push({
        id: data.id || file.replace(".json", ""),
        type: "emotion",
        title: `${data.emoji || ""} ${data.emotion || "情绪记录"}`.trim(),
        snippet: data.content?.slice(0, 120) || data.note?.slice(0, 120) || "",
        date: data.createdAt || "",
        url: "/emotions",
      })
    }
  }

  // 4. 书架
  const booksDir = path.join(PROJECT_ROOT, "books")
  for (const file of safeReadDir(booksDir)) {
    const data = safeReadJson(path.join(booksDir, file))
    if (!data) continue
    const searchText = [data.title, data.author, data.notes]
      .filter(Boolean).join(" ").toLowerCase()
    if (searchText.includes(query)) {
      results.push({
        id: data.id || file.replace(".json", ""),
        type: "book",
        title: data.title || "未命名书籍",
        snippet: `${data.author || ""} — ${data.notes?.slice(0, 80) || ""}`,
        date: data.addedAt || "",
        url: "/bookshelf",
      })
    }
  }

  // 5. 主题
  const themesDir = path.join(PROJECT_ROOT, "themes")
  for (const file of safeReadDir(themesDir)) {
    const data = safeReadJson(path.join(themesDir, file))
    if (!data) continue
    const searchText = [data.name, data.description].filter(Boolean).join(" ").toLowerCase()
    if (searchText.includes(query)) {
      results.push({
        id: data.id || file.replace(".json", ""),
        type: "theme",
        title: data.name || "未命名主题",
        snippet: data.description?.slice(0, 120) || "",
        date: data.createdAt || "",
        url: "/themes",
      })
    }
  }

  // 6. 博客
  const blogsDir = path.join(PROJECT_ROOT, "blogs")
  for (const file of safeReadDir(blogsDir)) {
    const data = safeReadJson(path.join(blogsDir, file))
    if (!data) continue
    const searchText = [
      data.title, data.url, data.summary,
      ...(data.keyPoints || []), ...(data.topics || []),
      ...(data.goldenQuotes || []), ...(data.extendedReading || []),
    ].filter(Boolean).join(" ").toLowerCase()
    if (searchText.includes(query)) {
      results.push({
        id: data.id || file.replace(".json", ""),
        type: "blog",
        title: data.title || "博客文章",
        snippet: data.summary?.slice(0, 120) || data.url || "",
        date: data.createdAt || "",
        tags: data.topics?.slice(0, 3),
        url: "/videos",
      })
    }
  }

  // 7. 树洞帖子
  const treeholeDir = path.join(PROJECT_ROOT, "treehole", "posts")
  for (const file of safeReadDir(treeholeDir)) {
    const data = safeReadJson(path.join(treeholeDir, file))
    if (!data) continue
    const searchText = [data.content, data.author, data.mood, data.tag]
      .filter(Boolean).join(" ").toLowerCase()
    if (searchText.includes(query)) {
      results.push({
        id: data.id || file.replace(".json", ""),
        type: "treehole",
        title: `${data.mood ? data.mood + " " : ""}${data.content?.slice(0, 30) || "树洞"}`,
        snippet: data.content?.slice(0, 120) || "",
        date: data.createdAt || "",
        tags: data.tag ? [data.tag] : undefined,
        url: "/emotions",
      })
    }
  }

  // 8. 写作
  const writingDir = path.join(PROJECT_ROOT, "writing")
  for (const file of safeReadDir(writingDir)) {
    const data = safeReadJson(path.join(writingDir, file))
    if (!data) continue
    const searchText = [data.title, data.content, data.summary, data.tags]
      .filter(Boolean).join(" ").toLowerCase()
    if (searchText.includes(query)) {
      results.push({
        id: data.id || file.replace(".json", ""),
        type: "writing",
        title: data.title || "写作草稿",
        snippet: data.content?.slice(0, 120) || data.summary?.slice(0, 120) || "",
        date: data.createdAt || data.updatedAt || "",
        url: "/writing",
      })
    }
  }

  results.sort((a, b) => (b.date || "").localeCompare(a.date || ""))

  // 记录搜索行为
  recordSearchAction(q.trim(), results.length)

  return NextResponse.json({ success: true, results: results.slice(0, 30), total: results.length })
}
