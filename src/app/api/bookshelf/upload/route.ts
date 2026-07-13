import { NextRequest, NextResponse } from "next/server"
import fs from "fs"
import path from "path"
import crypto from "crypto"
import JSZip from "jszip"

const UPLOAD_DIR = path.join(process.cwd(), "data", "books")
const MAX_FILE_SIZE = 50 * 1024 * 1024 // 50MB

function ensureUploadDir() {
  if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true })
}

function parseFileName(fileName: string): { title: string; author: string } {
  const base = fileName.replace(/\.[^.]+$/, "")
  const patterns = [
    /^(.+?)[\s\-—_]+(.+)$/,
    /^【(.+?)】(.+)$/,
    /^《(.+?)》(.+)$/,
    /^(.+?)《(.+?)》$/,
  ]
  for (const p of patterns) {
    const m = base.match(p)
    if (m) {
      const a = m[1].trim()
      const b = m[2].trim()
      if (a.length > 0 && b.length > 0) {
        return { title: b, author: a }
      }
    }
  }
  return { title: base, author: "" }
}

async function extractEpubMetadata(arrayBuffer: ArrayBuffer): Promise<{ title: string; author: string }> {
  try {
    const zip = await JSZip.loadAsync(arrayBuffer)
    const containerFile = zip.file("META-INF/container.xml")
    if (!containerFile) return { title: "", author: "" }

    const containerXml = await containerFile.async("string")
    const opfPathMatch = containerXml.match(/full-path="([^"]+)"/)
    if (!opfPathMatch) return { title: "", author: "" }

    const opfPath = opfPathMatch[1]
    const opfFile = zip.file(opfPath)
    if (!opfFile) return { title: "", author: "" }

    const opfXml = await opfFile.async("string")

    let title = ""
    let author = ""

    const titleMatch = opfXml.match(/<dc:title[^>]*>([^<]+)<\/dc:title>/i)
    if (titleMatch) title = titleMatch[1].trim()

    const creatorMatch = opfXml.match(/<dc:creator[^>]*>([^<]+)<\/dc:creator>/i)
    if (creatorMatch) author = creatorMatch[1].trim()

    return { title, author }
  } catch {
    return { title: "", author: "" }
  }
}

async function extractPdfMetadata(arrayBuffer: ArrayBuffer): Promise<{ title: string; author: string }> {
  try {
    const buffer = Buffer.from(arrayBuffer)
    const text = buffer.toString("latin1", 0, Math.min(20000, buffer.length))

    let title = ""
    let author = ""

    const titleMatch = text.match(/\/Title\s*\(([^)]+)\)/)
    if (titleMatch) title = titleMatch[1].replace(/\\\d{3}/g, "").trim()

    const authorMatch = text.match(/\/Author\s*\(([^)]+)\)/)
    if (authorMatch) author = authorMatch[1].replace(/\\\d{3}/g, "").trim()

    return { title, author }
  } catch {
    return { title: "", author: "" }
  }
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get("file") as File | null
    const bookId = (formData.get("bookId") as string) || null

    if (!file) {
      return NextResponse.json({ error: "请选择文件" }, { status: 400 })
    }

    const validTypes = [
      "application/pdf",
      "application/epub+zip",
      "application/x-fictionbook+xml",
      "text/plain",
      "text/x-tex",
    ]
    const fileName = file.name || "unknown"
    const ext = path.extname(fileName).toLowerCase()

    if (!validTypes.includes(file.type) && ![".pdf", ".epub", ".mobi", ".fb2", ".txt"].includes(ext)) {
      return NextResponse.json({
        error: `不支持的文件格式：${ext}。支持 PDF、EPUB、TXT`,
      }, { status: 400 })
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({
        error: `文件过大（最大 50MB，当前 ${(file.size / 1024 / 1024).toFixed(1)}MB）`,
      }, { status: 400 })
    }

    ensureUploadDir()

    const hash = crypto.randomBytes(8).toString("hex")
    const safeName = `${hash}${ext}`
    const filePath = path.join(UPLOAD_DIR, safeName)

    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)
    fs.writeFileSync(filePath, buffer)

    let title = ""
    let author = ""

    if (ext === ".epub") {
      const meta = await extractEpubMetadata(arrayBuffer)
      title = meta.title
      author = meta.author
    } else if (ext === ".pdf") {
      const meta = await extractPdfMetadata(arrayBuffer)
      title = meta.title
      author = meta.author
    }

    if (!title) {
      const fromName = parseFileName(fileName)
      title = fromName.title
      if (!author) author = fromName.author
    }

    return NextResponse.json({
      success: true,
      data: {
        fileName: file.name,
        filePath: safeName,
        fileSize: file.size,
        fileType: file.type || ext,
        bookId,
        extractedTitle: title,
        extractedAuthor: author,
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
