import { NextResponse } from "next/server"
import { callAgent } from "@/lib/agents/client"

export async function GET() {
  const result = await callAgent({
    systemPrompt: "You are a helpful assistant. Respond in Chinese.",
    userInput: "用中文说：你好世界",
  })

  // --------
  const chars = []
  for (let i = 0; i < Math.min(result.length, 20); i++) {
    chars.push({ char: result[i], code: result.charCodeAt(i), hex: result.charCodeAt(i).toString(16) })
  }

  return NextResponse.json({
    success: true,
    length: result.length,
    sample: result.slice(0, 50),
    chars,
  })
}
