"use client"

/**
 * 客户端文件内容提取工具
 *
 * 支持格式：
 * - PDF（文本型 + 扫描版）：pdfjs-dist 提取文本，扫描版自动渲染为图片用 OCR
 * - Word（.docx）：JSZip 解压读取 XML
 * - TXT/MD：直接读取
 * - 图片：Tesseract.js OCR（中英文）
 *
 * 所有处理在浏览器端完成，不依赖服务端 API，Demo 模式下也能工作。
 */

export interface ExtractResult {
  text: string
  hasText: boolean
  needsOcr: boolean
  fileType: string
  pageCount?: number
}

export interface ExtractProgress {
  stage: "reading" | "extracting" | "ocr" | "done"
  message: string
  percent?: number
}

type ProgressCallback = (progress: ExtractProgress) => void

/** 获取文件扩展名 */
function getExt(fileName: string): string {
  return fileName.split(".").pop()?.toLowerCase() || ""
}

/** 读取文件为 ArrayBuffer */
function readAsArrayBuffer(file: File | Blob): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as ArrayBuffer)
    reader.onerror = () => reject(new Error("文件读取失败"))
    reader.readAsArrayBuffer(file)
  })
}

/** 读取文件为文本 */
function readAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(new Error("文件读取失败"))
    reader.readAsText(file)
  })
}

// ─── Tesseract OCR（懒加载）────────────────────

let tesseractWorker: any = null

async function getTesseractWorker() {
  if (tesseractWorker) return tesseractWorker

  const Tesseract = await import("tesseract.js")
  tesseractWorker = await Tesseract.createWorker(["chi_sim", "eng"], 1, {
    logger: () => {},
  })
  return tesseractWorker
}

/** 对图片进行 OCR */
async function ocrImage(
  imageData: ArrayBuffer | string,
  onProgress?: (percent: number) => void
): Promise<string> {
  try {
    const worker = await getTesseractWorker()
    const { data } = await worker.recognize(imageData)
    onProgress?.(100)
    return (data?.text || "").trim()
  } catch (err) {
    console.error("[OCR] 图片识别失败:", err)
    return ""
  }
}

// ─── PDF 处理（pdfjs-dist）─────────────────────

let pdfjsLib: any = null

async function getPdfjs() {
  if (pdfjsLib) return pdfjsLib

  pdfjsLib = await import("pdfjs-dist")
  // 设置 worker 路径（使用 CDN 避免打包问题）
  const workerUrl = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl
  return pdfjsLib
}

/** 将 PDF 页面渲染为图片 dataURL */
async function renderPageToImage(pdf: any, pageNum: number): Promise<string> {
  const page = await pdf.getPage(pageNum)
  const viewport = page.getViewport({ scale: 2.0 })

  const canvas = document.createElement("canvas")
  const context = canvas.getContext("2d")!
  canvas.width = viewport.width
  canvas.height = viewport.height

  await page.render({ canvasContext: context, viewport }).promise
  return canvas.toDataURL("image/png")
}

/** 提取 PDF 文本 */
async function extractPdf(
  file: File,
  onProgress?: ProgressCallback
): Promise<ExtractResult> {
  const pdfjs = await getPdfjs()
  const arrayBuffer = await readAsArrayBuffer(file)

  const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise
  const pageCount = pdf.numPages
  let text = ""

  // 先尝试直接提取文本（保留换行和空格）
  for (let i = 1; i <= pageCount; i++) {
    const page = await pdf.getPage(i)
    const content = await page.getTextContent()
    const pageText = buildPageText(content.items)
    text += pageText + "\n\n"

    if (onProgress && i % 5 === 0) {
      onProgress({
        stage: "extracting",
        message: `正在提取第 ${i}/${pageCount} 页...`,
        percent: Math.round((i / pageCount) * 50),
      })
    }
  }

  // 如果提取到的文本太少，说明是扫描版 PDF，需要 OCR
  if (text.trim().length < 50) {
    onProgress?.({
      stage: "ocr",
      message: "检测到扫描版 PDF，正在 OCR 识别...",
      percent: 50,
    })

    text = ""
    const maxOcrPages = Math.min(pageCount, 10) // 最多 OCR 前10页
    for (let i = 1; i <= maxOcrPages; i++) {
      onProgress?.({
        stage: "ocr",
        message: `正在 OCR 第 ${i}/${maxOcrPages} 页...`,
        percent: 50 + Math.round((i / maxOcrPages) * 45),
      })

      const imageData = await renderPageToImage(pdf, i)
      const ocrText = await ocrImage(imageData)
      if (ocrText) text += ocrText + "\n\n"
    }

    return {
      text: text.trim(),
      hasText: text.trim().length > 0,
      needsOcr: true,
      fileType: "pdf",
      pageCount,
    }
  }

  onProgress?.({ stage: "done", message: "提取完成", percent: 100 })
  return {
    text: text.trim(),
    hasText: true,
    needsOcr: false,
    fileType: "pdf",
    pageCount,
  }
}

/**
 * 根据 PDF 文本项的位置信息重建文本结构
 * 保留换行、段落、合理的空格
 */
