import { NextRequest, NextResponse } from "next/server"
import { callAgent } from "@/lib/agents/client"
import { getSkillDefinition, getSchema, getAllMemoryProfiles } from "@/lib/agents/loader"
import { quickCaptureSchema, validate, ValidationError } from "@/lib/validators"
import { extractJSON } from "@/lib/ai-utils"
import { isDatabaseAvailable, insertReadingNote, insertEmotion, insertReflection } from "@/lib/db"
import fs from "fs"
import path from "path"

type Category = "reading" | "reflection" | "emotion" | "video" | "idea"

const DATA_DIRS: Record<Category, string> = {
  reading: path.join(process.cwd(), "data", "reading_notes"),
  reflection: path.join(process.cwd(), "data", "reflections"),
  emotion: path.join(process.cwd(), "data", "emotions"),
  video: path.join(process.cwd(), "data", "reading_notes"),
  idea: path.join(process.cwd(), "data", "reflections"),
}

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
}

// --- ---- ---------------------------------------------------------

async function classifyContent(text: string): Promise<{ type: Category; title: string }> {
  const prompt = `你是一个内容分类器。请判断用户输入的这段内容最可能属于哪一类：

- reading：书籍/文章的摘录、划线、读后感、书评
- reflection：个人思考、反思、内心对话、疑问
- emotion：情绪感受、触动、共鸣、感动、悲伤等情感记录
- video：视频内容、弹幕、评论、观后感
- idea：灵感、创意、新想法、待探索的方向

规则：
1. 如果内容包含明显的情感词（感动、难受、开心、共鸣等）→ emotion
2. 如果内容像一段摘录、金句、或书中观点 → reading
3. 如果内容是自己写的思考、反问 → reflection
4. 如果提到视频、观后、刷到 → video
5. 如果是还没成型的想法 → idea
6. 拿不准时优先 reading

输出严格 JSON 格式，不要多余文字：
{ "type": "reading", "title": "用5-10个字概括这段内容" }`

  const result = await callAgent({
    systemPrompt: prompt,
    userInput: text,
  })

  try {
    return JSON.parse(result)
  } catch {
    const match = result.match(/\{[\s\S]*?\}/)
    if (match) return JSON.parse(match[0])
    return { type: "reading" as Category, title: text.slice(0, 20) }
  }
}

// --- ---- ---------------------------------------------------------

async function handleReading(content: string) {
  const skillDef = getSkillDefinition("reading-analyst")
  const schema = getSchema("reading_note")

  const result = await callAgent({
    systemPrompt: `你是 Reading Analyst。按以下要求分析内容：

${skillDef}

输出严格 JSON，符合 schema：
${JSON.stringify(schema, null, 2)}`,
    userInput: content,
  })

  const parsed = extractJSON(result)

  const enriched = {
    ...parsed,
    _meta: { id: `rn-${Date.now()}`, created_at: new Date().toISOString(), source_text: content.slice(0, 500) },
  }

  // Save to SQLite or JSON fallback
  if (isDatabaseAvailable()) {
    await insertReadingNote(enriched)
  } else {
    const dir = DATA_DIRS.reading
    ensureDir(dir)
    fs.writeFileSync(path.join(dir, `reading-${Date.now()}.json`), JSON.stringify(enriched, null, 2), "utf-8")
  }

  return enriched
}

async function handleReflection(content: string) {
  const skillDef = getSkillDefinition("reflection-coach")
  const memory = getAllMemoryProfiles()

  const result = await callAgent({
    systemPrompt: skillDef,
    memoryContext: `类别：个人随手记\n\n${memory}`,
    userInput: content,
  })

  const record = {
    id: `ref-${Date.now()}`,
    content,
    reviewType: "personal",
    analysis: result,
    createdAt: new Date().toISOString(),
  }

  if (isDatabaseAvailable()) {
    await insertReflection(record)
  } else {
    const dir = DATA_DIRS.reflection
    ensureDir(dir)
    fs.writeFileSync(path.join(dir, `reflection-${Date.now()}.json`), JSON.stringify(record, null, 2), "utf-8")
  }

  return record
}

