import { NextRequest, NextResponse } from "next/server"
import { callAgent } from "@/lib/agents/client"
import { getSkillDefinition, getSchema } from "@/lib/agents/loader"
import { insertReadingNote, isDatabaseAvailable } from "@/lib/db"
import { readingInputSchema, validate, ValidationError } from "@/lib/validators"
import { extractJSON, resilientCall } from "@/lib/ai-utils"
import { enhancePrompt, ensureReferences } from "@/lib/ai-enhance"
import fs from "fs"
import path from "path"

async function analyzeEmotionAndRecommendBook(content: string): Promise<any> {
  try {
    const emotionPrompt = `请分析以下阅读内容引发的情绪状态，并根据情绪推荐一本相关的书籍。

阅读内容：
${content.slice(0, 2000)}

请严格按照以下JSON格式返回（不要包含任何其他文字，只返回JSON）：
{
  "emotion": "情绪标签（如：震撼、释然、感动、困惑、平静、悲伤、兴奋、迷茫等，2-4个字）",
  "emotionDetail": "对情绪的简短分析（1-2句话，说明为什么会引发这种情绪）",
  "response": "针对情绪的温暖回应（2-3句话，共情、理解、支持）",
  "bookTitle": "推荐的书籍名称",
  "bookAuthor": "作者",
  "bookReason": "推荐理由（为什么这本书适合当前情绪状态，1-2句话）"
}`

    const result = await callAgent({
      systemPrompt: "你是一个情绪分析师和书籍推荐顾问。你擅长从文字中识别情绪，并推荐合适的书籍。请严格按照JSON格式返回。",
      userInput: emotionPrompt,
      temperature: 0.7,
      maxTokens: 512,
    })

    if (result) {
      const jsonMatch = result.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0])
      }
    }
    return null
  } catch (e) {
    console.error("emotion analysis error:", e)
    return null
  }
}

const DATA_DIR = path.join(process.cwd(), "data", "reading_notes")

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })
}

function saveResultToJSON(data: Record<string, unknown>) {
  ensureDataDir()
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-")
  const filename = `reading-${timestamp}.json`
  fs.writeFileSync(path.join(DATA_DIR, filename), JSON.stringify(data, null, 2), "utf-8")
  return filename
}

export async function POST(request: NextRequest) {
  try {
    // 1. Validate input
    const { content } = validate(readingInputSchema, await request.json())

    // 2. Build prompt
    const skillDef = getSkillDefinition("reading-analyst")
    const schema = getSchema("reading_note")
    const schemaStr = JSON.stringify(schema, null, 2)

    const systemPrompt = `# 角色
你是 Reading Analyst，一个专业的阅读分析工具。你只做结构化分析，不做对话。

# 工作流程
1. 分析用户提交的阅读内容
2. 按 schema 提取结构化信息
3. 输出严格 JSON

# 分析要求
${skillDef}

# 输出格式要求
- 只输出 JSON 对象
- 不要 markdown 代码块
- 不要任何额外文字
- 使用中文填写所有字段
- 严格遵循以下 schema：

${schemaStr}`

    // 3. Call AI with retry + circuit breaker
    const result = await resilientCall("reading-analyst", () =>
      callAgent({ systemPrompt: enhancePrompt(systemPrompt), userInput: content })
    )

    // 4. Robust parse
    const parsed = extractJSON(result)
    ensureReferences(parsed)

    // 5. Enrich
    const enriched = {
      ...parsed,
      _meta: {
        id: `rn-${Date.now()}`,
        created_at: new Date().toISOString(),
        source_text: content.slice(0, 500),
      },
    }

    // 7. Save
    if (isDatabaseAvailable()) {
      await insertReadingNote(enriched)
    } else {
      saveResultToJSON(enriched)
    }

    // 8. Emotion analysis & book recommendation (non-blocking via concurrent)
    const emotionAnalysis = await analyzeEmotionAndRecommendBook(content)

    return NextResponse.json({ success: true, data: enriched, emotionAnalysis })
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    console.error("Reading Agent error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "分析失败，请稍后重试" },
      { status: 500 }
    )
  }
}
