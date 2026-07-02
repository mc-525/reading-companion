# 林间随笔 · Reading and Live

> 阅读、记录、思考、成长 — 一本生长在桌面的 AI 阅读伴侣

**Reading and Live**（林间随笔）是一个 Next.js + Electron 桌面应用，帮助你深度处理阅读内容。粘贴微信读书划线、文章摘录、视频链接——AI 自动提取精华、关联主题、唤起反思。

---

## ✨ 功能

| 模块 | 描述 |
|------|------|
| **📖 阅读中心** | 粘贴阅读内容，AI 分析摘要、核心主题、作者观点、思维导图、深度问题、延伸阅读 |
| **📊 多维视图** | 仪表盘 / 表格 / 日历 / 画册 — 四种视角查看你的阅读记录 |
| **🤔 思考中心** | 记录反思，可关联到具体的阅读笔记。AI 会引导你进行更深入的思考 |
| **💗 情绪树洞** | 记录每日情绪，AI 伴侣「小暖」陪你聊天，倾听你的感受 |
| **🔬 研究中心** | 自动从阅读中提取研究课题，追踪跨领域连接 |
| **✍️ 写作中心** | 自由写作草稿，可引用阅读分析和思考记录作为素材 |
| **📚 我的书架** | 收藏正在读/想读/已读的书，附阅读随感 |
| **🎨 主题画廓** | 创建主题收藏夹，归集引用、笔记、思考、阅读记录 |
| **🎬 视频中心** | 粘贴视频链接，AI 分析内容摘要、关键观点、金句 |
| **🦊 桌面宠物** | 6 种林间小伙伴（晴天娃娃/小云朵/小火人/小蘑菇/小花花/小书本），喂养、升级、聊天 |
| **📝 快捷捕获** | `Ctrl+Shift+K` 呼出森林流水弹窗，自动分类为书摘/思考/情绪/灵感 |
| **🖥️ 桌面浮标** | 松树按钮悬浮桌面，一键打开应用。系统托盘常驻，最小化不退出 |

---

## 🛠 技术栈

- **前端**: Next.js 16 / React 19 / TypeScript / Tailwind CSS 4
- **桌面**: Electron 42
- **AI**: Gemini 2.5 Flash / DeepSeek / OpenClaw Gateway（三级 fallback）
- **分析引擎**: Reading Analyst（基于 Personal Research OS 的 SKILL.md 定义）
- **数据存储**: JSON 文件（`personal-research-os/data/`）

---

## 🚀 快速开始

### 环境要求

- Node.js >= 18
- npm >= 9

### 配置

```bash
cp .env.example .env.local
```

编辑 `.env.local`，至少配置一个 AI 后端：

```bash
# 优先：Gemini 免费 API
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=gemini-2.5-flash

# 备选：DeepSeek API
DEEPSEEK_API_KEY=your_key_here
DEEPSEEK_BASE_URL=https://api.deepseek.com

# 备选：OpenClaw Gateway
GATEWAY_URL=http://127.0.0.1:18789
GATEWAY_TOKEN=your_token_here
```

### 开发模式（浏览器）

```bash
npm install
npm run dev
```

打开 http://localhost:3000

### 桌面模式（Electron）

```bash
npm run desktop-dev
```

仅启动 Electron（假设 Next.js 已在 3000 端口运行）：

```bash
npm run desktop
```

---

## 📁 项目结构

```
reading-companion/
├── electron/              # Electron 主进程
│   └── main.js            # 系统托盘、浮标窗口、Next.js 进程管理
├── src/
│   ├── app/               # Next.js App Router 页面
│   │   ├── page.tsx           # 首页 — 成长档案
│   │   ├── reading/           # 阅读中心 + 多维视图
│   │   ├── reflections/       # 思考中心
│   │   ├── emotions/          # 情绪树洞
│   │   ├── research/          # 研究中心
│   │   ├── writing/           # 写作中心
│   │   ├── bookshelf/         # 我的书架
│   │   ├── themes/            # 主题画廓
│   │   ├── videos/            # 视频中心
│   │   ├── profile/           # 个人中心
│   │   └── api/               # API routes
│   ├── components/        # 共享组件
│   │   ├── sidebar.tsx        # 侧边导航
│   │   ├── desktop-pet.tsx    # 桌面宠物
│   │   ├── quick-capture.tsx  # 快捷捕获弹窗
│   │   └── ui/                # 基础 UI 组件
│   └── lib/
│       ├── agents/            # AI 代理客户端 & 加载器
│       └── use-draggable.ts   # 拖拽 hook
├── launcher/              # 启动脚本（开机自启）
├── public/                # 静态资源（宠物图片等）
├── maintenance/           # 历史数据修复脚本（仅供参考）
└── .env.example           # 环境变量模板
```

它与 `personal-research-os/` 目录共享：
- `openclaw-skills/` — AI 分析技能定义（SKILL.md）
- `schemas/` — 输出结构定义（JSON Schema）
- `memory/` — 用户画像和长期记忆
- `data/` — 所有记录的数据文件

---

## 🎨 设计理念

- **Morandi 色系**：以鼠尾草绿 (sage) 为主调，搭配赤陶 (terracotta)、薰衣草 (lavender)、琥珀 (amber) 等莫兰迪低饱和色
- **林间意象**：松树、溪流、蘑菇、云朵——营造一个安静、治愈的数字空间
- **桌面上的一小片森林**：不打扰你的工作，但永远在角落等你

---

## 📝 开发计划

- [ ] SQLite 迁移（替代 JSON 文件存储）
- [ ] 数据导出（Markdown / JSON）
- [ ] electron-builder 打包配置
- [ ] 应用自动更新
- [ ] 豆瓣 API 集成（图书搜索）
- [ ] 云端同步

---

## 📦 打包为桌面应用

```bash
# 安装 electron-builder
npm install

# 打包 Windows 安装包 (.exe)
npm run dist:win

# 打包 macOS (.dmg)
npm run dist:mac

# 打包 Linux (.AppImage / .deb)
npm run dist:linux
```

输出在 `release/` 目录。

> 打包前请在 `build/` 目录放置应用图标（`icon.ico` / `icon.icns` / `icon.png`），详见 `build/README.md`。

## 📄 License

MIT
