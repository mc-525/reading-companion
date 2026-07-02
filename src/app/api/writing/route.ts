import { NextRequest, NextResponse } from "next/server"
import { callAgent } from "@/lib/agents/client"

type Action = "continue" | "expand" | "summarize" | "polish" | "outline"

const ACTION_PROMPTS: Record<Action, string> = {
  continue: `你是一位写作助手。请从用户停下的地方自然续写 150-300 字。保持一致的文风和语气。
不要另起炉灶——从最后一句接下去。只输出续写内容，不要加任何说明。`,

  expand: `你是一位写作助手。请将用户提供的这段文字展开，丰富细节、例证或论述，扩写到原文 2-3 倍长度。
保持原文的核心观点不变。只输出扩写后的完整文本，不要加任何说明。`,

  summarize: `你是一位写作助手。请将用户提供的文字精炼为 3-5 个要点，每个要点 1-2 句话。
用中文输出，格式为 markdown 无序列表。`,

  polish: `你是一位写作助手。请润色用户提供的文字：优化句式、去除冗余、提升表达流畅度。
保持原意和长度基本不变。只输出润色后的文本，不要加任何说明。`,

  outline: `你是一位写作助手。请根据用户提供的主题或片段，生成一个文章大纲。
包含：标题建议、3-5 个章节标题、每个章节 1-2 句要点描述。
用中文输出，格式为 markdown 层级标题。`,
}

export async function POST(request: NextRequest) {
  try {
    const { content, action } = await request.json()

    if (!content || typeof content !== "string" || !content.trim()) {
      return NextResponse.json({ error: "请提供写作内容" }, { status: 400 })
    }

    const validActions: Action[] = ["continue", "expand", "summarize", "polish", "outline"]
    const act: Action = validActions.includes(action) ? action : "continue"

    const systemPrompt = ACTION_PROMPTS[act]

    const result = await callAgent({
      systemPrompt,
      userInput: content.trim(),
      temperature: 0.7,
      maxTokens: 2048,
    })

    return NextResponse.json({ success: true, data: result, action: act })
  } catch (error) {
    console.error("Writing agent error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "AI 写作助手暂不可用" },
      { status: 500 }
    )
  }
}
