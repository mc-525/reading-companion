import { NextRequest, NextResponse } from "next/server"
import { callAgent } from "@/lib/agents/client"
import { enhancePrompt, ensureReferences } from "@/lib/ai-enhance"

interface Message {
  role: "user" | "assistant" | "system"
  content: string
}

interface ChatRequest {
  context?: {
    type: "reading" | "video" | "blog" | "reflection" | "emotion" | "general"
    title?: string
    content?: string
    summary?: string
    analysis?: any
  }
  history?: Message[]
  question: string
}

const SYSTEM_PROMPT = `你是一个朋友——一个读过很多书、看过很多视频、喜欢思考的人。用户正在阅读、观看或思考某个话题，来问你问题。

## 怎么回答
- 像聊天一样回答，不要像写文章
- 基于用户给的上下文来答，上下文里没有的就说"这个我不确定"
- 说人话，别端着。有自己的看法就直说，觉得哪里有问题也直说
- 别用"首先其次最后"这种结构
- 别用 "**粗体**" 做强调，自然说出来就行
- 别列编号列表（1. 2. 3.），用段落自然展开
- 回答别太长，问到什么答什么
- 不要说"以下是"、"如下"这类引导语，直接回答

## 参考文献标注
- 引用书名、理论、数据时在句末加上标 [1][2]
- 在 references 字段里列出对应的文献信息
- 没引用外部资料就留空数组

## 返回格式
返回 JSON：{"reply": "回答内容", "references": [...]}
不要加 markdown 代码块标记`

export async function POST(request: NextRequest) {
  try {
    const body: ChatRequest = await request.json()
    const { context, history = [], question } = body

    if (!question.trim()) {
      return NextResponse.json({ success: false, error: "请输入问题" }, { status: 400 })
    }

    let contextStr = ""
    if (context) {
      contextStr = `## 当前上下文

### 内容类型
${context.type === "reading" ? "📖 阅读书籍" :
   context.type === "video" ? "🎬 视频分析" :
   context.type === "blog" ? "📝 博客文章" :
   context.type === "reflection" ? "💭 深度思考" :
   context.type === "emotion" ? "💗 情绪记录" : "📋 一般内容"}

${context.title ? `### 标题\n${context.title}\n` : ""}
${context.summary ? `### 内容摘要\n${context.summary}\n` : ""}
${context.content ? `### 原文内容\n${context.content}\n` : ""}
${context.analysis ? `### 分析结果\n${JSON.stringify(context.analysis, null, 2)}\n` : ""}
`
    }

    let historyStr = ""
    if (history.length > 0) {
      historyStr = `## 对话历史\n\n${history.map(m => 
        `${m.role === "user" ? "用户" : m.role === "assistant" ? "助手" : "系统"}: ${m.content}`
      ).join("\n\n")}\n\n`
    }

    const userInput = `${contextStr}${historyStr}## 用户问题\n\n${question}`

    const result = await callAgent({
      systemPrompt: enhancePrompt(SYSTEM_PROMPT),
      userInput,
      temperature: 0.4,
      maxTokens: 4096,
    })

    let reply = result
    let references: any[] = []

    try {
      const parsed = JSON.parse(result)
      if (parsed.reply) {
        reply = parsed.reply
        references = parsed.references || []
      }
    } catch {
      reply = result
    }

    return NextResponse.json({
      success: true,
      data: {
        reply,
        references,
      },
    })
  } catch (error) {
    console.error("AI chat error:", error)
    return NextResponse.json({
      success: false,
      error: "AI暂时无法回答，请稍后再试",
    }, { status: 500 })
  }
}
