import { NextRequest, NextResponse } from "next/server"
import fs from "fs"
import path from "path"
import { exec } from "child_process"
import { promisify } from "util"
import { callAgent, GatewayOfflineError } from "@/lib/agents/client"
import { enhancePrompt, ensureReferences } from "@/lib/ai-enhance"

const execAsync = promisify(exec)

const BLOG_DIR = path.join(
  process.cwd(),
  "data",
  "blogs",
)

function ensureDir() {
  if (!fs.existsSync(BLOG_DIR)) fs.mkdirSync(BLOG_DIR, { recursive: true })
}

function readAllBlogs(): any[] {
  ensureDir()
  const files = fs.readdirSync(BLOG_DIR).filter((f) => f.endsWith(".json"))
  return files
    .map((f) => {
      try {
        return JSON.parse(fs.readFileSync(path.join(BLOG_DIR, f), "utf-8"))
      } catch { return null }
    })
    .filter(Boolean)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
}

function saveBlog(blog: any) {
  ensureDir()
  fs.writeFileSync(path.join(BLOG_DIR, `${blog.id}.json`), JSON.stringify(blog, null, 2), "utf-8")
}

function detectPlatform(url: string): string {
  if (url.includes("zhihu.com")) return "知乎"
  if (url.includes("weibo.com")) return "微博"
  if (url.includes("xiaohongshu.com") || url.includes("xhslink.com")) return "小红书"
  if (url.includes("douban.com")) return "豆瓣"
  if (url.includes("jianshu.com")) return "简书"
  if (url.includes("csdn.net")) return "CSDN"
  if (url.includes("juejin.cn")) return "掘金"
  if (url.includes("mp.weixin.qq.com")) return "微信公众号"
  if (url.includes("medium.com")) return "Medium"
  if (url.includes("substack.com")) return "Substack"
  return "博客"
}

async function fetchWebPage(url: string): Promise<{ title: string; content: string; success: boolean; source: string }> {
  try {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 15000)

    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
      },
      signal: controller.signal,
    })

    clearTimeout(timeoutId)

    if (!res.ok) return { title: "", content: "", success: false, source: "fetch_failed" }

    const html = await res.text()

    let title = ""
    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i)
    if (titleMatch) title = titleMatch[1].trim()

    let content = ""

    const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i)
    if (bodyMatch) {
      let bodyHtml = bodyMatch[1]

      bodyHtml = bodyHtml.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
      bodyHtml = bodyHtml.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
      bodyHtml = bodyHtml.replace(/<nav[^>]*>[\s\S]*?<\/nav>/gi, "")
      bodyHtml = bodyHtml.replace(/<header[^>]*>[\s\S]*?<\/header>/gi, "")
      bodyHtml = bodyHtml.replace(/<footer[^>]*>[\s\S]*?<\/footer>/gi, "")
      bodyHtml = bodyHtml.replace(/<aside[^>]*>[\s\S]*?<\/aside>/gi, "")

      const text = bodyHtml
        .replace(/<[^>]+>/g, " ")
        .replace(/&nbsp;/g, " ")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/\s+/g, " ")
        .trim()

      content = text.slice(0, 8000)
    }

    return { title, content, success: content.length > 200, source: "html" }
  } catch (e) {
    console.error("fetch webpage error:", e)
    return { title: "", content: "", success: false, source: "fetch_error" }
  }
}

async function ytDlpExtract(url: string): Promise<{
  title: string; content: string; success: boolean; source: string
} | null> {
  try {
    const cmd = `python -m yt_dlp --dump-json --no-warnings --skip-download --write-auto-sub --write-subs --sub-lang "zh-Hans,zh,zh-CN,en,en-US" --convert-subs srt ${JSON.stringify(url)}`
    const { stdout } = await execAsync(cmd, { timeout: 30000, maxBuffer: 2 * 1024 * 1024 })
    const data = JSON.parse(stdout)

    const title = data.title || data.fulltitle || ""
    const description = (data.description || "").slice(0, 3000)
    let transcript = ""

    if (data.subtitles || data.automatic_captions) {
      const subs = data.subtitles || data.automatic_captions || {}
      for (const lang of ["zh-Hans", "zh", "zh-CN", "en", "en-US"]) {
        const langSubs = subs[lang]
        if (langSubs && langSubs.length > 0) {
          const subUrl = langSubs[0].url || langSubs[0].manifest_url
          if (subUrl) {
            try {
              const subResp = await fetch(subUrl, { signal: AbortSignal.timeout(10000) })
              if (subResp.ok) {
                const subText = await subResp.text()
                transcript = subText
                  .replace(/^\d+\s*$/gm, "")
                  .replace(/^\d{2}:\d{2}:\d{2}[.,]\d{3}\s*-->\s*\d{2}:\d{2}:\d{2}[.,]\d{3}\s*$/gm, "")
                  .replace(/<[^>]*>/g, "")
                  .replace(/\n{3,}/g, "\n\n")
                  .trim()
                if (transcript.length > 100) break
              }
            } catch { /* continue to next language */ }
          }
        }
      }
    }

    let content = ""
    let source = "yt-dlp"
    if (transcript && transcript.length > 100) {
      content = transcript.slice(0, 8000)
      source = "subtitle"
    } else if (description && description.length > 100) {
      content = description.slice(0, 8000)
      source = "description"
    }

    return { title, content, success: content.length > 200, source }
  } catch (err: any) {
    console.warn("[blog] yt-dlp extraction failed:", err.message?.slice(0, 100) || err)
    return null
  }
}

