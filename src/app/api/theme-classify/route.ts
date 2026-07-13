import { NextRequest, NextResponse } from "next/server"
import fs from "fs"
import path from "path"
import { callAgent, GatewayOfflineError } from "@/lib/agents/client"

const THEMES_DIR = path.join(
  process.cwd(),
  "data",
  "themes",
)

const THEME_ITEMS_DIR = path.join(
  process.cwd(),
  "data",
  "theme_items",
)

const COLOR_PALETTE = [
  "#9aaba0", "#c0a0a8", "#c8b890", "#b8a8c0",
  "#a0a8a8", "#c08060", "#d5c8b8", "#5a7a60",
  "#8a7a9a", "#7a9a8a", "#b89070", "#a09080",
]

function ensureDirs() {
  if (!fs.existsSync(THEMES_DIR)) fs.mkdirSync(THEMES_DIR, { recursive: true })
  if (!fs.existsSync(THEME_ITEMS_DIR)) fs.mkdirSync(THEME_ITEMS_DIR, { recursive: true })
}

function getAllThemes() {
  ensureDirs()
  const files = fs.readdirSync(THEMES_DIR).filter((f) => f.endsWith(".json"))
  return files
    .map((f) => {
      try {
        return JSON.parse(fs.readFileSync(path.join(THEMES_DIR, f), "utf-8"))
      } catch {
        return null
      }
    })
    .filter(Boolean)
}

function createTheme(name: string, description: string) {
  const existingThemes = getAllThemes()
  const existing = existingThemes.find((t: any) => t.name === name)
  if (existing) return existing

  const color = COLOR_PALETTE[existingThemes.length % COLOR_PALETTE.length]
  const id = `theme-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  const theme = {
    id,
    name,
    description: description || "",
    coverUrl: "",
    color,
    itemCount: 0,
    createdAt: new Date().toISOString(),
  }
  fs.writeFileSync(
    path.join(THEMES_DIR, `${id}.json`),
    JSON.stringify(theme, null, 2),
    "utf-8",
  )
  return theme
}

function addToTheme(themeId: string, item: { type: string; title: string; content: string; sourceUrl: string }) {
  const id = `ti-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
  const themeItem = {
    id,
    themeId,
    type: item.type,
    title: item.title || "",
    content: item.content,
    sourceUrl: item.sourceUrl || "",
    createdAt: new Date().toISOString(),
  }
  fs.writeFileSync(
    path.join(THEME_ITEMS_DIR, `${id}.json`),
    JSON.stringify(themeItem, null, 2),
    "utf-8",
  )

  const themes = getAllThemes()
  for (const f of fs.readdirSync(THEMES_DIR).filter((f) => f.endsWith(".json"))) {
    const fullPath = path.join(THEMES_DIR, f)
    try {
      const data = JSON.parse(fs.readFileSync(fullPath, "utf-8"))
      if (data.id === themeId) {
        data.itemCount = (data.itemCount || 0) + 1
        fs.writeFileSync(fullPath, JSON.stringify(data, null, 2), "utf-8")
        break
      }
    } catch {}
  }

  return themeItem
}

export async function POST(request: NextRequest) {
  const body = await request.json()
  const { title, description, author, type, sourceUrl, content } = body

  if (!title && !content) {
    return NextResponse.json({ error: "标题或内容不能为空" }, { status: 400 })
  }

  ensureDirs()
  const existingThemes = getAllThemes()

  try {
    const themesList = existingThemes.map((t: any) => `- ${t.name}: ${t.description || "无描述"}`).join("\n")
    const inputSummary = `
标题: ${title || "无"}
作者: ${author || "无"}
类型: ${type || "书籍"}
描述/简介: ${description || content?.slice(0, 300) || "无"}
    `.trim()

    const systemPrompt = `你是一个精准的主题分类助手。你的任务是根据内容判断最适合的主题分类。

要求：
1. 优先从现有主题列表中选择最合适的主题
2. 如果现有主题都不合适，提出一个最准确的新主题名称
3. 主题名称要精准、具体，不要太宽泛（如不要只说"文学"，应该说"日本文学"、"科幻小说"、"哲学思想"等）
4. 主题名称一般2-6个字，要能准确概括内容领域
5. 同时给出一句话的主题描述
6. 只能返回JSON格式，不要返回任何其他内容

JSON格式：
{
  "themeName": "主题名称",
  "themeDescription": "一句话主题描述",
  "isNew": true/false,
  "confidence": 0.95
}`

    const userPrompt = `现有主题列表：
${themesList || "（暂无主题）"}

待分类内容：
${inputSummary}

请返回最精准的主题分类。`

    const result = await callAgent({
      systemPrompt,
      userInput: userPrompt,
      temperature: 0.3,
      maxTokens: 500,
    })

    let themeName = ""
    let themeDescription = ""
    let isNew = false

    try {
      const jsonMatch = result.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0])
        themeName = parsed.themeName
        themeDescription = parsed.themeDescription || ""
        isNew = parsed.isNew === true
      }
    } catch {}

    if (!themeName) {
      themeName = "未分类"
      themeDescription = "待人工分类的内容"
    }

    const theme = createTheme(themeName, themeDescription)

    let itemContent = content || description || ""
    if (!itemContent && author) {
      itemContent = `作者：${author}`
    }

    const themeItem = addToTheme(theme.id, {
      type: type || "reading",
      title: title || "",
      content: itemContent,
      sourceUrl: sourceUrl || "",
    })

    return NextResponse.json({
      success: true,
      theme,
      themeItem,
      isNewTheme: isNew,
    })
  } catch (err) {
    if (err instanceof GatewayOfflineError) {
      const fallbackTheme = existingThemes[0] || createTheme("未分类", "AI离线时的临时分类")
      const themeItem = addToTheme(fallbackTheme.id, {
        type: type || "reading",
        title: title || "",
        content: content || description || "",
        sourceUrl: sourceUrl || "",
      })
      return NextResponse.json({
        success: true,
        theme: fallbackTheme,
        themeItem,
        isNewTheme: false,
        note: "AI离线，已归入未分类",
      })
    }

    return NextResponse.json({ error: "分类失败" }, { status: 500 })
  }
}
