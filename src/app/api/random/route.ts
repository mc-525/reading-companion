import { NextResponse } from "next/server"
import fs from "fs"
import path from "path"

const DATA_DIR = path.join(process.cwd(), "..", "personal-research-os", "data", "reading_notes")

export async function GET() {
  if (!fs.existsSync(DATA_DIR)) {
    return NextResponse.json({ success: true, data: null, note: "暂无记录" })
  }

  const files = fs.readdirSync(DATA_DIR).filter((f) => f.endsWith(".json") && !f.startsWith("video-"))
  if (files.length === 0) {
    return NextResponse.json({ success: true, data: null, note: "暂无记录" })
  }

  const randomFile = files[Math.floor(Math.random() * files.length)]
  try {
    const content = JSON.parse(fs.readFileSync(path.join(DATA_DIR, randomFile), "utf-8"))
    return NextResponse.json({
      success: true,
      data: {
        summary: content.content_summary || "",
        topics: content.core_topics || [],
        author_viewpoint: content.author_viewpoint?.slice(0, 200) || "",
        deep_questions: content.deep_questions || [],
        date: content._meta?.created_at || "",
        content_type: content.content_type || "",
      },
    })
  } catch {
    return NextResponse.json({ success: true, data: null, note: "读取失败" })
  }
}
