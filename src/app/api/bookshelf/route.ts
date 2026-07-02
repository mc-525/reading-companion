import { NextRequest, NextResponse } from "next/server"
import { insertBook, getBooks, deleteBook, isDatabaseAvailable } from "@/lib/db"
import { bookshelfInputSchema, validate, ValidationError } from "@/lib/validators"
import fs from "fs"
import path from "path"

const DATA_DIR = path.join(process.cwd(), "..", "personal-research-os", "data", "books")

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })
}

// ─── GET ──────────────────────────────────────

export async function GET() {
  // Try SQLite first
  if (isDatabaseAvailable()) {
    const books = await getBooks()
    return NextResponse.json({ success: true, data: books })
  }

  // JSON fallback
  ensureDir()
  const files = fs.readdirSync(DATA_DIR).filter((f) => f.endsWith(".json"))
  const books = files
    .map((f) => {
      try {
        return JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), "utf-8"))
      } catch { return null }
    })
    .filter(Boolean)
    .sort((a: any, b: any) => (b.addedAt || "").localeCompare(a.addedAt || ""))
  return NextResponse.json({ success: true, data: books })
}

// ─── POST ─────────────────────────────────────

export async function POST(request: NextRequest) {
  try {
    const body = validate(bookshelfInputSchema, await request.json())

    // Also accept filePath and fileName from upload (not in zod schema)
    const raw = await request.clone().json().catch(() => ({}))
    const filePath = (raw as any).filePath || ""
    const fileName = (raw as any).fileName || ""

    const bookData = {
      title: body.title,
      author: body.author || "未知",
      notes: body.notes || "",
      sourceNoteId: body.sourceNoteId || null,
      coverUrl: body.coverUrl || "",
      status: body.status || "reading",
      tag: body.tag || "",
      filePath,
      fileName,
    }

    // Try SQLite
    if (isDatabaseAvailable()) {
      const book = await insertBook(bookData)
      if (book) return NextResponse.json({ success: true, data: book })
    }

    // JSON fallback
    ensureDir()
    const book = {
      id: `book-${Date.now()}`,
      ...bookData,
      addedAt: new Date().toISOString(),
    }

    const filename = `book-${Date.now()}.json`
    fs.writeFileSync(path.join(DATA_DIR, filename), JSON.stringify(book, null, 2), "utf-8")
    return NextResponse.json({ success: true, data: book })
  } catch (error) {
    if (error instanceof ValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    console.error("Bookshelf error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "添加失败" },
      { status: 500 }
    )
  }
}

// ─── DELETE ───────────────────────────────────

export async function DELETE(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id")
  if (!id) return NextResponse.json({ error: "缺少 id" }, { status: 400 })

  // Try SQLite
  if (isDatabaseAvailable()) {
    const deleted = await deleteBook(id)
    if (deleted) return NextResponse.json({ success: true, deleted: id })
    return NextResponse.json({ error: "记录不存在" }, { status: 404 })
  }

  // JSON fallback
  ensureDir()
  const exactPath = path.join(DATA_DIR, `${id}.json`)
  if (fs.existsSync(exactPath)) {
    fs.unlinkSync(exactPath)
    return NextResponse.json({ success: true, deleted: id })
  }
  const files = fs.readdirSync(DATA_DIR).filter(f => f.endsWith(".json"))
  for (const file of files) {
    try {
      const data = JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), "utf-8"))
      if (data.id === id) {
        fs.unlinkSync(path.join(DATA_DIR, file))
        return NextResponse.json({ success: true, deleted: id })
      }
    } catch { continue }
  }
  return NextResponse.json({ error: "记录不存在" }, { status: 404 })
}