async function handleEmotion(content: string) {
  const skillDef = getSkillDefinition("emotion-companion")
  const memory = getAllMemoryProfiles()

  const result = await callAgent({
    systemPrompt: skillDef,
    memoryContext: `用户这里记录了一段情绪。\n\n${memory}`,
    userInput: content,
  })

  const parsed = extractJSON(result)

  const record = {
    id: `em-${Date.now()}`,
    content,
    emotion: (parsed as any).emotion || "未识别",
    intensity: (parsed as any).intensity || 3,
    analysis: parsed,
    createdAt: new Date().toISOString(),
  }

  if (isDatabaseAvailable()) {
    await insertEmotion(record)
  } else {
    const dir = DATA_DIRS.emotion
    ensureDir(dir)
    fs.writeFileSync(path.join(dir, `emotion-${Date.now()}.json`), JSON.stringify(record, null, 2), "utf-8")
  }

  return record
}

async function handleVideo(content: string) {
  // ----- reading agent ----
  return handleReading(`[视频内容] ${content}`)
}

async function handleIdea(content: string) {
  const record = { id: `idea-${Date.now()}`, content, status: "draft", createdAt: new Date().toISOString() }
  const dir = DATA_DIRS.idea
  ensureDir(dir)
  fs.writeFileSync(path.join(dir, `idea-${Date.now()}.json`), JSON.stringify(record, null, 2), "utf-8")
  return record
}

// --- POST --------------------------------------------------------------

export async function POST(request: NextRequest) {
  try {
    const { content } = validate(quickCaptureSchema, await request.json())

    // 1. --
    const { type, title } = await classifyContent(content)

    // 2. --
    let data: Record<string, unknown>
    switch (type) {
      case "reading":
        data = await handleReading(content)
        break
      case "reflection":
        data = await handleReflection(content)
        break
      case "emotion":
        data = await handleEmotion(content)
        break
      case "video":
        data = await handleVideo(content)
        break
      case "idea":
        data = await handleIdea(content)
        break
      default:
        data = await handleReading(content)
    }

    return NextResponse.json({
      success: true,
      type,
      title,
      data,
    })
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    console.error("Quick capture error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "记录失败" },
      { status: 500 },
    )
  }
}

// ─── GET: list recent captures ──────────────────────
interface HistoryItem {
  id: string
  category: string
  type: string
  content: string
  title: string
  createdAt: string
  fullContent?: string
  sourceUrl?: string
  rawData?: any
}

const EXTRA_SCAN_DIRS: { dir: string; category: string; type: string }[] = [
  { dir: path.join(process.cwd(), "data", "blogs"), category: "article", type: "博客" },
  { dir: path.join(process.cwd(), "data", "videos"), category: "video", type: "视频" },
  { dir: path.join(process.cwd(), "data", "themes"), category: "theme", type: "主题" },
  { dir: path.join(process.cwd(), "data", "theme_items"), category: "article", type: "主题内容" },
]

export async function GET(request: NextRequest) {
  try {
    const limit = parseInt(request.nextUrl.searchParams.get("limit") || "30")
    const withFull = request.nextUrl.searchParams.get("full") === "1"
    const items: HistoryItem[] = []

    const scanDirs: { dir: string; category: string; type?: string }[] = [
      { dir: DATA_DIRS.reading, category: "reading" },
      { dir: DATA_DIRS.reflection, category: "reflection" },
      { dir: DATA_DIRS.emotion, category: "emotion" },
      ...EXTRA_SCAN_DIRS,
    ]

    for (const { dir, category, type: defaultType } of scanDirs) {
      try {
        if (!fs.existsSync(dir)) continue
        const files = fs.readdirSync(dir).filter(f => f.endsWith(".json") && !f.startsWith("."))

        for (const file of files) {
          try {
            const raw = fs.readFileSync(path.join(dir, file), "utf-8")
            const data = JSON.parse(raw)
            const item: HistoryItem = {
              id: file.replace(".json", ""),
              category,
              type: defaultType || data.type || data.emotion || category,
              content: (data.content || data._meta?.source_text || data.content_summary || data.note || "").slice(0, 120),
              title: data.title || data.name || data._meta?.source_text?.slice(0, 30) || data.content?.slice(0, 30) || "(无标题)",
              createdAt: data.createdAt || data._meta?.created_at || "",
            }
            if (data.url) item.sourceUrl = data.url
            if (withFull) {
              item.fullContent = data.content || data._meta?.source_text || data.content_summary || data.note || ""
              item.rawData = data
            }
            items.push(item)
          } catch { /* skip corrupted files */ }
        }
      } catch { /* skip inaccessible dirs */ }
    }

    // Sort by createdAt descending
    items.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""))
    const result = items.slice(0, limit)

    return NextResponse.json({ success: true, items: result, total: items.length })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "获取失败" },
      { status: 500 },
    )
  }
}

