import { NextRequest, NextResponse } from "next/server"
import fs from "fs"
import path from "path"

const TREEHOLE_DIR = path.join(
  process.cwd(),
  "data",
  "treehole",
)

function ensureDir() {
  if (!fs.existsSync(TREEHOLE_DIR)) fs.mkdirSync(TREEHOLE_DIR, { recursive: true })
  const postsPath = path.join(TREEHOLE_DIR, "posts")
  if (!fs.existsSync(postsPath)) fs.mkdirSync(postsPath, { recursive: true })
}

function readPosts(): any[] {
  ensureDir()
  const postsPath = path.join(TREEHOLE_DIR, "posts")
  const files = fs.readdirSync(postsPath).filter((f) => f.endsWith(".json"))
  return files
    .map((f) => {
      try {
        return JSON.parse(fs.readFileSync(path.join(postsPath, f), "utf-8"))
      } catch { return null }
    })
    .filter(Boolean)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
}

function savePost(post: any) {
  ensureDir()
  const postsPath = path.join(TREEHOLE_DIR, "posts")
  fs.writeFileSync(path.join(postsPath, `${post.id}.json`), JSON.stringify(post, null, 2), "utf-8")
}

const MOCK_USERS = [
  { id: "u1", nickname: "林间漫步", avatar: "🌿" },
  { id: "u2", nickname: "夜读人", avatar: "📖" },
  { id: "u3", nickname: "云上猫", avatar: "🐱" },
  { id: "u4", nickname: "山谷风", avatar: "🍃" },
  { id: "u5", nickname: "小透明", avatar: "🐚" },
  { id: "u6", nickname: "南方暖阳", avatar: "☀️" },
  { id: "u7", nickname: "旧时光", avatar: "🕰️" },
  { id: "u8", nickname: "海边捡贝壳", avatar: "🐚" },
]

const MOCK_COMMENTS = [
  "抱抱你，我也有过类似的感受 🌧️",
  "都会好起来的，相信自己 ✨",
  "我懂，那种感觉真的很难受",
  "说出来就好多了，这里有人听你说",
  "你已经很棒了，不用那么累的",
  "我最近也在经历这些，一起加油吧 💪",
  "深夜看到你的文字，感觉被理解了",
  "没关系的，慢慢来，我们都在",
  "你的感受是真实的，不要否定自己",
  "谢谢你愿意分享，给你一个拥抱 🤗",
]

function generateMockComments(postId: string, count: number): any[] {
  const shuffled = [...MOCK_COMMENTS].sort(() => Math.random() - 0.5)
  const userShuffled = [...MOCK_USERS].sort(() => Math.random() - 0.5)
  return shuffled.slice(0, count).map((content, i) => ({
    id: `c-${postId}-${i}`,
    postId,
    userId: userShuffled[i % userShuffled.length].id,
    userName: userShuffled[i % userShuffled.length].nickname,
    userAvatar: userShuffled[i % userShuffled.length].avatar,
    content,
    likes: Math.floor(Math.random() * 20),
    createdAt: new Date(Date.now() - Math.random() * 86400000).toISOString(),
  }))
}

function ensureSeedData() {
  ensureDir()
  const postsPath = path.join(TREEHOLE_DIR, "posts")
  const files = fs.readdirSync(postsPath).filter((f) => f.endsWith(".json"))
  if (files.length > 0) return

  const seedPosts = [
    {
      id: "post-seed-1",
      content: "今天被领导骂了一顿，明明不是我的错...回家路上风好大，眼泪差点掉下来。为什么努力了还是不被看见呢？",
      emotion: "😔",
      emotionLabel: "委屈",
      anonymous: true,
      userId: "u3",
      userName: "云上猫",
      userAvatar: "🐱",
      likes: 23,
      commentCount: 5,
      createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
    },
    {
      id: "post-seed-2",
      content: "终于把拖延了好久的论文写完了！虽然写得一般，但是迈出这一步就很开心了。奖励自己一杯奶茶 🧋",
      emotion: "🎉",
      emotionLabel: "开心",
      anonymous: false,
      userId: "u1",
      userName: "林间漫步",
      userAvatar: "🌿",
      likes: 45,
      commentCount: 3,
      createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
    },
    {
      id: "post-seed-3",
      content: "失眠的第三个晚上，脑子里全是乱七八糟的事情。明天还要早起，可是越想睡越睡不着...有没有人也睡不着的？",
      emotion: "🌙",
      emotionLabel: "失眠",
      anonymous: true,
      userId: "u5",
      userName: "小透明",
      userAvatar: "🐚",
      likes: 67,
      commentCount: 8,
      createdAt: new Date(Date.now() - 3600000 * 8).toISOString(),
    },
    {
      id: "post-seed-4",
      content: "今天在公园看到一只橘猫，它居然主动蹭我的腿！感觉一整天的坏心情都被治愈了 🍊",
      emotion: "🥰",
      emotionLabel: "治愈",
      anonymous: false,
      userId: "u6",
      userName: "南方暖阳",
      userAvatar: "☀️",
      likes: 89,
      commentCount: 4,
      createdAt: new Date(Date.now() - 3600000 * 12).toISOString(),
    },
    {
      id: "post-seed-5",
      content: "分手了，三年的感情说散就散。现在一个人坐在我们以前常去的咖啡店，物是人非...",
      emotion: "💔",
      emotionLabel: "难过",
      anonymous: true,
      userId: "u7",
      userName: "旧时光",
      userAvatar: "🕰️",
      likes: 34,
      commentCount: 6,
      createdAt: new Date(Date.now() - 3600000 * 24).toISOString(),
    },
    {
      id: "post-seed-6",
      content: "刚看完一本书，哭得稀里哗啦的。书里的主人公和我好像，原来有人和我一样在孤独地坚持着。",
      emotion: "📚",
      emotionLabel: "感动",
      anonymous: false,
      userId: "u2",
      userName: "夜读人",
      userAvatar: "📖",
      likes: 56,
      commentCount: 2,
      createdAt: new Date(Date.now() - 3600000 * 36).toISOString(),
    },
  ]

  for (const post of seedPosts) {
    const comments = generateMockComments(post.id, post.commentCount)
    savePost({ ...post, comments })
  }
}

export async function GET(request: NextRequest) {
  try {
    ensureSeedData()
    const posts = readPosts()
    return NextResponse.json({ success: true, data: posts })
  } catch (err) {
    return NextResponse.json({ error: "获取失败" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    ensureSeedData()
    const body = await request.json()
    const { content, emotion, emotionLabel, anonymous, userName, userAvatar } = body

    if (!content?.trim()) {
      return NextResponse.json({ error: "内容不能为空" }, { status: 400 })
    }

    const id = `post-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
    const post = {
      id,
      content: content.trim(),
      emotion: emotion || "💭",
      emotionLabel: emotionLabel || "想说点什么",
      anonymous: anonymous !== false,
      userId: "current-user",
      userName: anonymous ? "匿名树洞" : (userName || "我"),
      userAvatar: anonymous ? "🌫️" : (userAvatar || "🙂"),
      likes: 0,
      commentCount: 0,
      comments: [],
      createdAt: new Date().toISOString(),
    }

    savePost(post)
    return NextResponse.json({ success: true, data: post })
  } catch (err) {
    return NextResponse.json({ error: "发布失败" }, { status: 500 })
  }
}
