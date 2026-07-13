import { NextRequest, NextResponse } from "next/server"
import fs from "fs"
import path from "path"

const DATA_DIR = path.join(
  process.cwd(),
  "data",
  "themes",
)

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })
}

// GET - list all themes
export async function GET() {
  ensureDir()
  const files = fs.readdirSync(DATA_DIR).filter((f) => f.endsWith(".json"))
  const themes = files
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
  return NextResponse.json({ success: true, data: themes })
}

// POST - create a theme
export async function POST(request: NextRequest) {
  const body = await request.json()
  const { name, description, coverUrl, color } = body
  if (!name)
    return NextResponse.json({ error: "主题名称不能为空" }, { status: 400 })

  ensureDir()
  const theme = {
    id: `theme-${Date.now()}`,
    name,
    description: description || "",
    coverUrl: coverUrl || "",
    color: color || "#8B5CF6",
    itemCount: 0,
    createdAt: new Date().toISOString(),
  }
  const filename = `theme-${Date.now()}.json`
  fs.writeFileSync(
    path.join(DATA_DIR, filename),
    JSON.stringify(theme, null, 2),
    "utf-8",
  )
  return NextResponse.json({ success: true, data: theme })
}

// PUT - update theme
export async function PUT(request: NextRequest) {
  const body = await request.json()
  const { id, itemCount, name, description, coverUrl, color } = body
  if (!id)
    return NextResponse.json({ error: "id required" }, { status: 400 })

  ensureDir()
  const files = fs.readdirSync(DATA_DIR).filter((f) => f.endsWith(".json"))
  for (const f of files) {
    const fullPath = path.join(DATA_DIR, f)
    try {
      const data = JSON.parse(fs.readFileSync(fullPath, "utf-8"))
      if (data.id === id) {
        if (itemCount !== undefined) data.itemCount = itemCount
        if (name !== undefined) data.name = name
        if (description !== undefined) data.description = description
        if (coverUrl !== undefined) data.coverUrl = coverUrl
        if (color !== undefined) data.color = color
        fs.writeFileSync(fullPath, JSON.stringify(data, null, 2), "utf-8")
        return NextResponse.json({ success: true, data })
      }
    } catch {
      /* skip */
    }
  }
  return NextResponse.json({ error: "not found" }, { status: 404 })
}

// DELETE - delete a theme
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
        return NextResponse.json({ success: true })
      }
    } catch {
      /* skip */
    }
  }
  return NextResponse.json({ error: "not found" }, { status: 404 })
}
