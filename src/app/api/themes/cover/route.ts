import { NextRequest, NextResponse } from "next/server"
import fs from "fs"
import path from "path"

const UPLOAD_DIR = path.join(process.cwd(), "data", "theme-covers")

export async function GET(request: NextRequest) {
  const file = request.nextUrl.searchParams.get("f")
  if (!file) {
    return NextResponse.json({ error: "缺少文件名" }, { status: 400 })
  }

  const safeName = path.basename(file)
  const filePath = path.join(UPLOAD_DIR, safeName)

  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: "文件不存在" }, { status: 404 })
  }

  const ext = path.extname(safeName).toLowerCase()
  const mimeTypes: Record<string, string> = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".gif": "image/gif",
  }

  const buffer = fs.readFileSync(filePath)
  return new NextResponse(buffer, {
    headers: {
      "Content-Type": mimeTypes[ext] || "application/octet-stream",
      "Cache-Control": "public, max-age=31536000",
    },
  })
}
