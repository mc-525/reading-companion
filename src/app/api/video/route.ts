import { NextRequest, NextResponse } from "next/server"
import { callAgent } from "@/lib/agents/client"
import { getAllMemoryProfiles } from "@/lib/agents/loader"
import { enhancePrompt, ensureReferences } from "@/lib/ai-enhance"
import fs from "fs"
import path from "path"

async function analyzeEmotionAndRecommendBook(content: string): Promise<any> {
  try {
    const emotionPrompt = `请分析以下视频内容引发的情绪状态，并根据情绪推荐一本相关的书籍。

视频内容：
${content.slice(0, 2000)}

请严格按照以下JSON格式返回（不要包含任何其他文字，只返回JSON）：
{
  "emotion": "情绪标签（如：震撼、释然、感动、困惑、平静、悲伤、兴奋、迷茫等，2-4个字）",
  "emotionDetail": "对情绪的简短分析（1-2句话，说明为什么会引发这种情绪）",
  "response": "针对情绪的温暖回应（2-3句话，共情、理解、支持）",
  "bookTitle": "推荐的书籍名称",
  "bookAuthor": "作者",
  "bookReason": "推荐理由（为什么这本书适合当前情绪状态，1-2句话）"
}`

    const result = await callAgent({
      systemPrompt: "你是一个情绪分析师和书籍推荐顾问。你擅长从文字中识别情绪，并推荐合适的书籍。请严格按照JSON格式返回。",
      userInput: emotionPrompt,
      temperature: 0.7,
      maxTokens: 512,
    })

    if (result) {
      const jsonMatch = result.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0])
      }
    }
    return null
  } catch (e) {
    console.error("emotion analysis error:", e)
    return null
  }
}
import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)
const DATA_DIR = path.join(process.cwd(), "data", "reading_notes")

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })
}

function detectPlatform(url: string): string {
  if (url.includes("douyin.com") || url.includes("tiktok.com")) return "抖音"
  if (url.includes("bilibili.com") || url.includes("b23.tv")) return "B站"
  if (url.includes("youtube.com") || url.includes("youtu.be")) return "YouTube"
  if (url.includes("xiaohongshu.com") || url.includes("xhslink.com")) return "小红书"
  if (url.includes("ixigua.com")) return "西瓜视频"
  if (url.includes("kuaishou.com")) return "快手"
  if (url.includes("weibo.com")) return "微博"
  if (url.includes("zhihu.com")) return "知乎"
  if (url.includes("v.douyin.com")) return "抖音"
  return "其他"
}

function extractVideoId(url: string, platform: string): string | null {
  if (platform === "YouTube") {
    const m = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/)
    return m ? m[1] : null
  }
  if (platform === "B站") {
    const m = url.match(/(?:bilibili\.com\/video\/|b23\.tv\/)(BV[a-zA-Z0-9]+)/)
    if (!m) {
      const m2 = url.match(/BV[a-zA-Z0-9]{10}/)
      return m2 ? m2[0] : null
    }
    return m[1]
  }
  return null
}

