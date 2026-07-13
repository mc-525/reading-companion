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

async function searchDouban(query: string): Promise<BookResult[]> {
  try {
    const url = `https://search.douban.com/book/subject_search?search_text=${encodeURIComponent(query)}&cat=1001`
    
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 8000)
    
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "application/json",
        "Referer": "https://search.douban.com/",
      },
    })
    clearTimeout(timeout)
    
    if (!res.ok) return []
    
    const html = await res.text()
    const match = html.match(/window\.__INITIAL_STATE__\s*=\s*({[\s\S]*?});/)
    if (!match) return []
    
    let data: any
    try {
      data = JSON.parse(match[1])
    } catch {
      return []
    }
    
    const items = data?.payload?.items || []
    if (!Array.isArray(items)) return []
    
    return items.map((item: any) => ({
      id: item.id || "",
      title: item.title || "",
      author: (item.author_name || []).join("、"),
      cover: item.cover || "",
      publisher: item.publisher || "",
      pubdate: item.pubdate || "",
      isbn: item.isbn13 || "",
      summary: item.summary || "",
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
