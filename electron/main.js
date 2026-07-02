const { app, BrowserWindow, Tray, Menu, screen, ipcMain, globalShortcut, nativeImage } = require("electron")
const path = require("path")
const fs = require("fs")
const http = require("http")
const { spawn } = require("child_process")

const API_PORT = process.env.API_PORT || "3000"
const APP_URL = `http://localhost:${API_PORT}`

let mainWin = null
let floatWin = null
let tray = null
let isQuitting = false
let serverProcess = null

// ─── Position persistence ────────────────────
const userDataPath = app.getPath("userData")
const configPath = path.join(userDataPath, "float-pos.json")

function loadFloatPos() {
  try { if (fs.existsSync(configPath)) return JSON.parse(fs.readFileSync(configPath, "utf-8")) } catch {}
  const { width, height } = screen.getPrimaryDisplay().workAreaSize
  return { x: width - 76, y: height - 100 }
}
function saveFloatPos(pos) {
  try { fs.writeFileSync(configPath, JSON.stringify(pos)) } catch {}
}

// ─── Resolve Node.js executable ──────────────
function resolveNodeExe() {
  if (process.platform === "win32") {
    const candidates = [
      path.join(process.env["ProgramFiles"] || "C:\\Program Files", "nodejs", "node.exe"),
      path.join(process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)", "nodejs", "node.exe"),
    ]
    for (const c of candidates) {
      if (fs.existsSync(c)) return c
    }
  }
  return "node"
}

// ─── Check / start Next.js server ────────────
function checkServer() {
  return new Promise((resolve) => {
    const req = http.get(`${APP_URL}/api/health`, (res) => {
      resolve(true)
    })
    req.on("error", () => resolve(false))
    req.setTimeout(2000, () => { req.destroy(); resolve(false) })
  })
}

async function ensureServer() {
  const up = await checkServer()
  if (up) return true

  console.log("[林间随笔] Next.js 未启动，正在启动...")
  const projectDir = path.join(__dirname, "..")

  // Try production build first, then dev
  const hasBuild = fs.existsSync(path.join(projectDir, ".next", "BUILD_ID"))

  const nodeExe = resolveNodeExe()
  console.log("[林间随笔] Node.js:", nodeExe)

  const nextJsBin = path.join(projectDir, "node_modules", "next", "dist", "bin", "next")

  const serverArgs = hasBuild
    ? [nextJsBin, "start", "--port", API_PORT]
    : [nextJsBin, "dev", "--port", API_PORT]

  console.log("[林间随笔] 启动:", nodeExe, serverArgs.join(" "))

  serverProcess = spawn(nodeExe, serverArgs, {
    cwd: projectDir,
    stdio: "pipe",
    shell: false,
    env: {
      ...process.env,
      HOSTNAME: "0.0.0.0",
    },
  })

  // Consume stdout/stderr to prevent pipe buffer from blocking child process
  serverProcess.stdout.on("data", (chunk) => {
    process.stdout.write("[next] " + chunk.toString())
  })
  serverProcess.stderr.on("data", (chunk) => {
    process.stderr.write("[next:err] " + chunk.toString())
  })
  serverProcess.on("error", (err) => {
    console.error("[林间随笔] 服务器进程错误:", err.message)
  })
  serverProcess.on("exit", (code) => {
    console.log("[林间随笔] 服务器进程退出, code:", code)
  })

  // Poll until server is ready (up to 90s)
  for (let i = 0; i < 90; i++) {
    await new Promise(r => setTimeout(r, 1000))
    if (await checkServer()) {
      console.log("[林间随笔] Next.js 启动完成 (" + i + "s)")
      return true
    }
  }
  console.error("[林间随笔] Next.js 启动超时 (90s)")
  return false
}

// ─── Tray icon (Morandi green circle with sprout) ──
function createTrayIcon() {
  // Draw a 32x32 raw BGRA buffer — green circle with lighter center
  const size = 32
  const canvas = Buffer.alloc(size * size * 4)

  const dark = [0x5A, 0x7A, 0x60, 0xFF]   // sage-dark
  const mid = [0x9A, 0xAB, 0xA0, 0xFF]    // sage
  const light = [0xD0, 0xDD, 0xD0, 0xFF]  // sage-light
  const cream = [0xF5, 0xF2, 0xEB, 0xFF]  // cream
  const terracotta = [0xC0, 0x80, 0x60, 0xFF]

  function setPixel(x, y, color) {
    if (x < 0 || x >= size || y < 0 || y >= size) return
    const idx = (y * size + x) * 4
    canvas[idx] = color[0]
    canvas[idx + 1] = color[1]
    canvas[idx + 2] = color[2]
    canvas[idx + 3] = color[3]
  }

  // Fill transparent
  for (let i = 0; i < canvas.length; i += 4) canvas[i + 3] = 0

  const cx = 16, cy = 16, r = 14

  // Draw filled circle (cream bg, dark border)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2)
      if (d <= r) {
        setPixel(x, y, d > r - 2 ? dark : cream)
      }
    }
  }

  // Small tree/sprout in center
  const by = 23  // base y
  // trunk
  for (let y = by - 6; y < by; y++) {
    for (let x = cx - 1; x <= cx + 1; x++) {
      setPixel(x, y, terracotta)
    }
  }
  // leaves (small triangles)
  for (let row = 0; row < 5; row++) {
    const y = by - 10 + row
    const halfW = 4 - row
    for (let x = cx - halfW; x <= cx + halfW; x++) {
      setPixel(x, y, row < 2 ? light : mid)
    }
  }

  const img = nativeImage.createFromBuffer(canvas, { width: size, height: size })
  tray = new Tray(img.resize({ width: 16, height: 16 }))

  const contextMenu = Menu.buildFromTemplate([
    { label: "打开林间随笔", click: () => showMainWindow() },
    { type: "separator" },
    { label: "显示/隐藏浮标", click: () => { if (floatWin) { floatWin.isVisible() ? floatWin.hide() : floatWin.show() } } },
    { type: "separator" },
    { label: "退出", click: () => { isQuitting = true; app.quit() } },
  ])

  tray.setToolTip("林间随笔")
  tray.setContextMenu(contextMenu)
  tray.on("double-click", () => showMainWindow())
}

