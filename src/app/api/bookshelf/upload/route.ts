import { NextRequest, NextResponse } from "next/server"
import fs from "fs"
import path from "path"
import crypto from "crypto"

const UPLOAD_DIR = path.join(process.cwd(), "data", "books")
const MAX_FILE_SIZE = 50 * 1024 * 1024 // 50MB

function ensureUploadDir() {
  if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true })
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get("file") as File | null
    const bookId = (formData.get("bookId") as string) || null

    if (!file) {
      return NextResponse.json({ error: "请选择文件" }, { status: 400 })
    }

    // Validate file type
    const validTypes = [
      "application/pdf",
      "application/epub+zip",
      "application/x-fictionbook+xml",
    ]
    const fileName = file.name || "unknown"
    const ext = path.extname(fileName).toLowerCase()

    if (!validTypes.includes(file.type) && ![".pdf", ".epub", ".mobi", ".fb2"].includes(ext)) {
      return NextResponse.json({
        error: `不支持的文件格式：${ext}。支持 PDF、EPUB、MOBI`,
      }, { status: 400 })
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({
        error: `文件过大（最大 50MB，当前 ${(file.size / 1024 / 1024).toFixed(1)}MB）`,
      }, { status: 400 })
    }

    ensureUploadDir()

    // Generate safe filename
    const hash = crypto.randomBytes(8).toString("hex")
    const safeName = `${hash}${ext}`
    const filePath = path.join(UPLOAD_DIR, safeName)

    // Write file
    const buffer = Buffer.from(await file.arrayBuffer())
    fs.writeFileSync(filePath, buffer)

    return NextResponse.json({
      success: true,
      data: {
        fileName: file.name,
        filePath: safeName,
        fileSize: file.size,
        fileType: file.type || ext,
        bookId,
      },
    })
  } catch (error) {
    console.error("Upload error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "上传失败" },
      { status: 500 }
    )
  }
}
