import { NextRequest, NextResponse } from "next/server"
import fs from "fs"
import path from "path"
import crypto from "crypto"

const UPLOAD_DIR = path.join(process.cwd(), "data", "exam-materials")
const MAX_FILE_SIZE = 30 * 1024 * 1024

function ensureDir() {
  if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true })
}

// 从 PDF 二进制中提取文本（基础方法）
function extractPdfText(buffer: Buffer): string {
  try {
    const text = buffer.toString("latin1")
    const parts: string[] = []

    // 提取括号内的文本（PDF 文本对象）
    const regex = /\(([^)]*)\)/g
    let match
    while ((match = regex.exec(text)) !== null) {
      let s = match[1]
      // 过滤掉纯二进制内容
      if (s.length > 1 && /[\u4e00-\u9fa5a-zA-Z]/.test(s)) {
        // 反转义 PDF 特殊字符
        s = s.replace(/\\n/g, "\n").replace(/\\r/g, "").replace(/\\\(/g, "(").replace(/\\\)/g, ")").replace(/\\\\/g, "\\")
        parts.push(s)
      }
    }

    // 也尝试提取 Tj 操作符前的文本
    const tjRegex = /\[(.*?)\]\s*TJ/gi
    while ((match = tjRegex.exec(text)) !== null) {
      const inner = match[1]
      const strParts = inner.match(/\(([^)]*)\)/g)
      if (strParts) {
        const combined = strParts.map(s => s.slice(1, -1)).join("")
        if (combined.length > 1 && /[\u4e00-\u9fa5a-zA-Z]/.test(combined)) {
          parts.push(combined)
        }
      }
    }

    let result = parts.join(" ").replace(/\s+/g, " ").trim()
    if (result.length < 50) result = ""
    return result.slice(0, 8000)
  } catch {
    return ""
  }
}

// 从 .docx 中提取文本（基础方法：搜索 XML 中的文本标签）
function extractDocxText(buffer: Buffer): string {
  try {
    const text = buffer.toString("latin1")
    const parts: string[] = []

    // .docx 是 zip，word/document.xml 中 <w:t> 标签包含文本
    const regex = /<w:t[^>]*>([^<]*)<\/w:t>/gi
    let match
    while ((match = regex.exec(text)) !== null) {
      if (match[1].trim()) parts.push(match[1])
    }

    let result = parts.join("").replace(/\s+/g, " ").trim()
    if (result.length < 20) result = ""
    return result.slice(0, 8000)
  } catch {
    return ""
  }
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get("file") as File | null

    if (!file) {
      return NextResponse.json({ error: "请选择文件" }, { status: 400 })
    }

    const fileName = file.name || "unknown"
    const ext = path.extname(fileName).toLowerCase()
    const validExts = [".pdf", ".docx", ".doc", ".txt", ".md", ".png", ".jpg", ".jpeg", ".gif", ".bmp", ".webp"]

    if (!validExts.includes(ext)) {
      return NextResponse.json({
        error: `不支持的格式：${ext}。支持 PDF、Word、TXT、图片`,
      }, { status: 400 })
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json({
        error: `文件过大（最大 30MB，当前 ${(file.size / 1024 / 1024).toFixed(1)}MB）`,
      }, { status: 400 })
    }

    ensureDir()

    const hash = crypto.randomBytes(8).toString("hex")
    const safeName = `${hash}${ext}`
    const filePath = path.join(UPLOAD_DIR, safeName)
    const buffer = Buffer.from(await file.arrayBuffer())
    fs.writeFileSync(filePath, buffer)

    // 提取文本
    let extractedText = ""
    let fileType = "unknown"

    if (ext === ".pdf") {
      fileType = "pdf"
      extractedText = extractPdfText(buffer)
    } else if (ext === ".docx") {
      fileType = "docx"
      extractedText = extractDocxText(buffer)
    } else if (ext === ".doc") {
      fileType = "doc"
      // .doc 格式较难提取，尝试简单提取
      const text = buffer.toString("utf8")
      const readable = text.replace(/[^\u4e00-\u9fa5a-zA-Z0-9\s\.\,\;\:\!\?\-\(\)\[\]\{\}]/g, " ").replace(/\s+/g, " ").trim()
      extractedText = readable.length > 100 ? readable.slice(0, 8000) : ""
    } else if (ext === ".txt" || ext === ".md") {
      fileType = ext.slice(1)
      extractedText = buffer.toString("utf8").slice(0, 8000)
    } else if ([".png", ".jpg", ".jpeg", ".gif", ".bmp", ".webp"].includes(ext)) {
      fileType = "image"
      extractedText = ""
    }

    return NextResponse.json({
      success: true,
      data: {
        fileName,
        filePath: safeName,
        fileSize: file.size,
        fileType,
        extractedText,
        hasText: extractedText.length > 50,
      },
    })
  } catch (error) {
    console.error("Exam upload error:", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "上传失败" },
      { status: 500 }
    )
  }
}
