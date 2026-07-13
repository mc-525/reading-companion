import { NextRequest, NextResponse } from "next/server"
import fs from "fs"
import path from "path"
import JSZip from "jszip"

const UPLOAD_DIR = path.join(process.cwd(), "data", "books")

interface ExtractedPage {
  page: number
  text: string
}

interface ExtractionResult {
  pages: ExtractedPage[]
  totalPages: number
  totalChars: number
  preview: string
}

function parseTxtChapters(text: string): string[] {
  const chapterPatterns = [
    /^第[一二三四五六七八九十百千万零\d]+[章节部卷篇][\s、．\.：:].{0,40}$/,
    /^Chapter\s+\d+/i,
    /^[\d]+[\.、]\s+.{0,50}$/,
  ]
  const lines = text.split(/\r?\n/)
  const chapters: string[] = []
  let currentChapter: string[] = []
  
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed) continue
    
    let isNewChapter = false
    for (const pattern of chapterPatterns) {
      if (pattern.test(trimmed)) {
        isNewChapter = true
        break
      }
    }
    
    if (isNewChapter && currentChapter.length > 0) {
      chapters.push(currentChapter.join("\n"))
      currentChapter = []
    }
    currentChapter.push(line)
  }
  
  if (currentChapter.length > 0) {
    chapters.push(currentChapter.join("\n"))
  }
  
  return chapters.length > 0 ? chapters : [text]
}

async function extractEpubText(filePath: string): Promise<ExtractionResult> {
  try {
    const buffer = fs.readFileSync(filePath)
    const zip = await JSZip.loadAsync(buffer)
    
    const containerFile = zip.file("META-INF/container.xml")
    if (!containerFile) {
      return { pages: [], totalPages: 0, totalChars: 0, preview: "" }
    }
    
    const containerXml = await containerFile.async("string")
    const opfPathMatch = containerXml.match(/full-path="([^"]+)"/)
    if (!opfPathMatch) {
      return { pages: [], totalPages: 0, totalChars: 0, preview: "" }
    }
    
    const opfPath = opfPathMatch[1]
    const opfDir = opfPath.includes("/") ? opfPath.slice(0, opfPath.lastIndexOf("/") + 1) : ""
    const opfFile = zip.file(opfPath)
    if (!opfFile) {
      return { pages: [], totalPages: 0, totalChars: 0, preview: "" }
    }
    
    const opfXml = await opfFile.async("string")
    const hrefMatches = opfXml.match(/<item[^>]+href="([^"]+)"[^>]+media-type="application\/xhtml\+xml"/gi) ||
                        opfXml.match(/<item[^>]+href="([^"]+)"/gi) || []
    
    const htmlPaths: string[] = []
    for (const match of hrefMatches) {
      const hrefMatch = match.match(/href="([^"]+)"/)
      if (hrefMatch) {
        htmlPaths.push(path.join(opfDir, hrefMatch[1]))
      }
    }
    
    const pages: ExtractedPage[] = []
    let fullText = ""
    let pageNum = 1
    
    for (const htmlPath of htmlPaths) {
      const htmlFile = zip.file(htmlPath)
      if (!htmlFile) continue
      
      const html = await htmlFile.async("string")
      const text = html
        .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
        .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
        .replace(/<[^>]+>/g, "")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/\s+/g, " ")
        .trim()
      
      if (text && text.length > 20) {
        pages.push({ page: pageNum++, text })
        fullText += text + "\n\n"
      }
    }
    
    const preview = fullText.slice(0, 500).trim()
    
    return {
      pages,
      totalPages: pages.length,
      totalChars: fullText.length,
      preview,
    }
  } catch {
    return { pages: [], totalPages: 0, totalChars: 0, preview: "" }
  }
}

function extractTxtText(filePath: string): ExtractionResult {
  try {
    const text = fs.readFileSync(filePath, "utf-8")
    const chapters = parseTxtChapters(text)
    
    const pages: ExtractedPage[] = chapters.map((chapter, index) => ({
      page: index + 1,
      text: chapter.trim(),
    }))
    
    const fullText = chapters.join("\n\n")
    const preview = fullText.slice(0, 500).trim()
    
    return {
      pages,
      totalPages: pages.length,
      totalChars: fullText.length,
      preview,
    }
  } catch {
    return { pages: [], totalPages: 0, totalChars: 0, preview: "" }
  }
}

/* eslint-disable @typescript-eslint/no-explicit-any -- pdf2json 的运行时数据结构是动态的，用 any 简化处理 */

