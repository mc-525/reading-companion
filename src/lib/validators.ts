/**
 * Zod validation schemas for all API inputs.
 * Every POST API route must validate against its schema before processing.
 */

import { z } from "zod"

// ─── Reading ──────────────────────────────────

export const readingInputSchema = z.object({
  content: z
    .string()
    .min(1, "内容不能为空")
    .max(50000, "内容过长（最多50000字）"),
})

export type ReadingInput = z.infer<typeof readingInputSchema>

// ─── Quick Capture ────────────────────────────

export const quickCaptureSchema = z.object({
  content: z
    .string()
    .min(1, "内容不能为空")
    .max(30000, "内容过长（最多30000字）"),
})

export type QuickCaptureInput = z.infer<typeof quickCaptureSchema>

// ─── Emotion ──────────────────────────────────

export const emotionRecordSchema = z.object({
  emotion: z.string().min(1).max(20),
  emoji: z.string().max(5).optional(),
  intensity: z.number().int().min(1).max(5).optional(),
  content: z.string().max(5000).optional(),
  note: z.string().max(2000).optional(),
})

export type EmotionRecordInput = z.infer<typeof emotionRecordSchema>

export const emotionChatSchema = z.object({
  emotion: z.string().max(30),
  message: z.string().min(1).max(2000),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(3000),
      })
    )
    .max(30)
    .optional(),
})

export type EmotionChatInput = z.infer<typeof emotionChatSchema>

// ─── Reflection ───────────────────────────────

export const reflectionInputSchema = z.object({
  content: z.string().min(1).max(10000),
  reviewType: z.enum(["reading", "personal"]).optional(),
  linkedNoteId: z.string().max(100).nullable().optional(),
  linkedTitle: z.string().max(300).nullable().optional(),
  linkedQuote: z.string().max(2000).nullable().optional(),
  linkedAuthor: z.string().max(100).nullable().optional(),
})

export type ReflectionInput = z.infer<typeof reflectionInputSchema>

// ─── Bookshelf ────────────────────────────────

export const bookshelfInputSchema = z.object({
  title: z.string().min(1, "书名不能为空").max(200),
  author: z.string().max(200).optional(),
  notes: z.string().max(5000).optional(),
  sourceNoteId: z.string().max(100).nullable().optional(),
  coverUrl: z.string().url().max(500).optional().or(z.literal("")),
  status: z.enum(["want", "reading", "done"]).optional(),
  tag: z.string().max(50).optional(),
})

export type BookshelfInput = z.infer<typeof bookshelfInputSchema>

// ─── Video ────────────────────────────────────

export const videoInputSchema = z.object({
  url: z.string().url("请提供有效的链接").max(1000),
  note: z.string().max(3000).optional(),
})

export type VideoInput = z.infer<typeof videoInputSchema>

// ─── Writing ──────────────────────────────────

export const writingInputSchema = z.object({
  content: z.string().min(1).max(50000),
  action: z.enum(["continue", "expand", "summarize", "polish", "outline"]),
})

export type WritingInput = z.infer<typeof writingInputSchema>

// ─── Themes ───────────────────────────────────

export const themeInputSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  coverUrl: z.string().max(500).optional(),
  color: z.string().max(30).optional(),
})

export type ThemeInput = z.infer<typeof themeInputSchema>

export const themeItemInputSchema = z.object({
  themeId: z.string().min(1).max(100),
  type: z.enum(["quote", "note", "reflection", "reading"]),
  title: z.string().max(200).optional(),
  content: z.string().min(1).max(10000),
  sourceUrl: z.string().max(500).optional(),
})

export type ThemeItemInput = z.infer<typeof themeItemInputSchema>

// ─── Helpers ──────────────────────────────────

export class ValidationError extends Error {
  constructor(
    message: string,
    public readonly details: z.ZodError
  ) {
    super(message)
    this.name = "ValidationError"
  }
}

/**
 * Validate input and return parsed data, or throw ValidationError with user-friendly messages.
 */
export function validate<T>(schema: z.ZodSchema<T>, data: unknown): T {
  const result = schema.safeParse(data)
  if (!result.success) {
    const messages = result.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ")
    throw new ValidationError(messages, result.error)
  }
  return result.data
}
