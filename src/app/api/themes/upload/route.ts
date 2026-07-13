import { NextRequest, NextResponse } from "next/server"
import fs from "fs"
import path from "path"
import crypto from "crypto"

const UPLOAD_DIR = path.join(process.cwd(), "data", "theme-covers")
const MAX_FILE_SIZE = 5 * 1024 * 1024

function ensureDir() {
  if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true })
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get("file") as File | null

    if (!file) {
      return NextResponse.json({ error: "请选择文件" }, { status: 400 })
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: "图片过大（最大 5MB）" }, { status: 400 })
    }

    const validTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"]
    const ext = path.extname(file.name).toLowerCase()
    if (!validTypes.includes(file.type) && ![".jpg", ".jpeg", ".png", ".webp", ".gif"].includes(ext)) {
      return NextResponse.json({ error: "仅支持 JPG/PNG/WebP/GIF 格式" }, { status: 400 })
    }

    ensureDir()
    const hash = crypto.randomBytes(8).toString("hex")
    const safeName = `${hash}${ext}`
    const filePath = path.join(UPLOAD_DIR, safeName)

    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)
    fs.writeFileSync(filePath, buffer)

    return NextResponse.json({
      success: true,
      data: { coverUrl: `/api/themes/cover?f=${safeName}` },
    })
  } catch (error) {
    console.error("Theme cover upload error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "上传失败" },
      { status: 500 }
    )
  }
}
