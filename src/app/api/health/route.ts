import { NextResponse } from "next/server"
import { checkGateway } from "@/lib/agents/client"
import fs from "fs"
import path from "path"

export async function GET() {
  const checks: Record<string, string> = {}

  // AI 提供商状态
  const geminiKey = !!process.env.GEMINI_API_KEY
  const deepseekKey = !!process.env.DEEPSEEK_API_KEY
  checks["gemini"] = geminiKey ? "ok" : "missing"
  checks["deepseek"] = deepseekKey ? "ok" : "missing"
  checks["ai_mode"] = geminiKey ? "gemini" : deepseekKey ? "deepseek" : "gateway"

  // Gateway 状态（仅作参考）
  const gatewayOnline = await checkGateway()
  checks["gateway"] = gatewayOnline ? "online" : "offline"

  // 数据目录状态
  try {
    const dataDir = path.join(process.cwd(), "..", "personal-research-os", "data")
    if (fs.existsSync(dataDir)) {
      const testFile = path.join(dataDir, ".health_check")
      fs.writeFileSync(testFile, "ok", "utf-8")
      fs.unlinkSync(testFile)
      checks["data_dir"] = "ok"
    } else {
      checks["data_dir"] = "missing"
    }
  } catch (e) {
    checks["data_dir"] = `error: ${e instanceof Error ? e.message : "unknown"}`
  }

  const allOk = (geminiKey || deepseekKey) && checks["data_dir"] === "ok"

  return NextResponse.json({
    status: allOk ? "ok" : "degraded",
    checks,
    timestamp: Date.now(),
  })
}
