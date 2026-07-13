/**
 * SQLite database layer for Reading and Live.
 * Uses sql.js — a pure JavaScript SQLite implementation (no native compilation needed).
 * Replaces JSON file storage with a single SQLite database file.
 */

import path from "path"
import fs from "fs"

const DB_PATH = path.join(process.cwd(), "data", "forest.db")

// ─── Lazy singleton ──────────────────────────

let _db: any = null
let _available = true
let _initPromise: Promise<any> | null = null

async function getSqlJs(): Promise<any> {
  try {
    // Use the asm.js version which doesn't need a separate .wasm file
    // This avoids ENOENT errors when process.cwd() is not the project root
    const sqlJs = require("sql.js/dist/sql-asm.js")
    return sqlJs
  } catch {
    _available = false
    return null
  }
}

export function isDatabaseAvailable(): boolean {
  try {
    require("sql.js/dist/sql-asm.js")
    return true
  } catch {
    return false
  }
}

async function initDatabase(): Promise<any> {
  if (_db) return _db
  if (_initPromise) return _initPromise

  _initPromise = (async () => {
    const initSqlJs = await getSqlJs()
    if (!initSqlJs) {
      _available = false
      return null
    }

    const SQL = await initSqlJs()

    // Load existing database or create new
    const dir = path.dirname(DB_PATH)
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })

    let db: any
    if (fs.existsSync(DB_PATH)) {
      const buffer = fs.readFileSync(DB_PATH)
      db = new SQL.Database(buffer)
    } else {
      db = new SQL.Database()
    }

    initSchema(db)
    _db = db
    _available = true
    return db
  })()

  return _initPromise
}

export async function getDatabase(): Promise<any> {
  return initDatabase()
}

// ─── Auto-save ───────────────────────────────

let _saveTimer: ReturnType<typeof setTimeout> | null = null

function scheduleSave() {
  if (_saveTimer) clearTimeout(_saveTimer)
  _saveTimer = setTimeout(() => saveDatabase(), 2000)
}

function saveDatabase() {
  if (!_db) return
  try {
    const data = _db.export()
    const buffer = Buffer.from(data)
    fs.writeFileSync(DB_PATH, buffer)
  } catch { /* silent fail — will retry next save */ }
}

// ─── Schema ──────────────────────────────────

function initSchema(db: any) {
  db.run(`
    CREATE TABLE IF NOT EXISTS reading_notes (
      id TEXT PRIMARY KEY,
      content_summary TEXT,
      author_viewpoint TEXT,
      key_logic TEXT,
      values_analysis TEXT,
      reading_observation TEXT,
      mind_map TEXT,
      emotions_evoked TEXT,
      core_topics TEXT,
      key_quotes TEXT,
      deep_questions TEXT,
      further_reading TEXT,
      source_text TEXT,
      raw_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `)
  db.run(`CREATE INDEX IF NOT EXISTS idx_rn_created ON reading_notes(created_at)`)

  db.run(`
    CREATE TABLE IF NOT EXISTS reflections (
      id TEXT PRIMARY KEY,
      content TEXT NOT NULL,
      review_type TEXT DEFAULT 'personal',
      linked_note_id TEXT,
      linked_title TEXT,
      linked_quote TEXT,
      linked_author TEXT,
      analysis TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `)
  db.run(`CREATE INDEX IF NOT EXISTS idx_ref_created ON reflections(created_at)`)

  db.run(`
    CREATE TABLE IF NOT EXISTS emotions (
      id TEXT PRIMARY KEY,
      emotion TEXT NOT NULL,
      emoji TEXT,
      intensity INTEGER DEFAULT 3,
      content TEXT,
      note TEXT,
      analysis TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `)
  db.run(`CREATE INDEX IF NOT EXISTS idx_em_created ON emotions(created_at)`)

  db.run(`
    CREATE TABLE IF NOT EXISTS books (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      author TEXT,
      notes TEXT,
      source_note_id TEXT,
      cover_url TEXT,
      status TEXT DEFAULT 'want',
      tag TEXT,
      file_path TEXT,
      file_name TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `)
  db.run(`CREATE INDEX IF NOT EXISTS idx_bk_created ON books(created_at)`)

  // Migration: add file_path and file_name columns if they don't exist
  try {
    const cols = db.exec("PRAGMA table_info(books)")
    if (cols.length && cols[0].values) {
      const colNames = cols[0].values.map((r: any[]) => r[1])
      if (!colNames.includes("file_path")) {
        db.run("ALTER TABLE books ADD COLUMN file_path TEXT")
      }
      if (!colNames.includes("file_name")) {
        db.run("ALTER TABLE books ADD COLUMN file_name TEXT")
      }
    }
  } catch { /* ignore if table doesn't exist yet */ }

  db.run(`
    CREATE TABLE IF NOT EXISTS themes (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      cover_url TEXT,
      color TEXT DEFAULT 'var(--sage)',
      item_count INTEGER DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `)

  db.run(`
    CREATE TABLE IF NOT EXISTS theme_items (
      id TEXT PRIMARY KEY,
      theme_id TEXT NOT NULL,
      type TEXT DEFAULT 'note',
      title TEXT,
      content TEXT NOT NULL,
      source_url TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (theme_id) REFERENCES themes(id) ON DELETE CASCADE
    )
  `)

  db.run(`
    CREATE TABLE IF NOT EXISTS video_analyses (
      id TEXT PRIMARY KEY,
      platform TEXT,
      url TEXT,
      title TEXT,
      content_summary TEXT,
      core_topics TEXT,
      key_viewpoints TEXT,
      key_quotes TEXT,
      mind_map TEXT,
      deep_questions TEXT,
      further_reading TEXT,
      emotions_evoked TEXT,
      user_note TEXT,
      raw_json TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `)

  saveDatabase()
}

