"use client"

import { useEffect, useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import PdfReader from "@/components/pdf-reader"
import BookReader from "@/components/book-reader"
import {
  Library, BookOpen, Plus, Loader2, Check, Search, Trash2, Bookmark,
  Upload, FileText, BookMarked,
} from "lucide-react"

interface Book {
  id: string; title: string; author: string; notes: string
  sourceNoteId: string | null; coverUrl: string; addedAt: string
  status: string; tag: string
  filePath?: string; fileName?: string
}

interface SearchResult {
  id: string; title: string; author: string; cover: string
  publisher: string; pubdate: string; isbn: string; summary: string
}

const statusMap: Record<string, { label: string; color: string }> = {
  reading: { label: "在读", color: "bg-[var(--sienna-light)] text-[var(--sienna-dark)]" },
  done: { label: "读完", color: "bg-[var(--slate-light)] text-[var(--slate)]" },
  want: { label: "想读", color: "bg-[var(--lavender-light)] text-[var(--lavender)]" },
}

export default function BookshelfPage() {
  const [books, setBooks] = useState<Book[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [formData, setFormData] = useState({ title: "", author: "", notes: "" })
  const [saving, setSaving] = useState(false)
  const [savedId, setSavedId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadedFile, setUploadedFile] = useState<{ filePath: string; fileName: string } | null>(null)
  const [dragOver, setDragOver] = useState(false)
  const [classifying, setClassifying] = useState(false)
  const [classifiedTheme, setClassifiedTheme] = useState<{ name: string; isNew: boolean } | null>(null)
  const [readingBook, setReadingBook] = useState<Book | null>(null)
  const [readingBookFormat, setReadingBookFormat] = useState<"pdf" | "txt" | "epub">("pdf")
  const [error, setError] = useState("")

  const getBookFormat = (book: Book): "pdf" | "txt" | "epub" => {
    if (!book.filePath) return "pdf"
    const ext = book.filePath.split(".").pop()?.toLowerCase()
    if (ext === "epub") return "epub"
    if (ext === "txt") return "txt"
    return "pdf"
  }

  const openBook = (book: Book) => {
    setReadingBook(book)
    setReadingBookFormat(getBookFormat(book))
  }

  // Search state
  const [searchQuery, setSearchQuery] = useState("")
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [searching, setSearching] = useState(false)
  const [showSearch, setShowSearch] = useState(false)

  const uploadFile = async (file: File) => {
    setUploading(true)
    try {
      const form = new FormData()
      form.append("file", file)
      const res = await fetch("/api/bookshelf/upload", { method: "POST", body: form })
      const data = await res.json()
      if (data.success) {
        setUploadedFile({ filePath: data.data.filePath, fileName: data.data.fileName })
        if (data.data.extractedTitle && !formData.title) {
          setFormData(prev => ({
            ...prev,
            title: data.data.extractedTitle,
            author: data.data.extractedAuthor || prev.author,
          }))
        }
      }
    } catch {} finally {
      setUploading(false)
    }
  }

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    await uploadFile(file)
    e.target.value = ""
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragOver(false)
    if (uploading) return
    const file = e.dataTransfer.files?.[0]
    if (file) uploadFile(file)
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!uploading) setDragOver(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragOver(false)
  }

  const handleDelete = async (id: string) => {
    if (!confirm("确定要删除这本书吗？此操作不可撤销。")) return
    setDeleting(id)
    try {
      const res = await fetch(`/api/bookshelf?id=${id}`, { method: "DELETE" })
      const json = await res.json()
      if (json.success) setBooks(prev => prev.filter(b => b.id !== id))
    } catch {} finally { setDeleting(null) }
  }

  useEffect(() => {
    fetch("/api/bookshelf")
      .then(r => r.json())
      .then(d => { if (d.success) setBooks(d.data) })
      .finally(() => setLoading(false))
  }, [])

  // Debounced search
  useEffect(() => {
    if (!searchQuery.trim() || searchQuery.trim().length < 2) {
      setSearchResults([])
      return
    }
    const timer = setTimeout(async () => {
      setSearching(true)
      try {
        const res = await fetch(`/api/bookshelf/search?q=${encodeURIComponent(searchQuery.trim())}`)
        const data = await res.json()
        if (data.success) setSearchResults(data.results || [])
      } catch {} finally { setSearching(false) }
    }, 500)
    return () => clearTimeout(timer)
  }, [searchQuery])

  const handleAdd = async () => {
    if (!formData.title.trim()) return
    setSaving(true)
    setClassifying(true)
    setClassifiedTheme(null)
    setError("")
    try {
      const res = await fetch("/api/bookshelf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formData,
          filePath: uploadedFile?.filePath || "",
          fileName: uploadedFile?.fileName || "",
        }),
      })
      const d = await res.json()
      if (!res.ok || !d.success) {
        setError(d.error || "添加失败，请重试")
        return
      }
      setBooks([d.data, ...books])
      setSavedId(d.data.id)

      try {
        const classifyRes = await fetch("/api/theme-classify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: formData.title,
            author: formData.author,
            description: formData.notes,
            type: "reading",
            content: formData.notes,
          }),
        })
        const classifyData = await classifyRes.json()
        if (classifyData.success) {
          setClassifiedTheme({
            name: classifyData.theme.name,
            isNew: classifyData.isNewTheme,
          })
        }
      } catch {}

      setShowForm(false)
      setFormData({ title: "", author: "", notes: "" })
      setUploadedFile(null)
      setTimeout(() => {
        setSavedId(null)
        setClassifiedTheme(null)
      }, 3500)
    } catch (err: any) {
      setError(err.message || "网络错误，请重试")
    } finally {
      setSaving(false)
      setClassifying(false)
    }
  }

  const selectSearchResult = (item: SearchResult) => {
    setFormData({
      title: item.title,
      author: item.author,
      notes: item.summary ? `【简介】${item.summary}\n【出版】${item.publisher} ${item.pubdate}` : "",
    })
    setSearchQuery("")
    setSearchResults([])
    setShowSearch(false)
    setShowForm(true)
  }

  return (
    <div className="min-h-screen p-8" style={{ background: "var(--bg-page)" }}>
      <div className="mb-8">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <Library className="h-6 w-6" style={{ color: "var(--sienna-dark)" }} />
            <div>
              <h1 className="text-2xl font-bold" style={{ color: "var(--text)" }}>我的书架</h1>
              <p className="text-sm" style={{ color: "var(--text-muted)" }}>
                {books.length > 0 ? `${books.length} 本书在书架上` : "收藏你读过的、正在读的、想读的书"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Search */}
            <div className="relative">
              <button
                onClick={() => setShowSearch(s => !s)}
                className="flex items-center gap-2 rounded-xl px-4 py-2 text-sm border transition-colors"
                style={{
                  borderColor: "var(--border)",
                  color: "var(--text-muted)",
                  background: "var(--bg-card)",
                }}
              >
                <Search className="h-4 w-4" />
                搜索图书
              </button>

              {showSearch && (
                <div
                  className="absolute right-0 top-12 w-80 rounded-2xl shadow-2xl overflow-hidden z-30 animate-in fade-in slide-in-from-top-2 duration-200"
                  style={{ background: "var(--bg-card)", border: "1px solid var(--sienna-light)" }}
                >
                  <div className="p-3">
                    <input
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      placeholder="输入书名或作者..."
                      autoFocus
                      className="w-full rounded-xl border px-3 py-2 text-sm outline-none"
                      style={{
                        borderColor: "var(--border-light)",
                        background: "var(--bg-soft)",
                        color: "var(--text)",
                      }}
                    />
                  </div>

                  {searching && (
                    <div className="flex items-center justify-center py-6">
                      <Loader2 className="h-4 w-4 animate-spin" style={{ color: "var(--sienna)" }} />
                    </div>
                  )}

                  {!searching && searchResults.length > 0 && (
                    <div className="max-h-80 overflow-y-auto divide-y" style={{ borderColor: "var(--border-light)" }}>
                      {searchResults.map(item => (
                        <button
                          key={item.id}
                          onClick={() => selectSearchResult(item)}
                          className="w-full text-left p-3 hover:bg-[var(--bg-soft)] transition-colors flex gap-3"
                        >
                          <div
                            className="h-16 w-12 shrink-0 rounded-lg flex items-center justify-center text-xs"
                            style={{ background: "var(--sienna-light)", color: "var(--sienna-dark)" }}
                          >
                            {item.cover ? (
                              <img src={item.cover} alt="" className="h-full w-full object-cover rounded-lg" />
                            ) : (
                              <Bookmark className="h-5 w-5" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium truncate" style={{ color: "var(--text)" }}>
                              {item.title}
                            </p>
                            <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                              {item.author}
                            </p>
                            <p className="text-[10px] mt-0.5 truncate" style={{ color: "var(--text-light)" }}>
                              {item.publisher} {item.pubdate}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {!searching && searchQuery && searchResults.length === 0 && (
                    <div className="py-6 text-center text-xs" style={{ color: "var(--text-light)" }}>
                      {searchQuery.length >= 2 ? "未找到匹配的图书" : "输入至少 2 个字搜索"}
                    </div>
                  )}
                </div>
              )}
            </div>

            <Button onClick={() => setShowForm(!showForm)} className="gap-2" variant="default">
              {showForm ? "取消" : <><Plus className="h-4 w-4" /> 添加图书</>}
            </Button>
          </div>
        </div>
      </div>

      {/* Add form */}
      {showForm && (
        <Card className="mb-6" style={{ borderColor: "var(--sienna-light)" }}>
          <CardContent className="space-y-4 pt-6">
            <input
              placeholder="书名 *"
              className="w-full rounded-lg border px-4 py-2 text-sm outline-none"
              style={{ borderColor: "var(--border)", background: "var(--bg-card)", color: "var(--text)" }}
              value={formData.title}
              onChange={e => setFormData({ ...formData, title: e.target.value })}
            />
            <input
              placeholder="作者"
              className="w-full rounded-lg border px-4 py-2 text-sm outline-none"
              style={{ borderColor: "var(--border)", background: "var(--bg-card)", color: "var(--text)" }}
              value={formData.author}
              onChange={e => setFormData({ ...formData, author: e.target.value })}
            />
            <textarea
              placeholder="阅读随感（可选）"
              className="w-full rounded-lg border px-4 py-2 text-sm min-h-[80px] outline-none"
              style={{ borderColor: "var(--border)", background: "var(--bg-card)", color: "var(--text)" }}
              value={formData.notes}
              onChange={e => setFormData({ ...formData, notes: e.target.value })}
            />

            {/* File upload - 拖拽区域 */}
            <div
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              className="rounded-xl border-2 border-dashed transition-all p-5 text-center cursor-pointer"
              style={{
                borderColor: dragOver ? "var(--sienna)" : "var(--border)",
                background: dragOver ? "var(--sienna-light)" : "var(--bg-soft)",
              }}
              onClick={() => !uploading && (document.getElementById("bookshelf-file-input") as HTMLInputElement)?.click()}
            >
              <input
                id="bookshelf-file-input"
                type="file"
                accept=".pdf,.epub,.mobi,.fb2,.txt"
                onChange={handleFileUpload}
                disabled={uploading}
                className="hidden"
              />
              <div className="flex flex-col items-center gap-2">
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center"
                  style={{ background: "var(--sienna-light)" }}
                >
                  {uploading
                    ? <Loader2 className="h-5 w-5 animate-spin" style={{ color: "var(--sienna)" }} />
                    : <Upload className="h-5 w-5" style={{ color: "var(--sienna)" }} />
                  }
                </div>
                <p className="text-sm font-medium" style={{ color: "var(--text)" }}>
                  {uploading ? "上传中..." : uploadedFile ? "更换文件（或拖拽新文件）" : "拖拽文件到此处，或点击选择"}
                </p>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  支持 PDF / EPUB / MOBI / TXT
                </p>
              </div>
              {uploadedFile && (
                <div className="mt-3 flex items-center justify-center gap-1">
                  <span className="text-xs flex items-center gap-1 px-3 py-1 rounded-lg" style={{ color: "var(--sienna-dark)", background: "var(--bg-card)" }}>
                    <FileText className="h-3 w-3" />
                    {uploadedFile.fileName}
                    <button
                      onClick={(e) => { e.stopPropagation(); setUploadedFile(null) }}
                      className="ml-1 text-[10px] hover:underline"
                      style={{ color: "var(--terracotta)" }}
                    >
                      移除
                    </button>
                  </span>
                </div>
              )}
            </div>

            {error && (
              <p className="text-sm" style={{ color: "var(--terracotta)" }}>{error}</p>
            )}

            <Button
              onClick={handleAdd}
              disabled={saving || !formData.title.trim()}
              variant="default"
            >
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null} 加入书架
            </Button>
          </CardContent>
        </Card>
      )}

      {savedId && (
        <Card className="mb-6" style={{ borderColor: "var(--sienna-light)", background: "var(--sienna-light)" }}>
          <CardContent className="flex items-center justify-between py-3">
            <div className="flex items-center gap-2">
              <Check className="h-4 w-4" style={{ color: "var(--sienna-dark)" }} />
              <span className="text-sm" style={{ color: "var(--sienna-dark)" }}>已加入书架！</span>
            </div>
            {classifiedTheme && (
              <div className="flex items-center gap-2 text-xs">
                <span style={{ color: "var(--sienna-dark)" }}>
                  {classifiedTheme.isNew ? "新主题" : "已归入"}：
                  <span className="font-semibold">{classifiedTheme.name}</span>
                </span>
                <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: "var(--sienna-dark)", color: "white" }}>
                  主题中心
                </span>
              </div>
            )}
            {classifying && (
              <div className="flex items-center gap-2 text-xs" style={{ color: "var(--sienna-dark)" }}>
                <Loader2 className="h-3 w-3 animate-spin" />
                AI 正在分类...
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Books grid */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin" style={{ color: "var(--sienna)" }} />
        </div>
      ) : books.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <Library className="h-12 w-12" style={{ color: "var(--text-light)" }} />
            <p className="mt-4 text-sm" style={{ color: "var(--text-light)" }}>书架还是空的</p>
            <p className="mt-1 text-xs" style={{ color: "var(--text-light)" }}>
              点击「搜索图书」查豆瓣，或点「添加图书」手动输入
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {books.map(book => (
            <Card key={book.id} className="group cursor-pointer transition-all hover:shadow-md card-sm relative">
              <button
                onClick={() => handleDelete(book.id)}
                disabled={deleting === book.id}
                className="absolute top-2 right-2 p-1 rounded-full opacity-0 group-hover:opacity-100 hover:bg-red-50 transition-all z-10"
                title="删除"
              >
                <Trash2 className="h-3.5 w-3.5" style={{ color: "var(--terracotta)" }} />
              </button>
              <CardContent className="p-5">
                <div
                  className="mb-3 flex h-32 items-center justify-center rounded-lg relative"
                  style={{ background: "var(--sienna-light)" }}
                >
                  {book.filePath ? (
                    <FileText className="h-10 w-10" style={{ color: "var(--sienna)" }} />
                  ) : (
                    <BookOpen className="h-8 w-8" style={{ color: "var(--sienna)" }} />
                  )}
                  {book.filePath && (
                    <span
                      className="absolute top-2 right-2 text-[9px] font-medium rounded-full px-2 py-0.5"
                      style={{
                        background: getBookFormat(book) === "epub"
                          ? "var(--indigo-dark)"
                          : getBookFormat(book) === "txt"
                          ? "var(--teal-dark)"
                          : "var(--sienna-dark)",
                        color: "white"
                      }}
                    >
                      {getBookFormat(book).toUpperCase()}
                    </span>
                  )}
                </div>
                <h3 className="font-semibold line-clamp-1" style={{ color: "var(--text)" }}>
                  {book.title}
                </h3>
                <p className="mt-0.5 text-xs" style={{ color: "var(--text-light)" }}>
                  {book.author || "未知作者"}
                </p>
                {book.notes && (
                  <p className="mt-2 text-xs line-clamp-2" style={{ color: "var(--text-muted)" }}>
                    {book.notes}
                  </p>
                )}
                <div className="mt-3 flex items-center justify-between">
                  <Badge variant="outline" className={statusMap[book.status]?.color || ""}>
                    {statusMap[book.status]?.label || book.status}
                  </Badge>
                  <div className="flex items-center gap-2">
                    {book.filePath && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation()
                          openBook(book)
                        }}
                        className="flex items-center gap-1 text-[10px] font-medium hover:underline"
                        style={{ color: "var(--sienna-dark)" }}
                      >
                        <BookMarked className="h-3 w-3" />
                        阅读
                      </button>
                    )}
                    <span className="text-[10px]" style={{ color: "var(--text-light)" }}>
                      {book.addedAt?.split("T")[0]}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {readingBook && readingBookFormat === "pdf" && (
        <PdfReader
          book={readingBook}
          onClose={() => setReadingBook(null)}
        />
      )}
      {readingBook && (readingBookFormat === "txt" || readingBookFormat === "epub") && (
        <BookReader
          book={readingBook}
          onClose={() => setReadingBook(null)}
        />
      )}
    </div>
  )
}
