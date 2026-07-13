import { NextRequest, NextResponse } from "next/server"
import { callAgent } from "@/lib/agents/client"
import { getSkillDefinition, getAllMemoryProfiles } from "@/lib/agents/loader"
import { enhancePrompt } from "@/lib/ai-enhance"

export async function POST(request: NextRequest) {
  try {
    const { content, emotion } = await request.json()

    if (!content || typeof content !== "string") {
      return NextResponse.json({ error: "请提供情绪相关的内容" }, { status: 400 })
    }

    const skillDef = getSkillDefinition("emotion-companion")
    const memoryProfiles = getAllMemoryProfiles()

    const result = await callAgent({
      systemPrompt: enhancePrompt(skillDef),
      memoryContext: `用户标定的情绪：${emotion || "未标定"}\n\n${memoryProfiles}`,
      userInput: content,
    })

    return NextResponse.json({ success: true, data: result })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "情绪分析失败" },
      { status: 500 }
    )
  }
}
