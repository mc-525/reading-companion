import { NextRequest, NextResponse } from "next/server"

interface BookResult {
  id: string
  title: string
  author: string
  cover: string
  publisher: string
  pubdate: string
  isbn: string
  summary: string
}

// Douban API v2 search — try the public endpoint
// NOTE: Douban API may be unstable. Falls back gracefully.
async function searchDouban(query: string): Promise<BookResult[]> {
  const url = `https://api.douban.com/v2/book/search?q=${encodeURIComponent(query)}&count=10`

  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 8000)

    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "ReadingCompanion/1.0",
      },
    })
    clearTimeout(timeout)

    if (!res.ok) return []

    const data = await res.json()
    if (!data.books || !Array.isArray(data.books)) return []

    return data.books.map((book: any) => ({
      id: book.id || "",
      title: book.title || "",
      author: (book.author || []).join("、"),
      cover: book.image || book.images?.large || "",
      publisher: book.publisher || "",
      pubdate: book.pubdate || "",
      isbn: book.isbn13 || book.isbn10 || "",
      summary: (book.summary || "").slice(0, 200),
    }))
  } catch {
    return []
  }
}

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")
  if (!q || q.trim().length < 1) {
    return NextResponse.json({ success: true, results: [] })
  }

  const results = await searchDouban(q.trim())

  return NextResponse.json({
    success: true,
    results,
    source: results.length > 0 ? "douban" : "empty",
    hint: results.length === 0
      ? "豆瓣搜索暂无结果，你可以手动填写图书信息"
      : undefined,
  })
}
