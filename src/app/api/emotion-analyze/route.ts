import { NextRequest, NextResponse } from "next/server"
import { callAgent } from "@/lib/agents/client"

export async function POST(request: NextRequest) {
  try {
    const { content, context } = await request.json()

    if (!content || typeof content !== "string") {
      return NextResponse.json({ error: "请提供内容" }, { status: 400 })
    }

    const contextLabel = context || "记录"

    const prompt = `请分析以下${contextLabel}内容中透露出的情绪状态，并根据情绪推荐一本相关的书籍。

${contextLabel}内容：
${content.slice(0, 2000)}

请严格按照以下JSON格式返回（不要包含任何其他文字，只返回JSON）：
{
  "emotion": "情绪标签（如：焦虑、释然、感动、困惑、平静、悲伤、兴奋、迷茫、期待、温暖等，2-4个字）",
  "emotionDetail": "对情绪的简短分析（1-2句话）",
  "response": "针对情绪的温暖回应（2-3句话，共情、理解、支持、鼓励）",
  "bookTitle": "推荐的书籍名称",
  "bookAuthor": "作者",
  "bookReason": "推荐理由（为什么这本书适合当前情绪状态，1-2句话）"
}`

    const result = await callAgent({
      systemPrompt: "你是一个情绪分析师和书籍推荐顾问。你擅长从文字中识别情绪，并推荐合适的书籍。请严格按照JSON格式返回。",
      userInput: prompt,
      temperature: 0.7,
      maxTokens: 512,
    })

    let data = null
    if (result) {
      const jsonMatch = result.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        data = JSON.parse(jsonMatch[0])
      }
    }

    return NextResponse.json({ success: true, data })
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "分析失败" },
      { status: 500 }
    )
  }
}