// ─── Helpers ─────────────────────────────────

function q(val: string | null | undefined): string {
  if (!val) return "NULL"
  const escaped = val.replace(/'/g, "''")
  return `'${escaped}'`
}

function parseArray(val: string | null): string[] {
  if (!val) return []
  try { return JSON.parse(val) } catch { return [] }
}

function stringifyArray(arr: string[] | undefined | null): string {
  if (!arr || arr.length === 0) return "[]"
  return JSON.stringify(arr)
}

// ─── Reading Notes CRUD ──────────────────────

export async function insertReadingNote(data: Record<string, any>) {
  const db = await getDatabase()
  if (!db) return null

  const id = data._meta?.id || `rn-${Date.now()}`
  const created = data._meta?.created_at || new Date().toISOString()

  db.run(`
    INSERT OR REPLACE INTO reading_notes
      (id, content_summary, author_viewpoint, key_logic, values_analysis,
       reading_observation, mind_map, emotions_evoked, core_topics,
       key_quotes, deep_questions, further_reading, source_text, raw_json, created_at)
    VALUES (${q(id)}, ${q(data.content_summary)}, ${q(data.author_viewpoint)},
      ${q(data.key_logic)}, ${q(data.values_analysis)},
      ${q(data.reading_observation)}, ${q(data.mind_map)},
      ${q(stringifyArray(data.emotions_evoked))},
      ${q(stringifyArray(data.core_topics))},
      ${q(stringifyArray(data.key_quotes))},
      ${q(stringifyArray(data.deep_questions))},
      ${q(stringifyArray(data.further_reading))},
      ${q(data._meta?.source_text?.slice(0, 1000))},
      ${q(JSON.stringify(data))},
      ${q(created)})
  `)

  scheduleSave()
  return { ...data, _meta: { ...data._meta, id } }
}

export async function getReadingNotes(limit = 100) {
  const db = await getDatabase()
  if (!db) return []

  const results = db.exec(
    `SELECT * FROM reading_notes ORDER BY created_at DESC LIMIT ${limit}`
  )
  if (!results.length || !results[0].columns.length) return []

  return results[0].values.map((row: any[]) => {
    const obj: any = {}
    results[0].columns.forEach((col: string, i: number) => { obj[col] = row[i] })
    return rowToReadingNote(obj)
  })
}

export async function getReadingStats() {
  const db = await getDatabase()
  if (!db) return { total: 0, thisMonth: 0, categories: {}, byDate: {} }

  const totalResult = db.exec("SELECT COUNT(*) as c FROM reading_notes")
  const total = totalResult[0]?.values[0]?.[0] || 0

  const now = new Date()
  const startOfMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`
  const monthResult = db.exec(
    `SELECT COUNT(*) as c FROM reading_notes WHERE created_at >= '${startOfMonth}'`
  )
  const thisMonth = monthResult[0]?.values[0]?.[0] || 0

  const allDates = db.exec("SELECT created_at FROM reading_notes")
  const byDate: Record<string, number> = {}
  if (allDates.length && allDates[0].values.length) {
    for (const row of allDates[0].values) {
      const date = (row[0] || "").slice(0, 10)
      if (date) byDate[date] = (byDate[date] || 0) + 1
    }
  }

  return { total, thisMonth, categories: {} as Record<string, number>, byDate }
}

function rowToReadingNote(obj: any): Record<string, any> {
  return {
    content_summary: obj.content_summary,
    author_viewpoint: obj.author_viewpoint,
    key_logic: obj.key_logic,
    values_analysis: obj.values_analysis,
    reading_observation: obj.reading_observation,
    mind_map: obj.mind_map,
    emotions_evoked: parseArray(obj.emotions_evoked),
    core_topics: parseArray(obj.core_topics),
    key_quotes: parseArray(obj.key_quotes),
    deep_questions: parseArray(obj.deep_questions),
    further_reading: parseArray(obj.further_reading),
    _meta: {
      id: obj.id,
      created_at: obj.created_at,
      source_text: obj.source_text,
    },
  }
}

// ─── Books CRUD ──────────────────────────────

export async function insertBook(data: Record<string, any>) {
  const db = await getDatabase()
  if (!db) return null

  const id = `book-${Date.now()}`
  const created = new Date().toISOString()

  db.run(`
    INSERT INTO books (id, title, author, notes, source_note_id, cover_url, status, tag, file_path, file_name, created_at)
    VALUES (${q(id)}, ${q(data.title)}, ${q(data.author)}, ${q(data.notes)},
      ${q(data.sourceNoteId)}, ${q(data.coverUrl)}, ${q(data.status || "want")},
      ${q(data.tag)}, ${q(data.filePath || "")}, ${q(data.fileName || "")}, ${q(created)})
  `)

  scheduleSave()
  return { id, ...data, addedAt: created }
}

export async function getBooks() {
  const db = await getDatabase()
  if (!db) return []

  const results = db.exec("SELECT * FROM books ORDER BY created_at DESC")
  if (!results.length || !results[0].columns.length) return []

  const cols = results[0].columns
  return results[0].values.map((row: any[]) => {
    const obj: any = {}
    cols.forEach((c: string, i: number) => { obj[c] = row[i] })
    return {
      id: obj.id,
      title: obj.title,
      author: obj.author,
      notes: obj.notes,
      sourceNoteId: obj.source_note_id,
      coverUrl: obj.cover_url,
      status: obj.status,
      tag: obj.tag,
      filePath: obj.file_path || "",
      fileName: obj.file_name || "",
      addedAt: obj.created_at,
    }
  })
}

export async function deleteBook(id: string) {
  const db = await getDatabase()
  if (!db) return false
  db.run(`DELETE FROM books WHERE id = ${q(id)}`)
  scheduleSave()
  return true
}

// ─── Emotions CRUD ───────────────────────────

export async function insertEmotion(data: Record<string, any>) {
  const db = await getDatabase()
  if (!db) return null

  const id = data.id || `em-${Date.now()}`
  const created = data.createdAt || new Date().toISOString()

  db.run(`
    INSERT INTO emotions (id, emotion, emoji, intensity, content, note, analysis, created_at)
    VALUES (${q(id)}, ${q(data.emotion)}, ${q(data.emoji)},
      ${data.intensity || 3}, ${q(data.content)}, ${q(data.note)},
      ${q(data.analysis ? JSON.stringify(data.analysis) : null)}, ${q(created)})
  `)

  scheduleSave()
  return { id, ...data }
}

export async function getRecentEmotions(limit = 30) {
  const db = await getDatabase()
  if (!db) return []

  const results = db.exec(`SELECT * FROM emotions ORDER BY created_at DESC LIMIT ${limit}`)
  if (!results.length || !results[0].columns.length) return []

  const cols = results[0].columns
  return results[0].values.map((row: any[]) => {
    const obj: any = {}
    cols.forEach((c: string, i: number) => { obj[c] = row[i] })
    return {
      id: obj.id,
      emotion: obj.emotion,
      emoji: obj.emoji,
      intensity: obj.intensity,
      content: obj.content,
      note: obj.note,
      createdAt: obj.created_at,
    }
  })
}

// ─── Reflections CRUD ────────────────────────

export async function insertReflection(data: Record<string, any>) {
  const db = await getDatabase()
  if (!db) return null

  const id = data.id || `ref-${Date.now()}`
  const created = data.createdAt || new Date().toISOString()

  db.run(`
    INSERT INTO reflections (id, content, review_type, linked_note_id, linked_title, linked_quote, linked_author, analysis, created_at)
    VALUES (${q(id)}, ${q(data.content)}, ${q(data.reviewType || "personal")},
      ${q(data.linkedNoteId)}, ${q(data.linkedTitle)}, ${q(data.linkedQuote)},
      ${q(data.linkedAuthor)}, ${q(data.analysis)}, ${q(created)})
  `)

  scheduleSave()
  return { id, ...data }
}

export async function getReflections() {
  const db = await getDatabase()
  if (!db) return []

  const results = db.exec("SELECT * FROM reflections ORDER BY created_at DESC LIMIT 100")
  if (!results.length || !results[0].columns.length) return []

  const cols = results[0].columns
  return results[0].values.map((row: any[]) => {
    const obj: any = {}
    cols.forEach((c: string, i: number) => { obj[c] = row[i] })
    return {
      id: obj.id,
      content: obj.content,
      reviewType: obj.review_type,
      linkedNoteId: obj.linked_note_id,
      linkedTitle: obj.linked_title,
      linkedQuote: obj.linked_quote,
      linkedAuthor: obj.linked_author,
      createdAt: obj.created_at,
    }
  })
}

// ─── Generic delete ──────────────────────────

export async function deleteById(table: string, id: string): Promise<boolean> {
  const db = await getDatabase()
  if (!db) return false
  try {
    db.run(`DELETE FROM ${table} WHERE id = ${q(id)}`)
    scheduleSave()
    return true
  } catch {
    return false
  }
}

// ─── Graceful shutdown ───────────────────────

if (typeof process !== "undefined") {
  process.on("exit", () => saveDatabase())
  process.on("SIGINT", () => { saveDatabase(); process.exit() })
  process.on("SIGTERM", () => { saveDatabase(); process.exit() })
}