// ─── PUT: update a capture (for inline editing) ──────────
export async function PUT(request: NextRequest) {
  try {
    const { id, category, patch } = await request.json()
    if (!id || !category || !patch) {
      return NextResponse.json({ error: "缺少参数" }, { status: 400 })
    }

    const dirMap: Record<string, string> = {
      reading: DATA_DIRS.reading,
      reflection: DATA_DIRS.reflection,
      emotion: DATA_DIRS.emotion,
      video: DATA_DIRS.reading,
      idea: DATA_DIRS.reflection,
      article: path.join(process.cwd(), "data", "blogs"),
      theme: path.join(process.cwd(), "data", "themes"),
    }
    const dir = dirMap[category]
    if (!dir) return NextResponse.json({ error: "无效 category" }, { status: 400 })

    // Try exact filename match first
    const exactPath = path.join(dir, `${id}.json`)
    if (fs.existsSync(exactPath)) {
      const data = JSON.parse(fs.readFileSync(exactPath, "utf-8"))
      const updated = { ...data, ...patch }
      fs.writeFileSync(exactPath, JSON.stringify(updated, null, 2), "utf-8")
      return NextResponse.json({ success: true, data: updated })
    }

    // Scan dir for matching id field
    if (fs.existsSync(dir)) {
      const files = fs.readdirSync(dir).filter(f => f.endsWith(".json"))
      for (const file of files) {
        try {
          const fullPath = path.join(dir, file)
          const data = JSON.parse(fs.readFileSync(fullPath, "utf-8"))
          const recordId = data.id || data._meta?.id || ""
          if (recordId === id) {
            const updated = { ...data, ...patch }
            fs.writeFileSync(fullPath, JSON.stringify(updated, null, 2), "utf-8")
            return NextResponse.json({ success: true, data: updated })
          }
        } catch { continue }
      }
    }

    return NextResponse.json({ error: "记录不存在" }, { status: 404 })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "更新失败" },
      { status: 500 },
    )
  }
}

// ─── DELETE: remove a capture ──────────────────────
export async function DELETE(request: NextRequest) {
  try {
    const id = request.nextUrl.searchParams.get("id")
    const category = request.nextUrl.searchParams.get("category")

    if (!id || !category) {
      return NextResponse.json({ error: "缺少 id 或 category 参数" }, { status: 400 })
    }

    // Map category to directory
    const dirMap: Record<string, string> = {
      reading: DATA_DIRS.reading,
      reflection: DATA_DIRS.reflection,
      emotion: DATA_DIRS.emotion,
      video: DATA_DIRS.reading,
      idea: DATA_DIRS.reflection,
    }

    const dir = dirMap[category]
    if (!dir) {
      return NextResponse.json({ error: "无效的 category" }, { status: 400 })
    }

    // Try exact filename match first
    const exactPath = path.join(dir, `${id}.json`)
    if (fs.existsSync(exactPath)) {
      fs.unlinkSync(exactPath)
      return NextResponse.json({ success: true, deleted: id })
    }

    // Scan directory for file containing matching id in content
    if (fs.existsSync(dir)) {
      const files = fs.readdirSync(dir).filter(f => f.endsWith(".json"))
      for (const file of files) {
        try {
          const raw = fs.readFileSync(path.join(dir, file), "utf-8")
          const data = JSON.parse(raw)
          // Check various id fields
          const recordId = data.id || data._meta?.id || ""
          if (recordId === id) {
            fs.unlinkSync(path.join(dir, file))
            return NextResponse.json({ success: true, deleted: id, file })
          }
        } catch { continue }
      }
    }

    return NextResponse.json({ error: "记录不存在" }, { status: 404 })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "删除失败" },
      { status: 500 },
    )
  }
}
