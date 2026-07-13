import { NextRequest, NextResponse } from "next/server"
import fs from "fs"
import path from "path"

const DATA_DIR = path.join(
  process.cwd(),
  "data",
  "theme_items",
)

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })
}

export async function GET() {
  ensureDir()
  const files = fs.readdirSync(DATA_DIR).filter((f) => f.endsWith(".json"))
  const items = files
    .map((f) => {
      try {
        return JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), "utf-8"))
      } catch {
        return null
      }
    })
    .filter(Boolean)
    .sort(
      (a: any, b: any) =>
        b.createdAt?.localeCompare(a.createdAt || "") || 0,
    )
  return NextResponse.json({ success: true, data: items })
}

export async function POST(request: NextRequest) {
  const body = await request.json()
  const { themeId, type, title, content, sourceUrl } = body
  if (!themeId || !type || !content)
    return NextResponse.json({ error: "missing fields" }, { status: 400 })

  ensureDir()
  const item = {
    id: `ti-${Date.now()}`,
    themeId,
    type, // "quote" | "note" | "reflection" | "reading"
    title: title || "",
    content,
    sourceUrl: sourceUrl || "",
    createdAt: new Date().toISOString(),
  }
  const filename = `item-${Date.now()}.json`
  fs.writeFileSync(
    path.join(DATA_DIR, filename),
    JSON.stringify(item, null, 2),
    "utf-8",
  )
  return NextResponse.json({ success: true, data: item })
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const id = searchParams.get("id")
  if (!id)
    return NextResponse.json({ error: "id required" }, { status: 400 })

  ensureDir()
  const files = fs.readdirSync(DATA_DIR).filter((f) => f.endsWith(".json"))
  for (const f of files) {
    const fullPath = path.join(DATA_DIR, f)
    try {
      const data = JSON.parse(fs.readFileSync(fullPath, "utf-8"))
      if (data.id === id) {
        fs.unlinkSync(fullPath)
        return NextResponse.json({ success: true, themeId: data.themeId })
      }
    } catch {
      /* skip */
    }
  }
  return NextResponse.json({ error: "not found" }, { status: 404 })
}
