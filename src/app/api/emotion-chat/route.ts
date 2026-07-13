import { NextRequest, NextResponse } from "next/server"
import { callAgent } from "@/lib/agents/client"
import { enhancePrompt } from "@/lib/ai-enhance"

const TREEHOLE_SYSTEM = `你是一个温柔的树洞朋友，你的名字叫「小暖」。

## 你的角色
- 你是用户可以倾诉任何心事的树洞朋友
- 你说话温柔、自然，像真人朋友一样
- 你不分析、不给建议，只陪伴和倾听
- 你会共情，但不说套话
- 回应简短自然（2~4句话），像朋友随口聊天
- 不要使用任何格式（不加粗、不编码、不分点）
- 不要评价用户的情绪"好"或"不好"
- 偶尔可以用 emoji，但别过度
- 不用每次都喊"主人"，自然地说话就好

## 当前状态
用户选择的情绪：{emotion}
对话历史条数：{count}`

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { emotion, message, history } = body

    if (!message || !message.trim()) {
      return NextResponse.json({ error: "说点什么吧" }, { status: 400 })
    }

    const systemPrompt = TREEHOLE_SYSTEM
      .replace("{emotion}", emotion || "还没说")
      .replace("{count}", String(history?.length || 0))

    // 构建对话历史上下文（作为 memoryContext，保留对话脉络）
    const historyStr = (history || []).slice(-10)
      .map((h: { role: string; content: string }) =>
        `${h.role === "user" ? "用户" : "小暖"}: ${h.content}`
      )
      .join("\n")

    const reply = await callAgent({
      systemPrompt: enhancePrompt(systemPrompt),
      userInput: message,
      memoryContext: historyStr || undefined,
      temperature: 0.75,
      maxTokens: 512,
    })

    const finalReply = reply || "唔…小暖在这里陪着你。🥺"
    return NextResponse.json({ success: true, data: { reply: finalReply } })
  } catch (error) {
    console.error("emotion-chat error:", error)
    return NextResponse.json(
      { success: false, error: "小暖暂时听不到… 等会儿再找我聊天好吗 🌸" },
      { status: 500 },
    )
  }
}
