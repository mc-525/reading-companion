import { polishText } from "@/lib/ai-enhance"

const GATEWAY_URL = process.env.GATEWAY_URL || "http://127.0.0.1:18789"
const GATEWAY_TOKEN = process.env.GATEWAY_TOKEN || "OpenMaggie525"
const DEEPSEEK_KEY = process.env.DEEPSEEK_API_KEY || ""
const DEEPSEEK_URL = process.env.DEEPSEEK_BASE_URL || "https://api.deepseek.com"
const GEMINI_KEY = process.env.GEMINI_API_KEY || ""
const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash"
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions"

// ------
export async function checkGateway(): Promise<boolean> {
  try {
    const res = await fetch(`${GATEWAY_URL}/`, {
      method: "HEAD",
      signal: AbortSignal.timeout(2000),
    })
    return res.ok
  } catch {
    return false
  }
}

interface ChatMessage {
  role: "system" | "user" | "assistant"
  content: string
}

interface AgentCallOptions {
  systemPrompt: string
  userInput: string
  memoryContext?: string
  /** 对话历史消息（用于多轮对话场景） */
  history?: ChatMessage[]
  /** 温度参数，默认 0.3 */
  temperature?: number
  /** 最大 token 数，默认 4096 */
  maxTokens?: number
}

async function callGateway(options: AgentCallOptions): Promise<string> {
  const { systemPrompt, userInput, memoryContext, history } = options

  const systemContent = memoryContext
    ? `${systemPrompt}\n\n## 用户上下文\n${memoryContext}`
    : systemPrompt

  const messages: ChatMessage[] = [
    { role: "system", content: systemContent },
    ...(history || []),
    { role: "user", content: userInput },
  ]

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 90000)

  const response = await fetch(`${GATEWAY_URL}/v1/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-openclaw-model": "deepseek/deepseek-v4-flash",
      Authorization: `Bearer ${GATEWAY_TOKEN}`,
    },
    body: JSON.stringify({
      model: "openclaw/default",
      messages,
      temperature: options.temperature ?? 0.3,
      max_tokens: options.maxTokens ?? 4096,
    }),
    signal: controller.signal,
  })

  clearTimeout(timeout)

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`Gateway API error: ${response.status} ${error}`)
  }

  const data = await response.json()
  if (!data.choices?.[0]?.message?.content) {
    throw new Error("Gateway 返回格式异常")
  }
  return data.choices[0].message.content as string
}

async function callDirectDeepSeek(options: AgentCallOptions): Promise<string> {
  const { systemPrompt, userInput, memoryContext, history } = options

  if (!DEEPSEEK_KEY) {
    throw new GatewayOfflineError()
  }

  const systemContent = memoryContext
    ? `${systemPrompt}\n\n## 用户上下文\n${memoryContext}`
    : systemPrompt

  const messages: ChatMessage[] = [
    { role: "system", content: systemContent },
    ...(history || []),
    { role: "user", content: userInput },
  ]

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 90000)

  const response = await fetch(`${DEEPSEEK_URL}/v1/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${DEEPSEEK_KEY}`,
    },
    body: JSON.stringify({
      model: "deepseek-chat",
      messages,
      temperature: options.temperature ?? 0.3,
      max_tokens: options.maxTokens ?? 4096,
    }),
    signal: controller.signal,
  })

  clearTimeout(timeout)

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`DeepSeek API error: ${response.status} ${error}`)
  }

  const data = await response.json()
  if (!data.choices?.[0]?.message?.content) {
    throw new Error("DeepSeek 返回格式异常")
  }
  return data.choices[0].message.content as string
}

async function callGemini(options: AgentCallOptions): Promise<string> {
  const { systemPrompt, userInput, memoryContext, history } = options

  if (!GEMINI_KEY) {
    throw new Error("Gemini API Key 未配置")
  }

  const systemContent = memoryContext
    ? `${systemPrompt}\n\n## 用户上下文\n${memoryContext}`
    : systemPrompt

  const messages: ChatMessage[] = [
    { role: "system", content: systemContent },
    ...(history || []),
    { role: "user", content: userInput },
  ]

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 90000)

  const response = await fetch(GEMINI_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${GEMINI_KEY}`,
    },
    body: JSON.stringify({
      model: GEMINI_MODEL,
      messages,
      temperature: options.temperature ?? 0.3,
      max_tokens: options.maxTokens ?? 4096,
    }),
    signal: controller.signal,
  })

  clearTimeout(timeout)

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`Gemini API error: ${response.status} ${error}`)
  }

  const data = await response.json()
  if (!data.choices?.[0]?.message?.content) {
    throw new Error("Gemini 返回格式异常")
  }
  return data.choices[0].message.content as string
}

export async function callAgent(options: AgentCallOptions): Promise<string> {
  let raw = ""
  // 第一优先：Gemini 免费 API
  if (GEMINI_KEY) {
    try {
      raw = await callGemini(options)
    } catch (err) {
      console.warn("Gemini call failed, trying DeepSeek:", err)
    }
  }

  // 第二优先：DeepSeek 直连
  if (!raw && DEEPSEEK_KEY) {
    try {
      raw = await callDirectDeepSeek(options)
    } catch (err) {
      console.warn("DeepSeek call failed, trying gateway:", err)
    }
  }

  // 最后备选：OpenClaw gateway
  if (!raw) {
    const gatewayUp = await checkGateway()
    if (gatewayUp) {
      try {
        raw = await callGateway(options)
      } catch (err) {
        console.warn("Gateway call also failed:", err)
      }
    }
  }

  if (!raw) throw new GatewayOfflineError()

  // 尝试解析 JSON，对文本字段去 AI 化
  try {
    const parsed = JSON.parse(raw)
    const polishObj = (obj: any): any => {
      if (typeof obj === "string") return polishText(obj)
      if (Array.isArray(obj)) return obj.map(polishObj)
      if (obj && typeof obj === "object") {
        const out: any = {}
        for (const [k, v] of Object.entries(obj)) {
          out[k] = polishObj(v)
        }
        return out
      }
      return obj
    }
    return JSON.stringify(polishObj(parsed))
  } catch {
    // 非 JSON，直接对文本去 AI 化
    return polishText(raw)
  }
}

export class GatewayOfflineError extends Error {
  constructor() {
    super("AI 网关离线中，且未配置 DeepSeek API Key")
    this.name = "GatewayOfflineError"
  }
}
