import { NextRequest, NextResponse } from "next/server"
import fs from "fs"
import path from "path"

const TREEHOLE_DIR = path.join(
  process.cwd(),
  "data",
  "treehole",
  "posts",
)

const MOCK_USERS = [
  { id: "u1", nickname: "林间漫步", avatar: "🌿" },
  { id: "u2", nickname: "夜读人", avatar: "📖" },
  { id: "u3", nickname: "云上猫", avatar: "🐱" },
  { id: "u4", nickname: "山谷风", avatar: "🍃" },
  { id: "u5", nickname: "小透明", avatar: "🐚" },
  { id: "u6", nickname: "南方暖阳", avatar: "☀️" },
]

function readPost(id: string): any | null {
  const filePath = path.join(TREEHOLE_DIR, `${id}.json`)
  if (!fs.existsSync(filePath)) return null
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf-8"))
  } catch { return null }
}

function savePost(post: any) {
  const filePath = path.join(TREEHOLE_DIR, `${post.id}.json`)
  fs.writeFileSync(filePath, JSON.stringify(post, null, 2), "utf-8")
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const postId = searchParams.get("postId")

  if (!postId) {
    return NextResponse.json({ error: "缺少 postId" }, { status: 400 })
  }

  const post = readPost(postId)
  if (!post) {
    return NextResponse.json({ error: "帖子不存在" }, { status: 404 })
  }

  return NextResponse.json({ success: true, data: post.comments || [] })
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { postId, content, userName, userAvatar, anonymous } = body

    if (!postId || !content?.trim()) {
      return NextResponse.json({ error: "参数不完整" }, { status: 400 })
    }

    const post = readPost(postId)
    if (!post) {
      return NextResponse.json({ error: "帖子不存在" }, { status: 404 })
    }

    const isAnon = anonymous !== false
    const comment = {
      id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      postId,
      userId: isAnon ? "anonymous" : "current-user",
      userName: isAnon ? "匿名树洞" : (userName || "我"),
      userAvatar: isAnon ? "🌫️" : (userAvatar || "🙂"),
      content: content.trim(),
      likes: 0,
      createdAt: new Date().toISOString(),
    }

    post.comments = post.comments || []
    post.comments.push(comment)
    post.commentCount = post.comments.length
    savePost(post)

    return NextResponse.json({ success: true, data: comment })
  } catch (err) {
    return NextResponse.json({ error: "评论失败" }, { status: 500 })
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const { postId, commentId, action } = body

    if (!postId || !commentId) {
      return NextResponse.json({ error: "参数不完整" }, { status: 400 })
    }

    const post = readPost(postId)
    if (!post) {
      return NextResponse.json({ error: "帖子不存在" }, { status: 404 })
    }

    const comment = (post.comments || []).find((c: any) => c.id === commentId)
    if (!comment) {
      return NextResponse.json({ error: "评论不存在" }, { status: 404 })
    }

    if (action === "like") {
      comment.likes = (comment.likes || 0) + 1
    }

    savePost(post)
    return NextResponse.json({ success: true, data: comment })
  } catch (err) {
    return NextResponse.json({ error: "操作失败" }, { status: 500 })
  }
}
