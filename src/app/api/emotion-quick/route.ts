import { NextRequest, NextResponse } from "next/server"
import { insertEmotion, getRecentEmotions, isDatabaseAvailable } from "@/lib/db"
import { emotionRecordSchema, validate, ValidationError } from "@/lib/validators"
import fs from "fs"
import path from "path"

const DATA_DIR = path.join(process.cwd(), "..", "personal-research-os", "data", "emotions")

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })
}

export async function POST(request: NextRequest) {
  try {
    const body = validate(emotionRecordSchema, await request.json())

    const record = {
      id: `em-${Date.now()}`,
      emotion: body.emotion,
      emoji: body.emoji || "💖",
      intensity: body.intensity || 3,
      content: body.content || body.note || "",
      note: body.note || body.content || "",
      createdAt: new Date().toISOString(),
    }

    if (isDatabaseAvailable()) {
      await insertEmotion(record)
    } else {
      ensureDir()
      const filename = `emotion-${Date.now()}.json`
      fs.writeFileSync(path.join(DATA_DIR, filename), JSON.stringify(record, null, 2), "utf-8")
    }

    return NextResponse.json({ success: true, data: record })
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "记录失败" },
      { status: 500 }
    )
  }
}

export async function GET() {
  if (isDatabaseAvailable()) {
    const records = await getRecentEmotions(20)
    return NextResponse.json({ success: true, data: records })
  }

  // JSON fallback
  ensureDir()
  if (!fs.existsSync(DATA_DIR)) {
    return NextResponse.json({ success: true, data: [] })
  }

  const files = fs.readdirSync(DATA_DIR).filter((f) => f.endsWith(".json"))
  const records = files
    .map((f) => {
      try { return JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), "utf-8")) }
      catch { return null }
    })
    .filter(Boolean)
    .sort((a: any, b: any) => (b.createdAt || "").localeCompare(a.createdAt || ""))
    .slice(0, 20)

  return NextResponse.json({ success: true, data: records })
}