async function fetchBlogContent(url: string, platform: string): Promise<{
  title: string; content: string; success: boolean; source: string
}> {
  let title = ""
  let content = ""
  let success = false
  let source = "none"

  const webResult = await fetchWebPage(url)
  if (webResult.success) {
    return webResult
  }
  title = webResult.title
  source = webResult.source

  const ytResult = await ytDlpExtract(url)
  if (ytResult) {
    if (ytResult.success) {
      return {
        title: ytResult.title || title,
        content: ytResult.content,
        success: true,
        source: ytResult.source,
      }
    }
    if (!title && ytResult.title) title = ytResult.title
    if (!content && ytResult.content) {
      content = ytResult.content
      success = content.length > 200
      source = ytResult.source
    }
  }

  return { title, content, success, source }
}

const PLATFORM_FALLBACK_MESSAGES: Record<string, string> = {
  "微信公众号": "微信公众号文章受反爬保护，无法直接获取内容。建议：\n1. 复制文章文字内容粘贴到笔记框中\n2. 或直接写读完的感想\n3. 也可以尝试用浏览器打开后复制全文",
  "知乎": "知乎内容可能受限。建议：\n1. 复制感兴趣的内容到笔记框\n2. 或者直接写读完的感想",
  "小红书": "小红书链接无法直接获取内容。建议：\n1. 复制笔记文字粘贴到笔记框\n2. 或者直接写看完后的感想",
  "微博": "微博内容可能受限。建议：复制微博文字内容到笔记框。",
}