// ─── Float window (desktop pine tree button) ──
function createFloatWindow() {
  const pos = loadFloatPos()

  floatWin = new BrowserWindow({
    width: 56,
    height: 56,
    x: pos.x,
    y: pos.y,
    type: "toolbar",
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  })

  floatWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(getFloatHTML())}`)
  floatWin.setAlwaysOnTop(true, "screen-saver")

  floatWin.on("close", (e) => {
    if (!isQuitting) { e.preventDefault(); floatWin.hide() }
  })

  // Save position when moved
  floatWin.on("moved", () => {
    const bounds = floatWin.getBounds()
    saveFloatPos({ x: bounds.x, y: bounds.y })
  })
}

function getFloatHTML() {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
html, body {
  width: 56px; height: 56px;
  background: transparent;
  overflow: hidden;
  user-select: none;
  -webkit-app-region: drag;
}
body {
  display: flex; align-items: center; justify-content: center;
}
.btn {
  position: relative;
  width: 44px; height: 44px;
  border-radius: 50%;
  border: none;
  cursor: pointer;
  -webkit-app-region: no-drag;
  background: transparent;
  outline: none;
}
.btn .outer {
  position: absolute;
  inset: -5px;
  border-radius: 50%;
  background: #f5f2eb;
  border: 1.5px solid #d0ddd0;
  box-shadow: 0 2px 16px rgba(0,0,0,0.06), 0 0 0 4px #f5f2eb;
  transition: box-shadow 0.3s;
  pointer-events: none;
}
.btn:hover .outer { box-shadow: 0 4px 24px rgba(0,0,0,0.10), 0 0 0 4px #f5f2eb; }
.btn .inner {
  position: relative;
  width: 44px; height: 44px;
  border-radius: 50%;
  background: linear-gradient(135deg, #5a7a60, #9aaba0);
  box-shadow: 0 2px 8px rgba(90,122,96,0.35);
  display: flex; align-items: center; justify-content: center;
  z-index: 1;
  transition: transform 0.2s;
  pointer-events: none;
}
.btn:hover .inner { transform: scale(1.08); }
.btn:active .inner { transform: scale(0.95); }
</style>
</head>
<body>
<button class="btn" onclick="require('electron').ipcRenderer.send('float-click')">
  <div class="outer"></div>
  <div class="inner">
    <svg width="22" height="22" viewBox="0 0 48 48" fill="none">
      <rect x="21" y="30" width="6" height="10" rx="2" fill="white" opacity="0.6"/>
      <polygon points="24,8 8,28 16,28 10,38 38,38 32,28 40,28" fill="white" opacity="0.9"/>
      <polygon points="24,14 14,28 20,28 16,36 32,36 28,28 34,28" fill="white" opacity="0.7"/>
      <polygon points="24,20 18,30 22,30 20,36 28,36 26,30 30,30" fill="white" opacity="0.9"/>
    </svg>
  </div>
</button>
</body>
</html>`
}

// ─── Main browser window ──────────────────────
function createMainWindow() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize

  mainWin = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    x: Math.round((width - 1200) / 2),
    y: Math.round((height - 800) / 2),
    show: false,
    title: "林间随笔",
    backgroundColor: "#f5f2eb",
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  })

  mainWin.loadURL(APP_URL)

  mainWin.once("ready-to-show", () => {
    mainWin.show()
  })

  // Hide to tray instead of closing
  mainWin.on("close", (e) => {
    if (!isQuitting) {
      e.preventDefault()
      mainWin.hide()
    }
  })

  mainWin.on("closed", () => {
    mainWin = null
  })
}

function showMainWindow() {
  if (mainWin) {
    if (mainWin.isMinimized()) mainWin.restore()
    mainWin.show()
    mainWin.focus()
  } else {
    createMainWindow()
  }
}

// ─── App lifecycle ────────────────────────────
app.whenReady().then(async () => {
  // Ensure Next.js server is running
  const serverReady = await ensureServer()
  if (!serverReady) {
    console.error("[林间随笔] 无法连接到 Next.js 服务，请手动运行 npm run dev")
  }

  // Create tray and float first (always visible)
  createTrayIcon()
  createFloatWindow()

  // Create main window
  if (serverReady) {
    createMainWindow()
  }

  // IPC: float click -> show main window
  ipcMain.on("float-click", () => showMainWindow())

  // Global shortcut: Ctrl+Shift+K
  globalShortcut.register("CommandOrControl+Shift+K", () => showMainWindow())
})

app.on("window-all-closed", () => {
  // Don't quit — keep running in tray
})

app.on("before-quit", () => {
  isQuitting = true
  globalShortcut.unregisterAll()

  // Clean up server if we spawned it
  if (serverProcess) {
    serverProcess.kill()
    serverProcess = null
  }
})

app.on("activate", () => showMainWindow())
