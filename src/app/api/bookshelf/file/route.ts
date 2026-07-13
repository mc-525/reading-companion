import { NextRequest, NextResponse } from "next/server"
import fs from "fs"
import path from "path"

const UPLOAD_DIR = path.join(process.cwd(), "data", "books")

export async function GET(request: NextRequest) {
  const file = request.nextUrl.searchParams.get("f")
  if (!file) {
    return NextResponse.json({ error: "缺少文件名" }, { status: 400 })
  }

  // Path traversal protection
  const safeName = path.basename(file)
  const filePath = path.join(UPLOAD_DIR, safeName)

  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: "文件不存在" }, { status: 404 })
  }

  const stat = fs.statSync(filePath)
  const ext = path.extname(safeName).toLowerCase()

  const mimeTypes: Record<string, string> = {
    ".pdf": "application/pdf",
    ".epub": "application/epub+zip",
    ".mobi": "application/x-mobipocket-ebook",
    ".fb2": "application/xml",
    ".txt": "text/plain; charset=utf-8",
  }

  const buffer = fs.readFileSync(filePath)

  return new NextResponse(buffer, {
    headers: {
      "Content-Type": mimeTypes[ext] || "application/octet-stream",
      "Content-Length": String(stat.size),
      "Content-Disposition": `inline; filename="${safeName}"`,
    },
  })
}