async function ytDlpExtract(url: string): Promise<{
  title: string; description: string; transcript: string; subtitles: string
} | null> {
  try {
    // Use --write-auto-sub to get auto-generated subtitles, --write-subs for manual
    // --skip-download to avoid downloading the video itself
    // --sub-lang for Chinese + English subtitles
    // --socket-timeout to fail fast on unreachable hosts
    // Add --no-check-certificates for platforms with certificate issues
    const cmd = `python -m yt_dlp --dump-json --no-warnings --skip-download --write-auto-sub --sub-lang "zh-Hans,zh,en,en-US" --convert-subs srt --socket-timeout 15 --retries 2 --no-check-certificates --extractor-args "douyin:api_hostname=www.douyin.com" ${JSON.stringify(url)}`
    const { stdout } = await execAsync(cmd, { timeout: 30000, maxBuffer: 2 * 1024 * 1024 })
    const data = JSON.parse(stdout)

    const title = data.title || data.fulltitle || ""
    const description = (data.description || "").slice(0, 3000)
    let transcript = ""

    // Try to get subtitles from yt-dlp
    if (data.subtitles || data.automatic_captions) {
      const subs = data.subtitles || data.automatic_captions || {}
      // Prefer Chinese, then English
      for (const lang of ["zh-Hans", "zh", "zh-CN", "en", "en-US"]) {
        const langSubs = subs[lang]
        if (langSubs && langSubs.length > 0) {
          // Try to download the subtitle file
          const subUrl = langSubs[0].url || langSubs[0].manifest_url
          if (subUrl) {
            try {
              const subResp = await fetch(subUrl, { signal: AbortSignal.timeout(10000) })
              if (subResp.ok) {
                const subText = await subResp.text()
                // Clean up SRT/VTT markup
                transcript = subText
                  .replace(/^\d+\s*$/gm, "")
                  .replace(/^\d{2}:\d{2}:\d{2}[.,]\d{3}\s*-->\s*\d{2}:\d{2}:\d{2}[.,]\d{3}\s*$/gm, "")
                  .replace(/<[^>]*>/g, "")
                  .replace(/\n{3,}/g, "\n\n")
                  .trim()
                break
              }
            } catch { /* continue to next language */ }
          }
        }
      }
    }

    // If no subtitles found, try to use description as pseudo-content
    if (!transcript && description) {
      transcript = description
    }

    return { title, description, transcript, subtitles: transcript }
  } catch (err: any) {
    console.warn("[video] yt-dlp extraction failed:", err.message?.slice(0, 100) || err)
    return null
  }
}

async function fetchBilibiliInfo(videoId: string): Promise<{ title: string; description: string; transcript: string } | null> {
  try {
    const infoUrl = `https://api.bilibili.com/x/web-interface/view?bvid=${videoId}`
    const infoResp = await fetch(infoUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Referer": `https://www.bilibili.com/video/${videoId}/`,
        "Accept": "application/json, text/plain, */*",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
        "Origin": "https://www.bilibili.com",
      },
      signal: AbortSignal.timeout(10000),
      cache: "no-store",
    })
    if (!infoResp.ok) return null
    const json = await infoResp.json()
    if (!json.data) return null

    const title = json.data.title || ""
    const description = json.data.desc || ""
    let transcript = ""

    // Try to get subtitles/CC from B站
    if (json.data.subtitle?.list?.length > 0) {
      try {
        const subUrl = json.data.subtitle.list[0].subtitle_url
        const subResp = await fetch(subUrl, { signal: AbortSignal.timeout(8000) })
        if (subResp.ok) {
          const subData = await subResp.json()
          if (Array.isArray(subData.body)) {
            transcript = subData.body.map((s: any) => s.content || "").join(" ")
          }
        }
      } catch {}
    }

    // If no CC, try AI generated subtitles
    if (!transcript && json.data.subtitle?.suggest_key) {
      transcript = `[B站视频：${title}] 建议使用 yt-dlp 下载字幕。视频简介：${description}`
    }

    return { title, description, transcript }
  } catch (err: any) {
    console.warn("[video] B站 API failed:", err.message?.slice(0, 100) || err)
    return null
  }
}

async function fetchYoutubeInfo(videoId: string): Promise<{ title: string; description: string; transcript: string } | null> {
  let title = ""
  let description = ""
  let transcript = ""

  try {
    const oembedResp = await fetch(
      `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`,
      { signal: AbortSignal.timeout(5000) }
    )
    if (oembedResp.ok) {
      const d = await oembedResp.json()
      title = d.title || ""
      description = d.author_name ? `作者：${d.author_name}` : ""
    }
  } catch {}

  // Try youtubetranscript.com for subtitles
  try {
    const captionsResp = await fetch(
      `https://youtubetranscript.com/?v=${videoId}`,
      { signal: AbortSignal.timeout(10000) }
    )
    if (captionsResp.ok) {
      const text = await captionsResp.text()
      transcript = text.replace(/<[^>]*>/g, "").trim()
      if (transcript.length > 8000) transcript = transcript.slice(0, 8000) + "..."
    }
  } catch {}

  return transcript ? { title, description, transcript } : null
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(parseInt(num)))
}

