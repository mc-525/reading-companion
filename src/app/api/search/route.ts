import { NextRequest, NextResponse } from "next/server"
import fs from "fs"
import path from "path"

const PROJECT_ROOT = path.join(process.cwd(), "..", "personal-research-os", "data")

interface SearchResult {
  id: string
  type: "reading" | "reflection" | "emotion" | "video" | "book" | "theme"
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

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")
  if (!q || q.trim().length < 1) {
    return NextResponse.json({ success: true, results: [] })
  }

  const query = q.toLowerCase().trim()
  const results: SearchResult[] = []

  // 1. Reading notes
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
      const title = data.core_topics?.[0] || data._meta?.source_text?.slice(0, 40) || "阅读笔记"
      const snippet = data.content_summary?.slice(0, 120) || data._meta?.source_text?.slice(0, 120) || ""
      results.push({
        id: data._meta?.id || file.replace(".json", ""),
        type: "reading",
        title,
        snippet,
        date: data._meta?.created_at || "",
        tags: data.core_topics?.slice(0, 3),
        url: `/reading`,
      })
    }
  }

  // 2. Reflections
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
        url: `/reflections`,
      })
    }
  }

  // 3. Emotions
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
        url: `/emotions`,
      })
    }
  }

  // 4. Books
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
        url: `/bookshelf`,
      })
    }
  }

  // 5. Themes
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
        url: `/themes`,
      })
    }
  }

  // Sort by date descending
  results.sort((a, b) => (b.date || "").localeCompare(a.date || ""))

  return NextResponse.json({ success: true, results: results.slice(0, 20), total: results.length })
}
