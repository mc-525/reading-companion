import { NextRequest, NextResponse } from "next/server"
import fs from "fs"
import path from "path"

const DATA_DIR = path.join(process.cwd(), "data", "chat-history")

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })
}

interface ChatRecord {
  role: "user" | "assistant"
  content: string
  references?: any[]
  timestamp: string
}

// GET /api/chat-history?recordId=video-xxx
export async function GET(request: NextRequest) {
  const recordId = request.nextUrl.searchParams.get("recordId")
  if (!recordId) {
    return NextResponse.json({ error: "缺少 recordId" }, { status: 400 })
  }

  ensureDir()
  const filePath = path.join(DATA_DIR, `${recordId}.json`)
  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ success: true, data: [] })
  }

  try {
    const records: ChatRecord[] = JSON.parse(fs.readFileSync(filePath, "utf-8"))
    return NextResponse.json({ success: true, data: records })
  } catch {
    return NextResponse.json({ success: true, data: [] })
  }
}

// POST /api/chat-history
// body: { recordId, messages: [{role, content, references}] }
export async function POST(request: NextRequest) {
  try {
    const { recordId, messages } = await request.json()
    if (!recordId || !Array.isArray(messages)) {
      return NextResponse.json({ error: "缺少 recordId 或 messages" }, { status: 400 })
    }

    ensureDir()
    const filePath = path.join(DATA_DIR, `${recordId}.json`)

    // Load existing history
    let existing: ChatRecord[] = []
    if (fs.existsSync(filePath)) {
      try {
        existing = JSON.parse(fs.readFileSync(filePath, "utf-8"))
      } catch { /* start fresh */ }
    }

    // Append new messages with timestamps
    const newRecords: ChatRecord[] = messages.map((m: any) => ({
      role: m.role,
      content: m.content,
      references: m.references || [],
      timestamp: new Date().toISOString(),
    }))

    const all = [...existing, ...newRecords]
    fs.writeFileSync(filePath, JSON.stringify(all, null, 2), "utf-8")

    return NextResponse.json({ success: true, data: all })
  } catch (error) {
    console.error("Chat history save error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "保存失败" },
      { status: 500 }
    )
  }
}

// DELETE /api/chat-history?recordId=xxx
export async function DELETE(request: NextRequest) {
  const recordId = request.nextUrl.searchParams.get("recordId")
  if (!recordId) {
    return NextResponse.json({ error: "缺少 recordId" }, { status: 400 })
  }

  ensureDir()
  const filePath = path.join(DATA_DIR, `${recordId}.json`)
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath)
    return NextResponse.json({ success: true })
  }
  return NextResponse.json({ error: "记录不存在" }, { status: 404 })
}