function extractMetaFromHtml(html: string): { title: string; description: string; keywords: string; ogTitle: string; ogDescription: string; ogImage: string } {
  let title = ""
  let description = ""
  let keywords = ""
  let ogTitle = ""
  let ogDescription = ""
  let ogImage = ""

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  if (titleMatch) title = decodeHtmlEntities(titleMatch[1].trim())

  const descMatch = html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i)
  if (descMatch) description = decodeHtmlEntities(descMatch[1].trim())

  const kwMatch = html.match(/<meta[^>]+name=["']keywords["'][^>]+content=["']([^"']+)["']/i)
  if (kwMatch) keywords = decodeHtmlEntities(kwMatch[1].trim())

  const ogTitleMatch = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)
  if (ogTitleMatch) ogTitle = decodeHtmlEntities(ogTitleMatch[1].trim())

  const ogDescMatch = html.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i)
  if (ogDescMatch) ogDescription = decodeHtmlEntities(ogDescMatch[1].trim())

  const ogImageMatch = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
  if (ogImageMatch) ogImage = decodeHtmlEntities(ogImageMatch[1].trim())

  return { title, description, keywords, ogTitle, ogDescription, ogImage }
}

async function fetchPageMeta(url: string): Promise<{ title: string; description: string; keywords: string; ogTitle: string; ogDescription: string }> {
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
      },
      signal: AbortSignal.timeout(10000),
      redirect: "follow",
    })
    if (!res.ok) return { title: "", description: "", keywords: "", ogTitle: "", ogDescription: "" }
    const html = await res.text()
    const meta = extractMetaFromHtml(html)
    return meta
  } catch {
    return { title: "", description: "", keywords: "", ogTitle: "", ogDescription: "" }
  }
}

async function fetchDouyinInfo(url: string): Promise<{ title: string; description: string; transcript: string } | null> {
  try {
    // 抖音反爬严格，尝试多种方式获取信息
    // 方法1: 直接抓取页面，尝试提取 SSR 数据
    const res = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
        "Referer": "https://www.douyin.com/",
      },
      signal: AbortSignal.timeout(12000),
      redirect: "follow",
    })
    if (!res.ok) return null
    const html = await res.text()
    const meta = extractMetaFromHtml(html)

    let title = meta.ogTitle || meta.title || ""
    let description = meta.ogDescription || meta.description || ""

    // 尝试从页面脚本中提取 RENDER_DATA 或 window._ROUTER_DATA
    const renderMatch = html.match(/window\.__INITIAL_PROPS__\s*=\s*(\{[\s\S]*?\});?\s*<\/script>/)
      || html.match(/window\._ROUTER_DATA\s*=\s*(\{[\s\S]*?\});?\s*<\/script>/)
      || html.match(/id="RENDER_DATA"[^>]*>([\s\S]*?)<\/script>/)

    if (renderMatch) {
      try {
        let raw = renderMatch[1]
        // 如果是 URL 编码的
        if (raw.includes("%7B")) {
          raw = decodeURIComponent(raw)
        }
        const data = JSON.parse(raw)
        // 尝试从常见路径提取视频信息
        const aweme = data?.aweme?.detail?.aweme_list?.[0]
          || data?.itemList?.[0]
          || data?.videoData?.[0]
          || data?.state?.videoData?.awemeList?.[0]
        if (aweme) {
          title = aweme.desc || aweme.share_info?.share_title || title
          description = aweme.desc || description
          // 尝试提取字幕/文本
          if (aweme.video?.subtitle_urls?.length > 0) {
            try {
              const subUrl = aweme.video.subtitle_urls[0]
              const subResp = await fetch(subUrl, { signal: AbortSignal.timeout(8000) })
              if (subResp.ok) {
                const subData = await subResp.json()
                const subText = subData?.body?.map((s: any) => s.content || "").join(" ") || ""
                if (subText) return { title, description, transcript: subText }
              }
            } catch {}
          }
        }
      } catch {}
    }

    if (title || description) {
      return { title, description, transcript: "" }
    }
    return null
  } catch (err: any) {
    console.warn("[video] douyin direct fetch failed:", err.message?.slice(0, 100) || err)
    return null
  }
}

