import { NextRequest, NextResponse } from "next/server"
import { insertReflection, getReflections, isDatabaseAvailable } from "@/lib/db"
import { reflectionInputSchema, validate, ValidationError } from "@/lib/validators"
import fs from "fs"
import path from "path"

const DATA_DIR = path.join(process.cwd(), "..", "personal-research-os", "data", "reflections")

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })
}

export async function GET() {
  if (isDatabaseAvailable()) {
    const reflections = await getReflections()
    return NextResponse.json({ success: true, data: reflections })
  }

  // JSON fallback
  ensureDir()
  if (!fs.existsSync(DATA_DIR)) {
    return NextResponse.json({ success: true, data: [] })
  }

  const files = fs.readdirSync(DATA_DIR).filter((f) => f.endsWith(".json"))
  const reflections = files
    .map((f) => {
      try { return JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), "utf-8")) }
      catch { return null }
    })
    .filter(Boolean)
    .sort((a: any, b: any) => (b.createdAt || "").localeCompare(a.createdAt || ""))

  return NextResponse.json({ success: true, data: reflections })
}

export async function POST(request: NextRequest) {
  try {
    const body = validate(reflectionInputSchema, await request.json())

    const reflection = {
      id: `ref-${Date.now()}`,
      content: body.content,
      reviewType: body.reviewType || "personal",
      linkedNoteId: body.linkedNoteId || null,
      linkedTitle: body.linkedTitle || null,
      linkedAuthor: body.linkedAuthor || null,
      linkedQuote: body.linkedQuote || null,
      createdAt: new Date().toISOString(),
    }

    if (isDatabaseAvailable()) {
      await insertReflection(reflection)
    } else {
      ensureDir()
      const filename = `reflection-${Date.now()}.json`
      fs.writeFileSync(path.join(DATA_DIR, filename), JSON.stringify(reflection, null, 2), "utf-8")
    }

    return NextResponse.json({ success: true, data: reflection })
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "保存失败" },
      { status: 500 }
    )
  }
}