/**
 * 使用 pdf2json 提取 PDF 文本内容（按页）。
 * pdf2json 是纯 JS 实现，不依赖 worker，在 Turbopack 下可正常工作。
 *
 * 注意：pdf2json v4 的 loadPDF 不会等待解析完成，
 * 必须监听 pdfParser_dataReady 事件才能拿到完整数据。
 *
 * Texts[].R[].T 字段是 URL 编码的文本，需要 decodeURIComponent 解码。
 * 同一页内按 y 坐标聚合形成行，y 接近的 Text 视为同一行。
 */
function extractPdfText(filePath: string): Promise<ExtractionResult> {
  return new Promise(async (resolve, reject) => {
    let pdfParser: any
    try {
      // 动态导入避免在构建时被静态分析
      // pdf2json 的 ESM 模块只导出 default
      const { default: PDFParser } = await import("pdf2json")
      pdfParser = new PDFParser(null, true)
    } catch (e) {
      reject(e)
      return
    }

    let settled = false

    pdfParser.on("pdfParser_dataError", (err: any) => {
      if (settled) return
      settled = true
      try { pdfParser.destroy() } catch {}
      reject(err.parserError || err)
    })

    pdfParser.on("pdfParser_dataReady", (data: any) => {
      if (settled) return
      settled = true
      try {
        if (!data || !Array.isArray(data.Pages)) {
          resolve({ pages: [], totalPages: 0, totalChars: 0, preview: "" })
          return
        }

        const pages: ExtractedPage[] = []
        let fullText = ""

        data.Pages.forEach((page: any, index: number) => {
          const pageNum = index + 1
          const texts: Array<{ x: number; y: number; text: string }> = []

          ;(page.Texts || []).forEach((t: any) => {
            const runs = (t.R || []).map((r: any) => {
              try {
                return decodeURIComponent(r.T || "")
              } catch {
                return r.T || ""
              }
            })
            const text = runs.join("")
            if (text) {
              texts.push({ x: t.x, y: t.y, text })
            }
          })

          // 按 y 坐标分行（y 接近的视为同一行），同一行内按 x 排序
          texts.sort((a, b) => a.y - b.y || a.x - b.x)
          const lines: string[] = []
          let currentLine: string[] = []
          let lastY: number | null = null
          const LINE_THRESHOLD = 2 // y 差小于此值视为同一行

          for (const t of texts) {
            if (lastY === null || Math.abs(t.y - lastY) <= LINE_THRESHOLD) {
              currentLine.push(t.text)
            } else {
              if (currentLine.length) lines.push(currentLine.join(""))
              currentLine = [t.text]
            }
            lastY = t.y
          }
          if (currentLine.length) lines.push(currentLine.join(""))

          const pageText = lines.join("\n").trim()
          if (pageText) {
            pages.push({ page: pageNum, text: pageText })
            fullText += pageText + "\n\n"
          }
        })

        const preview = fullText.slice(0, 500).replace(/\s+/g, " ").trim()

        resolve({
          pages,
          totalPages: data.Pages.length,
          totalChars: fullText.length,
          preview,
        })
      } catch (e) {
        reject(e)
      } finally {
        try { pdfParser.destroy() } catch {}
      }
    })

    pdfParser.loadPDF(filePath, 0)
  })
}

export async function GET(request: NextRequest) {
  const file = request.nextUrl.searchParams.get("f")
  const bookId = request.nextUrl.searchParams.get("bookId")

  if (!file) {
    return NextResponse.json({ error: "缺少文件名 f" }, { status: 400 })
  }

  const safeName = path.basename(file)
  const filePath = path.join(UPLOAD_DIR, safeName)

  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: "文件不存在" }, { status: 404 })
  }

  const ext = path.extname(safeName).toLowerCase()

  try {
    let result: ExtractionResult
    if (ext === ".pdf") {
      result = await extractPdfText(filePath)
    } else if (ext === ".epub") {
      result = await extractEpubText(filePath)
    } else if (ext === ".txt") {
      result = extractTxtText(filePath)
    } else {
      return NextResponse.json({
        success: true,
        data: {
          pages: [],
          totalPages: 0,
          totalChars: 0,
          preview: "",
          note: `不支持的文件格式：${ext}`,
        } as ExtractionResult & { note: string },
      })
    }
    return NextResponse.json({ success: true, data: result, bookId })
  } catch (error) {
    console.error("[extract-text] 文本提取失败:", error)
    return NextResponse.json({
      error: error instanceof Error ? error.message : "文本提取失败",
    }, { status: 500 })
  }
}

export const revalidate = 3600