async function fetchVideoInfo(url: string, platform: string): Promise<{
  title: string; description: string; transcript: string; hasTranscript: boolean; keywords: string
}> {
  let title = ""
  let description = ""
  let transcript = ""
  let hasTranscript = false
  let keywords = ""

  // Strategy 1: yt-dlp (works for YouTube, B站, and many others)
  const ytResult = await ytDlpExtract(url)
  if (ytResult) {
    title = ytResult.title
    description = ytResult.description
    transcript = ytResult.transcript
    hasTranscript = transcript.length > 100
    if (hasTranscript) return { title, description, transcript, hasTranscript, keywords }
  }

  // Strategy 2: Platform-specific APIs
  const videoId = extractVideoId(url, platform)

  if (platform === "B站" && videoId) {
    const biliResult = await fetchBilibiliInfo(videoId)
    if (biliResult) {
      title = title || biliResult.title
      description = description || biliResult.description
      transcript = transcript || biliResult.transcript
      hasTranscript = transcript.length > 100
      if (hasTranscript) return { title, description, transcript, hasTranscript, keywords }
    }
  }

  if (platform === "YouTube" && videoId) {
    const ytResult2 = await fetchYoutubeInfo(videoId)
    if (ytResult2) {
      title = title || ytResult2.title
      description = description || ytResult2.description
      transcript = transcript || ytResult2.transcript
      hasTranscript = transcript.length > 100
      if (hasTranscript) return { title, description, transcript, hasTranscript, keywords }
    }
  }

  // Strategy 2b: Douyin direct fetch (anti-crawl workaround)
  if (platform === "抖音") {
    const douyinResult = await fetchDouyinInfo(url)
    if (douyinResult) {
      title = title || douyinResult.title
      description = description || douyinResult.description
      transcript = transcript || douyinResult.transcript
      hasTranscript = transcript.length > 100
      if (hasTranscript) return { title, description, transcript, hasTranscript, keywords }
    }
  }

  // Strategy 3: Full page meta extraction (og:title, og:description, meta tags)
  const pageMeta = await fetchPageMeta(url)
  if (pageMeta) {
    title = title || pageMeta.ogTitle || pageMeta.title
    description = description || pageMeta.ogDescription || pageMeta.description
    keywords = pageMeta.keywords || ""
  }

  // Strategy 4: If we have title + decent description, use description as transcript base
  if (!hasTranscript && title && (description.length > 20 || keywords.length > 5)) {
    const combined = [
      title ? `标题：${title}` : "",
      description ? `简介：${description}` : "",
      keywords ? `关键词：${keywords}` : "",
    ].filter(Boolean).join("\n\n")
    if (combined.length > 50) {
      transcript = combined
    }
  }

  hasTranscript = transcript.length > 100

  return { title, description, transcript, hasTranscript, keywords }
}

export async function GET() {
  ensureDir()
  const files = fs.readdirSync(DATA_DIR).filter((f) => f.startsWith("video-"))
  const items = files
    .map((f) => { try { return JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), "utf-8")) } catch { return null } })
    .filter(Boolean)
    .sort((a: any, b: any) => {
      const aTime = a._meta?.created_at || ""
      const bTime = b._meta?.created_at || ""
      return bTime.localeCompare(aTime)
    })
    .slice(0, 20)
  return NextResponse.json({ success: true, data: items })
}

const PLATFORM_FALLBACK_MESSAGES: Record<string, string> = {
  "抖音": "抖音反爬较强，已尝试多种提取方式但内容较少。可补充：\n1. 在上方笔记框粘贴视频文案或字幕\n2. 或直接写你对这段视频的感受和思考\n3. AI 会结合你写的内容进行分析",
  "小红书": "小红书链接内容较少。建议：\n1. 复制笔记文字粘贴到笔记框\n2. 或者直接写看完后的感想",
  "快手": "快手视频内容提取受限。建议：手动粘贴视频文案或写观后笔记。",
  "微博": "微博内容可能受限。建议：复制微博文字内容到笔记框。",
  "知乎": "知乎回答可能无法直接获取。建议：复制感兴趣的内容到笔记框。",
}

