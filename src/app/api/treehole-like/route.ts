import { NextRequest, NextResponse } from "next/server"
import fs from "fs"
import path from "path"

const TREEHOLE_DIR = path.join(
  process.cwd(),
  "data",
  "treehole",
  "posts",
)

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

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { postId, action } = body

    if (!postId) {
      return NextResponse.json({ error: "缺少 postId" }, { status: 400 })
    }

    const post = readPost(postId)
    if (!post) {
      return NextResponse.json({ error: "帖子不存在" }, { status: 404 })
    }

    if (action === "like") {
      post.likes = (post.likes || 0) + 1
    }

    savePost(post)
    return NextResponse.json({ success: true, data: { likes: post.likes } })
  } catch (err) {
    return NextResponse.json({ error: "操作失败" }, { status: 500 })
  }
}
