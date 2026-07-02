import { NextResponse } from "next/server"
import { getReadingNotes, getReadingStats, isDatabaseAvailable } from "@/lib/db"
import fs from "fs"
import path from "path"

const DATA_DIR = path.join(process.cwd(), "..", "personal-research-os", "data", "reading_notes")

// JSON fallback (legacy)
function getFromJSON() {
  if (!fs.existsSync(DATA_DIR)) {
    return { data: [], stats: { total: 0, thisMonth: 0, categories: {}, byDate: {} } }
  }

  const files = fs.readdirSync(DATA_DIR).filter(f =>
    f.endsWith(".json") && f !== ".gitkeep" && !f.startsWith("video-")
  )
  const records: any[] = []

  for (const file of files) {
    try {
      const content = fs.readFileSync(path.join(DATA_DIR, file), "utf-8")
      const record = JSON.parse(content)
      records.push({ ...record, _file: file })
    } catch { /* skip invalid json */ }
  }

  records.sort((a, b) => {
    const da = a._meta?.created_at || a.created_at || ""
    const db = b._meta?.created_at || b.created_at || ""
    return db.localeCompare(da)
  })

  const now = new Date()
  const thisMonth = now.getMonth()
  const thisYear = now.getFullYear()

  const stats = {
    total: records.length,
    thisMonth: records.filter(r => {
      const d = new Date(r._meta?.created_at || r.created_at)
      return d.getMonth() === thisMonth && d.getFullYear() === thisYear
    }).length,
    categories: {} as Record<string, number>,
    byDate: {} as Record<string, number>,
  }

  for (const r of records) {
    const date = (r._meta?.created_at || r.created_at || "").slice(0, 10)
    if (date) stats.byDate[date] = (stats.byDate[date] || 0) + 1
    const cat = r.category || r.type || r._meta?.type || "uncategorized"
    stats.categories[cat] = (stats.categories[cat] || 0) + 1
  }

  return { data: records, stats }
}

export async function GET() {
  // Try SQLite if available
  if (isDatabaseAvailable()) {
    const [notes, stats] = await Promise.all([getReadingNotes(), getReadingStats()])
    return NextResponse.json({ success: true, data: notes, stats })
  }

  // Fall back to JSON files
  const fallback = getFromJSON()
  return NextResponse.json({ success: true, data: fallback.data, stats: fallback.stats })
}
