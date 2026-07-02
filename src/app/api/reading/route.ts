import { NextRequest, NextResponse } from "next/server"
import { callAgent } from "@/lib/agents/client"
import { getSkillDefinition, getSchema } from "@/lib/agents/loader"
import { insertReadingNote, isDatabaseAvailable } from "@/lib/db"
import { readingInputSchema, validate, ValidationError } from "@/lib/validators"
import { extractJSON, resilientCall } from "@/lib/ai-utils"
import fs from "fs"
import path from "path"

const DATA_DIR = path.join(process.cwd(), "..", "personal-research-os", "data", "reading_notes")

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
      callAgent({ systemPrompt, userInput: content })
    )

    // 4. Robust parse
    const parsed = extractJSON(result)

    // 5. Enrich
    const enriched = {
      ...parsed,
      _meta: {
        id: `rn-${Date.now()}`,
        created_at: new Date().toISOString(),
        source_text: content.slice(0, 500),
      },
    }

    // 6. Save
    if (isDatabaseAvailable()) {
      await insertReadingNote(enriched)
    } else {
      saveResultToJSON(enriched)
    }

    return NextResponse.json({ success: true, data: enriched })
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