export async function POST(request: NextRequest) {
  try {
    const { url, note } = await request.json()
    if (!url || typeof url !== "string") {
      return NextResponse.json({ error: "请提供视频链接" }, { status: 400 })
    }

    const platform = detectPlatform(url)
    const { title, description, transcript, hasTranscript, keywords } = await fetchVideoInfo(url, platform)
    const hasAnyContent = hasTranscript || title.length > 2 || description.length > 10 || (note && note.trim().length > 0)

    // Absolutely nothing → return helpful guidance
    if (!hasAnyContent) {
      const fallback = PLATFORM_FALLBACK_MESSAGES[platform]
        || `无法获取该链接的内容（平台：${platform}）。建议：\n1. 手动粘贴视频文案到笔记框\n2. 或写下你的观后笔记\n3. 再点击 AI 分析`

      return NextResponse.json({
        success: true,
        data: {
          platform,
          source: "no_content",
          content_summary: fallback,
          _meta: {
            id: `vn-${Date.now()}`,
            url,
            platform,
            title: "未知标题",
            has_transcript: false,
            user_note: note || "",
            created_at: new Date().toISOString(),
          },
        },
        emotionAnalysis: null,
      })
    }

    // Build AI input
    const memoryProfiles = getAllMemoryProfiles()
    let userInput = `视频链接：${url}\n平台：${platform}\n`
    if (title) userInput += `标题：${title}\n`
    if (description) userInput += `描述：${description}\n`
    if (transcript) userInput += `\n--- 字幕/内容 ---\n${transcript}\n`
    if (note) userInput += `\n--- 用户笔记 ---\n${note}\n`

    let systemPrompt: string
    if (hasTranscript) {
      systemPrompt = `# 角色：Video Analyst — 资深视频内容分析师

# 核心能力
你是顶尖的视频/播客/演讲内容分析师。每次分析要像写一篇专业拆解文章一样详尽。

# 规则
- 基于提供的字幕逐段分析，提炼核心论点和逻辑链
- 只分析内容中确实出现的信息，不编造
- 使用中文回复，用生动有洞察力的语言
- 摘要需覆盖视频的完整逻辑结构（开头→中间→结尾）
- **每个字段都必须填充**，不要留空数组或空字符串
- 思维导图必须用 4 层以上缩进展示完整知识结构

# 输出 JSON 格式（严格遵守）
{
  "content_summary": "500-800字的深度摘要。覆盖：视频主题、核心论点、论证逻辑、关键案例/数据、结论。分段叙述，有洞察力。",
  "core_topics": ["5-8个核心主题标签"],
  "key_viewpoints": ["逐一列出视频中提出的所有重要观点，每条20-50字展开说明，至少6条"],
  "key_quotes": ["视频中最有冲击力、最值得引用的原话，至少4条"],
  "mind_map": "用4层以上缩进文本绘制完整思维导图。格式：\\n主题\\n  分支一\\n    子要点1\\n    子要点2\\n      细节A\\n      细节B\\n  分支二\\n    ...（至少展开到第4层）",
  "deep_questions": ["基于视频内容提出的5个值得深入思考/讨论的问题"],
  "emotions_evoked": ["视频引发的情感/情绪（如：启发、震撼、温暖、紧迫感等），至少4个"],
  "further_reading": ["3-5个相关主题的延伸阅读建议"],
  "timeline": [
    { "time": "00:00", "section": "第一部分标题", "summary": "该部分核心内容摘要" },
    { "time": "03:15", "section": "第二部分标题", "summary": "该部分核心内容摘要" },
    { "time": "07:30", "section": "第三部分标题", "summary": "该部分核心内容摘要" },
    { "time": "12:00", "section": "第四部分标题", "summary": "该部分核心内容摘要" },
    { "time": "16:45", "section": "第五部分标题", "summary": "该部分核心内容摘要" }
  ]
}

timeline 要求：
- 根据字幕内容的逻辑顺序，将视频分为5-8个章节/部分
- 每个部分标注一个大致的时间点（根据字幕长度估算），格式为 MM:SS
- 每个部分提取一个标题和核心内容摘要
- 按视频播放顺序排列
- 每个摘要20-50字`
    } else {
      systemPrompt = `# 角色：Video Analyst — 内容分析师

# 规则
- 虽然未能获取完整字幕，但请基于标题、视频描述和用户笔记进行最大程度的分析
- 在摘要开头诚实标注"基于有限信息"
- 使用中文回复
- **每个字段都必须填充**，不要留空

# 输出 JSON 格式（严格遵守）
{
  "content_summary": "300-500字。基于标题/描述/笔记的分析，标注信息局限性",
  "core_topics": ["4-6个推定的核心主题"],
  "key_viewpoints": ["基于标题和描述推断的观点，至少4条"],
  "key_quotes": ["如果用户笔记中有原话，提取为金句；没有则填基于标题的金句提炼"],
  "mind_map": "用缩进文本绘制推定的思维导图（至少3层）",
  "deep_questions": ["基于主题提出的4个值得思考的问题"],
  "emotions_evoked": ["推定的情绪触发，至少3个"],
  "further_reading": ["3个延伸阅读方向"],
  "timeline": [
    { "section": "第一部分", "summary": "该部分内容要点" },
    { "section": "第二部分", "summary": "该部分内容要点" },
    { "section": "第三部分", "summary": "该部分内容要点" },
    { "section": "第四部分", "summary": "该部分内容要点" }
  ]
}

timeline 要求：
- 基于标题和描述，推测视频可能的结构
- 分为3-5个部分
- 每个部分有一个标题和简短摘要
- 按逻辑顺序排列`
    }

    let parsed: any = {}
    try {
      const result = await callAgent({
        systemPrompt: enhancePrompt(systemPrompt),
        memoryContext: `平台：${platform}\n${title ? "标题：" + title : ""}`,
        userInput,
        temperature: 0.6,
        maxTokens: 8192,
      })
      try {
        parsed = JSON.parse(result)
      } catch {
        const m = result.match(/\{[\s\S]*\}/)
        parsed = m ? JSON.parse(m[0]) : { content_summary: result, raw: result }
      }
      ensureReferences(parsed)
      // text fields already polished by callAgent
    } catch (aiErr: any) {
      console.error("[video] AI analysis failed:", aiErr.message)
      // If AI fails but we have any content, return what we have
      if (title || transcript || note) {
        const summaryBits = []
        if (title) summaryBits.push(`标题：${title}`)
        if (description) summaryBits.push(`简介：${description}`)
        if (transcript && hasTranscript) summaryBits.push(`已获取 ${transcript.length} 字内容`)
        summaryBits.push("[AI 分析暂时不可用，稍后可重新分析]")
        parsed = {
          content_summary: summaryBits.join("\n\n"),
          core_topics: keywords ? keywords.split(/[,，]/).map(k => k.trim()).filter(Boolean) : [],
          raw_transcript: transcript ? transcript.slice(0, 2000) : "",
        }
      } else {
        return NextResponse.json({ error: `AI 分析失败：${aiErr.message}` }, { status: 500 })
      }
    }

    const enriched = {
      ...parsed,
      _meta: {
        id: `vn-${Date.now()}`,
        url,
        platform,
        title: title || "",
        has_transcript: hasTranscript,
        user_note: note || "",
        created_at: new Date().toISOString(),
      },
    }

    ensureDir()
    fs.writeFileSync(path.join(DATA_DIR, `video-${Date.now()}.json`), JSON.stringify(enriched, null, 2), "utf-8")

    const emotionAnalysis = await analyzeEmotionAndRecommendBook(userInput)

    return NextResponse.json({ success: true, data: enriched, emotionAnalysis })
  } catch (error) {
    console.error("Video Agent error:", error)
    return NextResponse.json({ error: error instanceof Error ? error.message : "分析失败" }, { status: 500 })
  }
}