function buildPageText(items: any[]): string {
  if (!items || items.length === 0) return ""

  const lines: { y: number; text: string }[] = []
  let currentLine: { y: number; text: string } | null = null
  const LINE_THRESHOLD = 3 // 同一行的Y坐标容差（PDF单位）

  for (const item of items) {
    if (!item.str) continue

    // transform 是 6 元素矩阵 [a, b, c, d, e, f]，e/f 是 x/y 位置
    const y = item.transform ? item.transform[5] : 0
    const x = item.transform ? item.transform[4] : 0

    if (currentLine === null) {
      currentLine = { y, text: item.str }
    } else if (Math.abs(currentLine.y - y) <= LINE_THRESHOLD) {
      // 同一行：根据 x 间距决定是否加空格
      const lastItem = items[items.indexOf(item) - 1]
      if (lastItem && lastItem.transform) {
        const lastX = lastItem.transform[4] + (lastItem.width || 0)
        const gap = x - lastX
        // 间距大于2个字符宽度则加空格
        if (gap > 2 && !currentLine.text.endsWith(" ") && !item.str.startsWith(" ")) {
          currentLine.text += " "
        }
      }
      currentLine.text += item.str
    } else {
      // 新的一行
      lines.push(currentLine)
      currentLine = { y, text: item.str }
    }

    // pdfjs 的 hasEOL 标记
    if (item.hasEOL && currentLine) {
      lines.push(currentLine)
      currentLine = null
    }
  }
  if (currentLine) lines.push(currentLine)

  // 按Y坐标从上到下排序（PDF坐标系Y轴向上）
  lines.sort((a, b) => b.y - a.y)

  // 合并连续空行，识别段落
  const result: string[] = []
  let prevWasEmpty = false
  for (const line of lines) {
    const trimmed = line.text.trim()
    if (trimmed === "") {
      if (!prevWasEmpty && result.length > 0) {
        result.push("") // 段落分隔
      }
      prevWasEmpty = true
    } else {
      result.push(trimmed)
      prevWasEmpty = false
    }
  }

  return result.join("\n").trim()
}

// ─── Word（.docx）处理 ─────────────────────────

async function extractDocx(file: File): Promise<ExtractResult> {
  const JSZip = (await import("jszip")).default
  const arrayBuffer = await readAsArrayBuffer(file)
  const zip = await JSZip.loadAsync(arrayBuffer)

  // docx 的文本在 word/document.xml 中
  const docXml = await zip.file("word/document.xml")?.async("string")
  if (!docXml) {
    return { text: "", hasText: false, needsOcr: false, fileType: "docx" }
  }

  // 提取 <w:t> 标签内的文本
  const texts: string[] = []
  const regex = /<w:t[^>]*>([^<]*)<\/w:t>/gi
  let match
  while ((match = regex.exec(docXml)) !== null) {
    texts.push(match[1])
  }

  // 处理段落换行 <w:p>
  let text = docXml
  text = text.replace(/<\/w:p>/gi, "\n")
  text = text.replace(/<w:t[^>]*>([^<]*)<\/w:t>/gi, "$1")
  text = text.replace(/<[^>]+>/g, "") // 移除所有其他标签

  // 解码 XML 实体
  text = text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ")

  text = text.replace(/\n{3,}/g, "\n\n").trim()

  return {
    text,
    hasText: text.length > 0,
    needsOcr: false,
    fileType: "docx",
  }
}

// ─── 图片处理 ──────────────────────────────────

async function extractImage(
  file: File,
  onProgress?: ProgressCallback
): Promise<ExtractResult> {
  onProgress?.({ stage: "ocr", message: "正在 OCR 识别图片...", percent: 30 })

  const arrayBuffer = await readAsArrayBuffer(file)
  const text = await ocrImage(arrayBuffer, (p) => {
    onProgress?.({
      stage: "ocr",
      message: "正在识别图片文字...",
      percent: 30 + Math.round(p * 0.65),
    })
  })

  onProgress?.({ stage: "done", message: "识别完成", percent: 100 })
  return {
    text,
    hasText: text.length > 0,
    needsOcr: true,
    fileType: "image",
  }
}

// ─── 统一入口 ──────────────────────────────────

/** 提取文件内容（客户端处理） */
export async function extractFileContent(
  file: File,
  onProgress?: ProgressCallback
): Promise<ExtractResult> {
  const ext = getExt(file.name)
  onProgress?.({ stage: "reading", message: "正在读取文件...", percent: 5 })

  try {
    // PDF
    if (ext === "pdf") {
      return await extractPdf(file, onProgress)
    }

    // Word
    if (ext === "docx") {
      onProgress?.({ stage: "extracting", message: "正在解析 Word 文档...", percent: 30 })
      return await extractDocx(file)
    }

    // 旧版 .doc 格式（无法在客户端解析）
    if (ext === "doc") {
      return {
        text: "",
        hasText: false,
        needsOcr: false,
        fileType: "doc",
      }
    }

    // 图片 → OCR
    if (["png", "jpg", "jpeg", "gif", "bmp", "webp"].includes(ext)) {
      return await extractImage(file, onProgress)
    }

    // TXT / MD
    if (ext === "txt" || ext === "md") {
      onProgress?.({ stage: "extracting", message: "正在读取文本...", percent: 50 })
      const text = await readAsText(file)
      onProgress?.({ stage: "done", message: "读取完成", percent: 100 })
      return { text, hasText: text.length > 0, needsOcr: false, fileType: ext }
    }

    // 未知格式
    return { text: "", hasText: false, needsOcr: false, fileType: ext }
  } catch (err) {
    console.error("[文件提取] 失败:", err)
    return {
      text: "",
      hasText: false,
      needsOcr: false,
      fileType: ext,
    }
  }
}
