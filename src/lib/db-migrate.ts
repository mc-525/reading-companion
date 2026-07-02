/**
 * Migration: JSON files → SQLite database
 * Run via: GET /api/admin/migrate
 */

import fs from "fs"
import path from "path"
import {
  getDatabase, insertReadingNote, insertBook,
  insertEmotion, insertReflection,
} from "./db"

const PROJECT_ROOT = path.join(process.cwd(), "..", "personal-research-os", "data")

interface MigrationReport {
  reading: { found: number; migrated: number; skipped: number }
  books: { found: number; migrated: number; skipped: number }
  emotions: { found: number; migrated: number; skipped: number }
  reflections: { found: number; migrated: number; skipped: number }
  errors: string[]
}

function safeReadDir(dir: string): string[] {
  try {
    if (!fs.existsSync(dir)) return []
    return fs.readdirSync(dir).filter(f => f.endsWith(".json") && !f.startsWith("."))
  } catch { return [] }
}

function safeReadJson(filePath: string): any {
  try { return JSON.parse(fs.readFileSync(filePath, "utf-8")) } catch { return null }
}

export async function runMigration(): Promise<MigrationReport> {
  const db = await getDatabase()
  if (!db) {
    return {
      reading: { found: 0, migrated: 0, skipped: 0 },
      books: { found: 0, migrated: 0, skipped: 0 },
      emotions: { found: 0, migrated: 0, skipped: 0 },
      reflections: { found: 0, migrated: 0, skipped: 0 },
      errors: ["SQLite 不可用，无法迁移"],
    }
  }

  const report: MigrationReport = {
    reading: { found: 0, migrated: 0, skipped: 0 },
    books: { found: 0, migrated: 0, skipped: 0 },
    emotions: { found: 0, migrated: 0, skipped: 0 },
    reflections: { found: 0, migrated: 0, skipped: 0 },
    errors: [],
  }

  // 1. Reading notes
  const readingDir = path.join(PROJECT_ROOT, "reading_notes")
  const readingFiles = safeReadDir(readingDir).filter(f => !f.startsWith("video-"))
  report.reading.found = readingFiles.length

  for (const file of readingFiles) {
    try {
      const data = safeReadJson(path.join(readingDir, file))
      if (!data) { report.reading.skipped++; continue }
      await insertReadingNote(data)
      report.reading.migrated++
    } catch (e: any) {
      report.errors.push(`Reading ${file}: ${e.message}`)
      report.reading.skipped++
    }
  }

  // 2. Books
  const booksDir = path.join(PROJECT_ROOT, "books")
  const bookFiles = safeReadDir(booksDir)
  report.books.found = bookFiles.length

  for (const file of bookFiles) {
    try {
      const data = safeReadJson(path.join(booksDir, file))
      if (!data) { report.books.skipped++; continue }
      await insertBook(data)
      report.books.migrated++
    } catch (e: any) {
      report.errors.push(`Book ${file}: ${e.message}`)
      report.books.skipped++
    }
  }

  // 3. Emotions
  const emDir = path.join(PROJECT_ROOT, "emotions")
  const emFiles = safeReadDir(emDir)
  report.emotions.found = emFiles.length

  for (const file of emFiles) {
    try {
      const data = safeReadJson(path.join(emDir, file))
      if (!data) { report.emotions.skipped++; continue }
      await insertEmotion(data)
      report.emotions.migrated++
    } catch (e: any) {
      report.errors.push(`Emotion ${file}: ${e.message}`)
      report.emotions.skipped++
    }
  }

  // 4. Reflections
  const refDir = path.join(PROJECT_ROOT, "reflections")
  const refFiles = safeReadDir(refDir)
  report.reflections.found = refFiles.length

  for (const file of refFiles) {
    try {
      const data = safeReadJson(path.join(refDir, file))
      if (!data) { report.reflections.skipped++; continue }
      await insertReflection(data)
      report.reflections.migrated++
    } catch (e: any) {
      report.errors.push(`Reflection ${file}: ${e.message}`)
      report.reflections.skipped++
    }
  }

  return report
}