export async function GET() {
  try {
    const blogs = readAllBlogs()
    return NextResponse.json({ success: true, data: blogs })
  } catch {
    return NextResponse.json({ error: "获取失败" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { url, note } = body

    if (!url?.trim()) {
      return NextResponse.json({ error: "链接不能为空" }, { status: 400 })
    }

    const platform = detectPlatform(url)
    const id = `blog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`

    const contentData = await fetchBlogContent(url, platform)
    const hasContent = contentData.success
    const pageTitle = contentData.title
    const pageContent = contentData.content
    const contentSource = contentData.source

    if (!hasContent && !note) {
      const fallback = PLATFORM_FALLBACK_MESSAGES[platform]
        || `无法获取该链接的内容（平台：${platform}）。建议：\n1. 手动复制文章内容到笔记框\n2. 或写下你的读后笔记\n3. 再点击 AI 分析`

      const fallbackBlog = {
        id,
        url: url.trim(),
        platform,
        title: pageTitle || url,
        author: "",
        note: note || "",
        content_summary: fallback,
        content_source: contentSource,
        core_topics: [],
        key_viewpoints: [],
        key_quotes: [],
        mind_map: "",
        deep_questions: [],
        further_reading: [],
        emotions_evoked: [],
        timeline: [],
        createdAt: new Date().toISOString(),
      }
      saveBlog(fallbackBlog)
      return NextResponse.json({ success: true, data: fallbackBlog })
    }

    let analysis: any = {
      platform,
      content_source: contentSource,
      content_summary: "",
      core_topics: [],
      key_viewpoints: [],
      key_quotes: [],
      mind_map: "",
      deep_questions: [],
      further_reading: [],
      emotions_evoked: [],
      timeline: [],
    }

    try {
      const hasSubtitle = contentSource === "subtitle"

      let systemPrompt: string
      if (hasSubtitle) {
        systemPrompt = `# 角色：Blog Analyst — 资深内容分析师

# 核心能力
你是顶尖的博客/视频内容分析师。每次分析要像写一篇专业拆解文章一样详尽。

# 规则
- 基于提供的字幕/内容逐段分析，提炼核心论点和逻辑链
- 只分析内容中确实出现的信息，不编造
- 使用中文回复，用生动有洞察力的语言
- 摘要需覆盖完整逻辑结构（开头→中间→结尾）
- **每个字段都必须填充**，不要留空数组或空字符串
- 思维导图必须用 4 层以上缩进展示完整知识结构

# 输出 JSON 格式（严格遵守）
{
  "title": "文章/视频标题",
  "author": "作者/UP主名（如果知道）",
  "content_summary": "500-800字的深度摘要。覆盖：主题、核心论点、论证逻辑、关键案例/数据、结论。分段叙述，有洞察力。",
  "core_topics": ["5-8个核心主题标签"],
  "key_viewpoints": ["逐一列出所有重要观点，每条20-50字展开说明，至少6条"],
  "key_quotes": ["最有冲击力、最值得引用的原话，至少4条"],
  "mind_map": "用4层以上缩进文本绘制完整思维导图。格式：\\n主题\\n  分支一\\n    子要点1\\n    子要点2\\n      细节A\\n      细节B\\n  分支二\\n    ...（至少展开到第4层）",
  "deep_questions": ["基于内容提出的5个值得深入思考/讨论的问题"],
  "emotions_evoked": ["引发的情感/情绪（如：启发、震撼、温暖、紧迫感等），至少4个"],
  "further_reading": ["3-5个相关主题的延伸阅读建议"],
  "timeline": [
    { "section": "第一部分标题", "summary": "该部分核心内容摘要" },
    { "section": "第二部分标题", "summary": "该部分核心内容摘要" },
    { "section": "第三部分标题", "summary": "该部分核心内容摘要" },
    { "section": "第四部分标题", "summary": "该部分核心内容摘要" },
    { "section": "第五部分标题", "summary": "该部分核心内容摘要" }
  ]
}

timeline 要求：
- 根据内容的逻辑顺序，分为5-8个部分/章节
- 每个部分提取一个标题和核心内容摘要
- 按出现顺序排列
- 每个摘要20-50字`
      } else {
        systemPrompt = `你是一个博客文章分析助手。请分析给定的文章内容，提取关键信息。

请返回 JSON 格式：
{
  "title": "文章标题",
  "author": "作者名（如果知道）",
  "content_summary": "300-500字的深度内容摘要",
  "core_topics": ["核心主题1", "核心主题2", "核心主题3", "核心主题4", "核心主题5"],
  "key_viewpoints": ["关键观点1", "关键观点2", "关键观点3", "关键观点4", "关键观点5", "关键观点6"],
  "key_quotes": ["金句1", "金句2", "金句3", "金句4"],
  "mind_map": "用4层以上缩进文本绘制完整思维导图",
  "deep_questions": ["值得思考的问题1", "值得思考的问题2", "值得思考的问题3", "值得思考的问题4", "值得思考的问题5"],
  "further_reading": ["延伸阅读建议1", "延伸阅读建议2", "延伸阅读建议3"],
  "emotions_evoked": ["情绪触发1", "情绪触发2", "情绪触发3", "情绪触发4"],
  "timeline": [
    { "section": "第一部分标题", "summary": "该部分核心内容摘要" },
    { "section": "第二部分标题", "summary": "该部分核心内容摘要" },
    { "section": "第三部分标题", "summary": "该部分核心内容摘要" },
    { "section": "第四部分标题", "summary": "该部分核心内容摘要" },
    { "section": "第五部分标题", "summary": "该部分核心内容摘要" }
  ]
}

timeline 要求：
- 根据文章结构，将文章分为5-8个部分/章节
- 每个部分提取一个标题和核心内容摘要
- 按文章出现顺序排列
- 每个摘要20-50字`
      }

      let userPrompt = `博客链接：${url}
平台：${platform}
内容来源：${contentSource}
用户笔记：${note || "无"}
`

      if (hasContent) {
        const sourceLabel = hasSubtitle ? "字幕内容" : "文章内容"
        userPrompt += `
已成功获取${sourceLabel}，请基于以下内容进行分析：

标题：${pageTitle || "未知"}

--- ${sourceLabel} ---
${pageContent}
--- 内容结束 ---

请仔细阅读全文，按要求输出结构化分析。`
      } else {
        userPrompt += `
未能成功抓取文章内容。请根据链接、平台信息和用户笔记进行最大程度的分析。`
      }

      const result = await callAgent({
        systemPrompt: enhancePrompt(systemPrompt),
        userInput: userPrompt,
        temperature: 0.6,
        maxTokens: 4096,
      })

      try {
        const jsonMatch = result.match(/\{[\s\S]*\}/)
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0])
          analysis = { ...analysis, ...parsed }
        }
      } catch {}

      ensureReferences(analysis)
    } catch (err) {
      if (!(err instanceof GatewayOfflineError)) throw err
    }

    const blog = {
      id,
      url: url.trim(),
      platform,
      title: analysis.title || pageTitle || url,
      author: analysis.author || "",
      note: note || "",
      ...analysis,
      createdAt: new Date().toISOString(),
    }

    saveBlog(blog)
    return NextResponse.json({ success: true, data: blog })
  } catch (err) {
    return NextResponse.json({ error: "分析失败" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const id = searchParams.get("id")

  if (!id) {
    return NextResponse.json({ error: "缺少 id" }, { status: 400 })
  }

  const filePath = path.join(BLOG_DIR, `${id}.json`)
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath)
  }

  return NextResponse.json({ success: true })
}
