import { NextRequest, NextResponse } from "next/server"
import { callAgent } from "@/lib/agents/client"
import { getAllMemoryProfiles } from "@/lib/agents/loader"
import fs from "fs"
import path from "path"
import { exec } from "child_process"
import { promisify } from "util"

const execAsync = promisify(exec)
const DATA_DIR = path.join(process.cwd(), "..", "personal-research-os", "data", "reading_notes")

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
    const cmd = `python -m yt_dlp --dump-json --no-warnings --skip-download --write-auto-sub --sub-lang "zh-Hans,zh,en,en-US" --convert-subs srt ${JSON.stringify(url)}`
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
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
        "Referer": "https://www.bilibili.com/",
      },
      signal: AbortSignal.timeout(8000),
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

async function fetchPageTitle(url: string): Promise<string> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" },
      signal: AbortSignal.timeout(8000),
    })
    const html = await res.text()
    const tMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i)
    return tMatch ? tMatch[1].trim() : ""
  } catch {
    return ""
  }
}

async function fetchVideoInfo(url: string, platform: string): Promise<{
  title: string; description: string; transcript: string; hasTranscript: boolean
}> {
  let title = ""
  let description = ""
  let transcript = ""
  let hasTranscript = false

  // Strategy 1: yt-dlp (works for YouTube, B站, and many others)
  const ytResult = await ytDlpExtract(url)
  if (ytResult) {
    title = ytResult.title
    description = ytResult.description
    transcript = ytResult.transcript
    hasTranscript = transcript.length > 100
    if (hasTranscript) return { title, description, transcript, hasTranscript }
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
      if (hasTranscript) return { title, description, transcript, hasTranscript }
    }
  }

  if (platform === "YouTube" && videoId) {
    const ytResult2 = await fetchYoutubeInfo(videoId)
    if (ytResult2) {
      title = title || ytResult2.title
      description = description || ytResult2.description
      transcript = transcript || ytResult2.transcript
      hasTranscript = transcript.length > 100
      if (hasTranscript) return { title, description, transcript, hasTranscript }
    }
  }

  // Strategy 3: Generic page title fallback
  if (!title) {
    title = await fetchPageTitle(url)
  }

  hasTranscript = transcript.length > 100

  return { title, description, transcript, hasTranscript }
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
  "抖音": "抖音视频受反爬保护，无法自动获取内容和字幕。建议：\n1. 将视频文字内容粘贴到笔记框中\n2. 或直接写观后心得\n3. 也可以尝试粘贴视频的分享文案",
  "小红书": "小红书链接无法直接获取内容。建议：\n1. 复制笔记文字粘贴到笔记框\n2. 或者直接写看完后的感想",
  "快手": "快手视频受平台限制无法自动提取。建议：手动粘贴视频文案或写观后笔记。",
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
    const { title, description, transcript, hasTranscript } = await fetchVideoInfo(url, platform)
    const hasContent = hasTranscript || (description && description.length > 50)

    // No content at all and no user note → return helpful guidance
    if (!hasContent && !note) {
      const fallback = PLATFORM_FALLBACK_MESSAGES[platform]
        || `无法获取该链接的内容（平台：${platform}）。建议：\n1. 手动粘贴视频文案到笔记框\n2. 或写下你的观后笔记\n3. 再点击 AI 分析`

      return NextResponse.json({
        success: true,
        data: {
          platform,
          title: title || undefined,
          source: "no_content",
          content_summary: fallback,
          _meta: {
            id: `vn-${Date.now()}`,
            url,
            platform,
            title: title || "未知标题",
            has_transcript: false,
            user_note: note || "",
            created_at: new Date().toISOString(),
          },
        },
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
  "further_reading": ["3-5个相关主题的延伸阅读建议"]
}`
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
  "further_reading": ["3个延伸阅读方向"]
}`
    }

    let parsed: any = {}
    try {
      const result = await callAgent({
        systemPrompt,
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
    } catch (aiErr: any) {
      console.error("[video] AI analysis failed:", aiErr.message)
      // If AI fails but we have content, return what we have
      if (hasTranscript) {
        parsed = {
          content_summary: `[AI 分析暂时不可用] 已获取到${transcript.length}字的视频内容，稍后可重新分析。`,
          core_topics: [],
          raw_transcript: transcript.slice(0, 2000),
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
    return NextResponse.json({ success: true, data: enriched })
  } catch (error) {
    console.error("Video Agent error:", error)
    return NextResponse.json({ error: error instanceof Error ? error.message : "分析失败" }, { status: 500 })
  }
}
