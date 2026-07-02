import { NextRequest, NextResponse } from "next/server"
import { callAgent } from "@/lib/agents/client"
import { getSkillDefinition, getAllMemoryProfiles } from "@/lib/agents/loader"

export async function POST(request: NextRequest) {
  try {
    const { content, reviewType } = await request.json()

    if (!content || typeof content !== "string") {
      return NextResponse.json({ error: "请提供思考内容" }, { status: 400 })
    }

    const skillDef = getSkillDefinition("reflection-coach")
    const memoryProfiles = getAllMemoryProfiles()

    const result = await callAgent({
      systemPrompt: skillDef,
      memoryContext: `回顾类型：${reviewType || "个人思考"}\n\n${memoryProfiles}`,
      userInput: content,
    })

    return NextResponse.json({ success: true, data: result })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "反思分析失败" },
      { status: 500 }
    )
  }
}
