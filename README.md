# 林间随笔 · Reading and Live

> 阅读、记录、思考、成长 — 一本生长在桌面的 AI 阅读伴侣

**Reading and Live**（林间随笔）是一个 Next.js + Electron 桌面应用，帮助你深度处理阅读内容。粘贴微信读书划线、文章摘录、视频链接——AI 自动提取精华、关联主题、唤起反思。

---

## 🌐 在线体验

**体验链接**: [https://reading-companion.vercel.app](https://reading-companion.vercel.app)

> **体验说明**:
> - 🎯 **开箱即用**: 无需安装，直接打开链接即可体验所有功能
> - 🤖 **AI 功能**: 默认使用模拟数据，所有 AI 分析、聊天、情绪陪伴等功能均可正常体验
> - 💾 **数据存储**: 体验数据保存在浏览器 localStorage 中，刷新不丢失
> - 📱 **响应式**: 支持桌面端和移动端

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
- **数据存储**: SQLite（服务端）/ localStorage（客户端 Demo 模式）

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
# 优先：Gemini 免费 API（推荐）
# 获取地址：https://ai.google.dev/gemini-api
GEMINI_API_KEY=your_key_here
GEMINI_MODEL=gemini-2.5-flash

# 备选：DeepSeek API（付费）
# 获取地址：https://platform.deepseek.com/
DEEPSEEK_API_KEY=your_key_here
DEEPSEEK_BASE_URL=https://api.deepseek.com

# 备选：OpenClaw Gateway（本地开发）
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
│       ├── demo-fetch.ts      # Demo 模式 API 拦截器（线上体验核心）
│       ├── demo-data.ts       # 示例数据（书架、阅读笔记、情绪等）
│       └── use-draggable.ts   # 拖拽 hook
├── launcher/              # 启动脚本（开机自启）
├── public/                # 静态资源（宠物图片等）
└── .env.example           # 环境变量模板
```

---

## 🤖 AI 功能体验说明

### 在线体验模式（默认）

当访问非 localhost 的地址时，应用会自动进入 **Demo 模式**：

- ✅ **AI 分析**: 阅读分析、情绪分析、主题分类等均使用精心设计的模拟数据
- ✅ **AI 聊天**: 聊天助手「小暖」使用预设的温柔回复
- ✅ **AI 写作**: 写作辅助功能返回预设的续写、扩写、大纲等内容
- ✅ **数据持久化**: 新增的阅读笔记、思考记录、情绪记录等保存在浏览器 localStorage 中

### 启用真实 AI（本地开发或自建服务器）

如需使用真实 AI 能力，需要配置 API 密钥：

**方法 1：配置 Gemini API（免费）**

1. 访问 [https://ai.google.dev/gemini-api](https://ai.google.dev/gemini-api)
2. 使用 Google 账号登录
3. 创建 API Key（免费，每天 1500 次调用配额）
4. 在 `.env.local` 中配置：
   ```bash
   GEMINI_API_KEY=your_key_here
   GEMINI_MODEL=gemini-2.5-flash
   ```

**方法 2：配置 DeepSeek API（付费）**

1. 访问 [https://platform.deepseek.com/](https://platform.deepseek.com/)
2. 注册账号并充值
3. 在 `.env.local` 中配置：
   ```bash
   DEEPSEEK_API_KEY=your_key_here
   DEEPSEEK_BASE_URL=https://api.deepseek.com
   ```

> **注意**: 在线体验链接（vercel.app）使用的是 Demo 模式，无法使用真实 AI。如需使用真实 AI，需要本地运行或自建服务器。

---

## 🚀 部署指南

### 方案一：Vercel 部署（推荐）

Vercel 是 Next.js 官方平台，支持完整的 SSR/API 功能：

1. 访问 [https://vercel.com](https://vercel.com)
2. 使用 GitHub 账号登录
3. 点击 **Add New → Project**
4. 选择 `mc-525/reading-companion` 仓库
5. **环境变量配置**（可选，如需启用真实 AI）：
   - `GEMINI_API_KEY` - 你的 Gemini API 密钥
   - `GEMINI_MODEL` - `gemini-2.5-flash`
6. 点击 **Deploy**

**部署后**：
- 默认进入 Demo 模式，所有功能均可正常体验
- 如需启用真实 AI，在 Vercel 项目设置中添加环境变量

### 方案二：静态导出（适合纯前端托管）

```bash
# 生成静态文件
npm run build:static

# 输出目录：out/
# 可部署到任何静态托管服务（GitHub Pages、Cloudflare Pages、Netlify 等）
```

静态导出模式下：
- 所有 API 请求被拦截并返回模拟数据
- 数据保存在浏览器 localStorage 中

### 方案三：Docker 部署

```bash
# 构建镜像
docker build -t reading-companion .

# 运行容器
docker run -p 3000:3000 reading-companion
```

---

## 🎨 设计理念

- **Morandi 色系**：以鼠尾草绿 (sage) 为主调，搭配赤陶 (terracotta)、薰衣草 (lavender)、琥珀 (amber) 等莫兰迪低饱和色
- **林间意象**：松树、溪流、蘑菇、云朵——营造一个安静、治愈的数字空间
- **桌面上的一小片森林**：不打扰你的工作，但永远在角落等你

---

## 📝 开发计划

- [ ] SQLite 迁移（替代 JSON 文件存储）✅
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
