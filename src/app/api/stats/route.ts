import { NextResponse } from "next/server"
import fs from "fs"
import path from "path"

const DATA_DIR = path.join(process.cwd(), "..", "personal-research-os", "data", "reading_notes")

interface ReadingNote {
  _meta?: { id: string; created_at: string; source_text?: string }
  core_topics?: string[]
  emotions_evoked?: string[]
  life_themes?: string[]
  content_type?: string
  [key: string]: unknown
}

function loadAllNotes(): ReadingNote[] {
  if (!fs.existsSync(DATA_DIR)) return []
  const files = fs.readdirSync(DATA_DIR).filter((f) => f.endsWith(".json"))
  return files
    .map((f) => {
      try {
        return JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), "utf-8")) as ReadingNote
      } catch {
        return null
      }
    })
    .filter((n): n is ReadingNote => n !== null)
    .sort((a, b) => {
      const da = a._meta?.created_at || ""
      const db = b._meta?.created_at || ""
      return db.localeCompare(da) // ----
    })
}

export async function GET() {
  const notes = loadAllNotes()

  // ----
  const topicCount = new Map<string, number>()
  const emotionCount = new Map<string, number>()
  const typeCount = new Map<string, number>()

  notes.forEach((note) => {
    note.core_topics?.forEach((t) => topicCount.set(t, (topicCount.get(t) || 0) + 1))
    note.emotions_evoked?.forEach((e) => emotionCount.set(e, (emotionCount.get(e) || 0) + 1))
    if (note.content_type) {
      typeCount.set(note.content_type, (typeCount.get(note.content_type) || 0) + 1)
    }
  })

  // Streak ---- localStorage --------------
  const today = new Date().toISOString().split("T")[0]
  const todayNotes = notes.filter((n) => n._meta?.created_at?.startsWith(today))

  return NextResponse.json({
    success: true,
    data: {
      total: notes.length,
      todayCount: todayNotes.length,
      topTopics: [...topicCount.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10),
      topEmotions: [...emotionCount.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10),
      contentTypes: [...typeCount.entries()].sort((a, b) => b[1] - a[1]),
      recentNotes: notes.slice(0, 5).map((n) => ({
        id: n._meta?.id || "",
        date: n._meta?.created_at || "",
        summary: (n.content_summary as string)?.slice(0, 100) || "",
        preview: (n._meta?.source_text as string)?.slice(0, 80) || "",
        topics: n.core_topics || [],
        emotions: n.emotions_evoked || [],
      })),
    },
  })
}
