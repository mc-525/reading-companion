"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { MessageCircle, HelpCircle, X, Palette } from "lucide-react"
import { ThinkingLoader } from "@/components/loader-scene"

type PetType = "octopus" | "cat" | "owl" | "penguin" | "hedgehog" | "giraffe" | "turtle" | "sheep" | "tiger" | "seal" | "fox" | "panda" | "hamster" | "shiba" | "rabbit" | "dragon" | "pig" | "dog" | "koala" | "dinosaur" | "frog" | "deer" | "monkey" | "whale" | "cow" | "lion" | "bear" | "chicken" | "snake" | "squirrel" | "bunny" | "corgi" | "elephant"
type PetState = "idle" | "sleeping" | "happy" | "thinking" | "eating" | "sad" | "jumping" | "excited" | "curious" | "shy" | "levelup" | "dizzy" | "dancing"

interface PetData { type: PetType; xp: number; level: number; hunger: number; happiness: number; lastFed: number }
interface ChatMessage { role: "user" | "assistant"; content: string }

const PETS: Record<PetType, { label: string; emoji: string; size: string }> = {
  octopus:   { label: "章鱼", emoji: "🐙", size: "text-5xl" },
  cat:       { label: "小猫", emoji: "🐱", size: "text-5xl" },
  owl:       { label: "猫头鹰", emoji: "🦉", size: "text-5xl" },
  penguin:   { label: "企鹅", emoji: "🐧", size: "text-5xl" },
  hedgehog:  { label: "刺猬", emoji: "🦔", size: "text-5xl" },
  giraffe:   { label: "长颈鹿", emoji: "🦒", size: "text-5xl" },
  turtle:    { label: "乌龟", emoji: "🐢", size: "text-5xl" },
  sheep:     { label: "绵羊", emoji: "🐑", size: "text-5xl" },
  tiger:     { label: "老虎", emoji: "🐯", size: "text-5xl" },
  seal:      { label: "海豹", emoji: "🦭", size: "text-5xl" },
  fox:       { label: "狐狸", emoji: "🦊", size: "text-5xl" },
  panda:     { label: "熊猫", emoji: "🐼", size: "text-5xl" },
  hamster:   { label: "仓鼠", emoji: "🐹", size: "text-5xl" },
  shiba:     { label: "柴犬", emoji: "�", size: "text-5xl" },
  rabbit:    { label: "兔子", emoji: "�", size: "text-5xl" },
  dragon:    { label: "小龙", emoji: "🐲", size: "text-5xl" },
  pig:       { label: "小猪", emoji: "🐷", size: "text-5xl" },
  dog:       { label: "小狗", emoji: "🐕‍�", size: "text-5xl" },
  koala:     { label: "考拉", emoji: "�", size: "text-5xl" },
  dinosaur:  { label: "恐龙", emoji: "🦖", size: "text-5xl" },
  frog:      { label: "青蛙", emoji: "🐸", size: "text-5xl" },
  deer:      { label: "小鹿", emoji: "🦌", size: "text-5xl" },
  monkey:    { label: "猴子", emoji: "�", size: "text-5xl" },
  whale:     { label: "鲸鱼", emoji: "🐳", size: "text-5xl" },
  cow:       { label: "奶牛", emoji: "🐮", size: "text-5xl" },
  lion:      { label: "狮子", emoji: "🦁", size: "text-5xl" },
  bear:      { label: "小熊", emoji: "🐻", size: "text-5xl" },
  chicken:   { label: "小鸡", emoji: "🐥", size: "text-5xl" },
  snake:     { label: "小蛇", emoji: "🐍", size: "text-5xl" },
  squirrel:  { label: "松鼠", emoji: "�️", size: "text-5xl" },
  bunny:     { label: "粉兔", emoji: "🐰", size: "text-5xl" },
  corgi:     { label: "柯基", emoji: "🐶", size: "text-5xl" },
  elephant:  { label: "小象", emoji: "�", size: "text-5xl" },
}

const XP_PER_LEVEL = 100
const STORAGE_KEY = "forest-pet-data"

interface FoodItem { emoji: string; name: string; hunger: number; happiness: number; message: string }
const FOODS: FoodItem[] = [
  { emoji: "🍓", name: "野莓", hunger: 25, happiness: 12, message: "酸酸甜甜的森林味道！" },
  { emoji: "🍄", name: "蘑菇", hunger: 20, happiness: 15, message: "林间采的新鲜蘑菇~" },
  { emoji: "🥛", name: "晨露", hunger: 20, happiness: 8, message: "咕噜咕噜… 好清甜" },
  { emoji: "🌰", name: "松果", hunger: 15, happiness: 10, message: "咔嚓咔嚓！真香！" },
  { emoji: "🍯", name: "蜂蜜", hunger: 10, happiness: 18, message: "甜甜的… 幸福~" },
  { emoji: "🍵", name: "花茶", hunger: 15, happiness: 12, message: "暖暖的… 好舒服" },
]

const IDLE_ACTIONS = [
  { emoji: "🥱", text: "打了个哈欠" }, { emoji: "👀", text: "东张西望" },
  { emoji: "🫣", text: "偷偷看了你一眼" }, { emoji: "🔄", text: "转了个圈" },
  { emoji: "🍃", text: "追着落叶跑" }, { emoji: "🌿", text: "闻了闻花香" },
  { emoji: "✨", text: "发现了一颗星星" }, { emoji: "💤", text: "眼皮打架了..." },
]

const HELP_SECTIONS = [
  {
    icon: "🌿", title: "关于林间伙伴",
    items: ["这是你的专属阅读陪伴小宠物", "随你阅读、记录、反思而成长", "饿了要喂食，开心了会跳舞"],
  },
  {
    icon: "🖱️", title: "基础操作",
    items: ["拖拽：按住小宠物可以拖到任意位置", "点击宠物：打开/关闭聊天面板", "摸摸按钮（🤚）：增加好感度", "喂食按钮（🍓）：选择食物喂养", "跳跃按钮（🐾）：让宠物跳一跳", "换伙伴（🎨）：选择不同的动物", "睡觉按钮（🌙）：让宠物休息"],
  },
  {
    icon: "✋", title: "手势交互",
    items: ["长按宠物：相当于摸摸，会开心", "双击宠物：会兴奋地跳舞", "快速拖拽：宠物会晕眩转圈", "悬停在宠物上：宠物会注意到你"],
  },
  {
    icon: "📈", title: "成长系统",
    items: ["阅读书籍 +20 经验", "记录情绪 +10 经验", "写反思 +15 经验", "添加书架 +5 经验", "每100经验升一级", "升级时有庆祝特效"],
  },
  {
    icon: "💬", title: "聊天功能",
    items: ["点击宠物打开聊天面板", "可以和小伙伴对话", "它会根据心情回复你", "饿了的时候回复会不一样"],
  },
  {
    icon: "❓", title: "常见问题",
    items: ["Q: 宠物不见了？\nA: 可能被拖到了屏幕边缘，刷新页面即可重置", "Q: 数据会丢失吗？\nA: 不会，数据存在浏览器本地存储中", "Q: 如何换宠物？\nA: 点击🎨按钮选择喜欢的动物"],
  },
]

function loadPetData(): PetData {
  if (typeof window === "undefined") return { type: "octopus", xp: 0, level: 1, hunger: 100, happiness: 80, lastFed: Date.now() }
  try { const r = localStorage.getItem(STORAGE_KEY); if (r) {
    const data = JSON.parse(r)
    if (!PETS[data.type as PetType]) data.type = "octopus"
    return data
  } } catch {}
  return { type: "octopus", xp: 0, level: 1, hunger: 100, happiness: 80, lastFed: Date.now() }
}
function savePetData(d: PetData) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(d)) } catch {} }

export function addPetXp(amount: number) {
  if (typeof window === "undefined") return
  const d = loadPetData(); const oldLevel = d.level
  d.xp += amount
  let levelUps = 0
  while (d.xp >= XP_PER_LEVEL) { d.xp -= XP_PER_LEVEL; d.level += 1; levelUps += 1 }
  savePetData(d); window.dispatchEvent(new CustomEvent("pet-xp-update", { detail: { ...d, levelUps, oldLevel } }))
}
export const PET_XP_ACTIONS = { READING: 20, EMOTION: 10, REFLECTION: 15, BOOKSHELF: 5 } as const

const A = `
@keyframes float{0%,100%{transform:translateY(0) rotate(-2deg)}50%{transform:translateY(-8px) rotate(2deg)}}
@keyframes floatRotate{0%,100%{transform:translateY(0) rotate(-3deg)}50%{transform:translateY(-6px) rotate(3deg)}}
@keyframes bounce{0%,100%{transform:translateY(0) scaleY(1)}40%{transform:translateY(-18px) scaleY(0.95)}50%{transform:translateY(-22px) scaleY(1.02)}60%{transform:translateY(-14px) scaleY(0.98)}80%{transform:translateY(-6px) scaleY(1.01)}}
@keyframes excited{0%,100%{transform:scale(1) rotate(0deg)}20%{transform:scale(1.12) rotate(-8deg)}40%{transform:scale(1.12) rotate(8deg)}60%{transform:scale(1.12) rotate(-8deg)}80%{transform:scale(1.12) rotate(8deg)}}
@keyframes shake{0%,100%{transform:translateX(0)}20%{transform:translateX(-4px)}40%{transform:translateX(4px)}60%{transform:translateX(-4px)}80%{transform:translateX(4px)}}
@keyframes nod{0%,100%{transform:rotate(0deg)}25%{transform:rotate(-6deg)}75%{transform:rotate(6deg)}}
@keyframes spin{0%{transform:rotate(0deg)}100%{transform:rotate(360deg)}}
@keyframes floatUp{0%{opacity:1; transform:translateY(0) scale(1)}100%{opacity:0; transform:translateY(-30px) scale(0.3)}}
@keyframes sparkle{0%,100%{opacity:0; transform:scale(0)}50%{opacity:1; transform:scale(1)}}
@keyframes pulseSoft{0%,100%{opacity:0.4}50%{opacity:0.8}}
@keyframes bounceIn{0%{transform:scale(0.5); opacity:0}60%{transform:scale(1.1)}100%{transform:scale(1); opacity:1}}
@keyframes wave{0%{transform:rotate(0deg)}25%{transform:rotate(20deg)}75%{transform:rotate(-20deg)}}
@keyframes breathe{0%,100%{transform:scale(1)}50%{transform:scale(1.04)}}
@keyframes heartbeat{0%,100%{transform:scale(1)}25%{transform:scale(1.15)}50%{transform:scale(1)}75%{transform:scale(1.15)}}
@keyframes wiggle{0%,100%{transform:rotate(0deg)}25%{transform:rotate(-3deg)}75%{transform:rotate(3deg)}}
@keyframes hover{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
@keyframes peek{0%,100%{transform:translateY(0)}50%{transform:translateY(-2px) scale(1.02)}}
@keyframes roll{0%{transform:rotate(0deg)}100%{transform:rotate(360deg)}}
@keyframes sleepZ{0%{transform:translateY(0); opacity:1}100%{transform:translateY(-20px) translateX(8px); opacity:0}}
@keyframes ambientFloat{0%{opacity:0; transform:translateY(0) translateX(0) scale(0.5)}30%{opacity:0.6}100%{opacity:0; transform:translateY(-40px) translateX(var(--dx, 10px)) scale(1)}}
@keyframes trailFade{0%{opacity:0.8; transform:scale(1)}100%{opacity:0; transform:scale(0.2)}}
@keyframes dizzySpin{0%,100%{transform:rotate(0deg)}50%{transform:rotate(180deg)}}
@keyframes danceMove{0%,100%{transform:translateY(0) rotate(-5deg) scale(1)}25%{transform:translateY(-10px) rotate(5deg) scale(1.05)}50%{transform:translateY(0) rotate(-5deg) scale(1)}75%{transform:translateY(-8px) rotate(5deg) scale(1.05)}}
@keyframes eyeBlink{0%,90%,100%{transform:scaleY(1)}95%{transform:scaleY(0.1)}}
@keyframes ringPulse{0%{transform:scale(0.8); opacity:0.6}100%{transform:scale(2); opacity:0}}

.f0{animation:float 3s ease-in-out infinite}
.f1{animation:bounce 0.8s ease-out}
.f2{animation:excited 0.5s ease-in-out 4}
.f3{animation:shake 0.5s ease-in-out}
.f4{animation:nod 1.5s ease-in-out infinite}
.f5{animation:spin 0.6s linear}
.f6{animation:floatUp 1.2s ease-out forwards}
.f7{animation:sparkle 0.6s ease-out}
.f8{animation:pulseSoft 2s ease-in-out infinite}
.f9{animation:bounceIn 0.5s ease-out}
.f10{animation:wave 0.6s ease-in-out 3}
.f11{animation:breathe 2.5s ease-in-out infinite}
.f12{animation:heartbeat 0.8s ease-in-out infinite}
.f13{animation:wiggle 0.6s ease-in-out infinite}
.f14{animation:hover 2s ease-in-out infinite}
.f15{animation:peek 1.8s ease-in-out infinite}
.f16{animation:roll 1.2s linear infinite}
.f17{animation:sleepZ 2s ease-in-out infinite}
.f18{animation:floatRotate 2.5s ease-in-out infinite}
.f19{animation:dizzySpin 0.8s linear infinite}
.f20{animation:danceMove 0.5s ease-in-out infinite}
.f21{animation:eyeBlink 4s ease-in-out infinite}
.f22{animation:ringPulse 1.5s ease-out infinite}
.f23{animation:ambientFloat 3s ease-out forwards}
.f24{animation:trailFade 0.6s ease-out forwards}

.sleepMask::after {
  content: "💤";
  position: absolute;
  font-size: 12px;
  animation: sleepZ 2s ease-in-out infinite;
}

.pet-shadow {
  position: absolute;
  bottom: -4px;
  left: 50%;
  transform: translateX(-50%);
  width: 60px;
  height: 8px;
  background: radial-gradient(ellipse, rgba(0,0,0,0.15) 0%, transparent 70%);
  border-radius: 50%;
  animation: pulseSoft 2s ease-in-out infinite;
}
`

interface Particle { id: number; x: number; y: number; color: string; size: number; delay: number }

function PetEmoji({ type, state, eyeOffset }: { type: PetType; state: PetState; eyeOffset?: { x: number; y: number } }) {
  const p = PETS[type]
  const sl = state === "sleeping"
  const ha = state === "happy" || state === "excited"
  const sa = state === "sad"
  const th = state === "thinking"
  const ea = state === "eating"
  const ju = state === "jumping"
  const sh = state === "shy"
  const cu = state === "curious"
  const lu = state === "levelup"
  const dz = state === "dizzy"
  const da = state === "dancing"

  let animClass = "f0"
  if (lu) animClass = "f2"
  else if (da) animClass = "f20"
  else if (dz) animClass = "f19"
  else if (ju) animClass = "f1"
  else if (ha) animClass = state === "excited" ? "f2" : "f11"
  else if (sa) animClass = "f3"
  else if (sl) animClass = "f4"
  else if (th) animClass = "f4"
  else if (ea) animClass = "f11"
  else if (cu) animClass = "f13"
  else if (sh) animClass = "f15"

  return (
    <div className="relative w-full h-full flex items-center justify-center">
      {sl && <div className="absolute -top-2 right-2 text-sm z-10" style={{animation: 'sleepZ 2s ease-in-out infinite'}}>💤</div>}
      {th && <div className="absolute -top-1 right-2 text-sm z-10" style={{animation: 'bounceIn 1.5s ease-in-out infinite'}}>💭</div>}
      {cu && <div className="absolute -top-2 right-2 text-sm z-10" style={{animation: 'sparkle 1s ease-in-out infinite'}}>❓</div>}
      {lu && <div className="absolute -top-4 left-1/2 -translate-x-1/2 text-xl z-20" style={{animation: 'floatUp 1s ease-out infinite'}}>🎉</div>}
      {dz && <div className="absolute -top-3 left-1/2 -translate-x-1/2 text-base z-20" style={{animation: 'spin 1s linear infinite'}}>💫</div>}
      {da && <div className="absolute -top-4 left-1/2 -translate-x-1/2 text-base z-20" style={{animation: 'bounceIn 0.5s ease-in-out infinite'}}>🎵</div>}
      <div className={`${p.size} ${animClass} select-none drop-shadow-lg`} style={{ filter: sl ? 'brightness(0.85)' : (lu ? 'brightness(1.2) drop-shadow(0 0 10px gold)' : (dz ? 'brightness(0.9) saturate(0.8)' : 'none')) }}>
        {p.emoji}
      </div>
      {/* Eye follower dot - subtle eye tracking effect */}
      {!sl && !dz && eyeOffset && (
        <div className="absolute pointer-events-none" style={{
          left: `calc(50% + ${eyeOffset.x}px)`,
          top: `calc(45% + ${eyeOffset.y}px)`,
          width: '4px', height: '4px',
          borderRadius: '50%',
          background: 'rgba(0,0,0,0.3)',
          opacity: 0.5,
          transition: 'all 0.15s ease-out',
        }} />
      )}
      <div className="pet-shadow" />
    </div>
  )
}

export function DesktopPet() {
  const [mounted, setMounted] = useState(false)
  const [petPos, setPetPos] = useState({ x: 0, y: 0 })
  const petDragRef = useRef<HTMLDivElement | null>(null)
  const petDrag = useRef({ on: false, ox: 0, oy: 0, moved: false, lastTime: 0, vx: 0, vy: 0 })
  const [pet, setPet] = useState<PetData>({ type: "octopus", xp: 0, level: 1, hunger: 100, happiness: 80, lastFed: Date.now() })
  const [state, setState] = useState<PetState>("idle")
  const [showPanel, setShowPanel] = useState(false)
  const [showTypePicker, setShowTypePicker] = useState(false)
  const [showFoodMenu, setShowFoodMenu] = useState(false)
  const [showHelp, setShowHelp] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([{ role: "assistant", content: "你来啦！林间的小伙伴等你好久了~ 🌿" }])
  const [input, setInput] = useState("")
  const [sending, setSending] = useState(false)
  const [idleAction, setIdleAction] = useState<{ emoji: string; text: string } | null>(null)
  const [floatingHeart, setFloatingHeart] = useState(false)
  const [particles, setParticles] = useState<Particle[]>([])
  const [ambientParticles, setAmbientParticles] = useState<Particle[]>([])
  const [trailParticles, setTrailParticles] = useState<Particle[]>([])
  const [eyeOffset, setEyeOffset] = useState({ x: 0, y: 0 })
  const [isHovered, setIsHovered] = useState(false)
  const [gestureHint, setGestureHint] = useState<string | null>(null)
  const [showToyBox, setShowToyBox] = useState(false)
  const [hoveredToy, setHoveredToy] = useState<string | null>(null)
  const [showHeaderMenu, setShowHeaderMenu] = useState(false)
  const chatEndRef = useRef<HTMLDivElement>(null)
  const hungerRef = useRef<ReturnType<typeof setInterval>>(null!)
  const idleRef = useRef<ReturnType<typeof setTimeout>>(null!)
  const longPressRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const clickCountRef = useRef(0)
  const clickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const dragSpeedRef = useRef(0)

  useEffect(() => {
    setMounted(true)
    const saved = loadPetData(); setPet(saved); setState(saved.hunger < 25 ? "sad" : "idle")
    setPetPos({ x: window.innerWidth - 120, y: window.innerHeight - 140 })
  }, [])

  useEffect(() => {
    const fn = () => setPet((p) => {
      const e = Date.now() - p.lastFed; const hd = Math.floor(e / 60000) * 2
      const nh = Math.max(0, p.hunger - (hd > 0 ? hd : 0))
      const nha = nh < 25 ? Math.max(0, p.happiness - 1) : p.happiness
      const u = { ...p, hunger: nh, happiness: nha, lastFed: Date.now() }; savePetData(u); return u
    })
    fn(); hungerRef.current = setInterval(fn, 60000); return () => clearInterval(hungerRef.current)
  }, [])

  useEffect(() => {
    const s = () => { idleRef.current = setTimeout(() => { const a = IDLE_ACTIONS[Math.floor(Math.random() * IDLE_ACTIONS.length)]; setIdleAction(a); setTimeout(() => setIdleAction(null), 2800); s() }, 12000 + Math.random() * 18000) }
    s(); return () => clearTimeout(idleRef.current)
  }, [])

  useEffect(() => {
    if (pet.hunger < 25 && !["eating", "sleeping", "thinking", "jumping"].includes(state)) setState("sad")
    else if (state === "sad" && pet.hunger >= 25) setState("idle")
  }, [pet.hunger, state])

  useEffect(() => { const t = setInterval(() => setPet(loadPetData()), 30000); return () => clearInterval(t) }, [])
  useEffect(() => { 
    const h = (e: Event) => { 
      const detail = (e as CustomEvent).detail
      if (detail?.levelUps && detail.levelUps > 0) {
        setState("levelup")
        setMessages(p => [...p, { role: "assistant", content: `🎉 恭喜！我升级到 Lv.${detail.level} 啦！谢谢主人的陪伴~` }])
        const newParticles: Particle[] = []
        for (let i = 0; i < 12; i++) {
          newParticles.push({
            id: Date.now() + i,
            x: Math.random() * 60 + 20,
            y: Math.random() * 40 + 30,
            color: ["#ffd700", "#ff69b4", "#98fb98", "#87ceeb", "#ffaa00"][Math.floor(Math.random() * 5)],
            size: Math.random() * 5 + 2,
            delay: Math.random() * 0.5,
          })
        }
        setParticles(newParticles)
        setTimeout(() => setParticles([]), 1500)
        setTimeout(() => setState("excited"), 2000)
        setTimeout(() => setState("idle"), 4000)
      }
      setPet(loadPetData()) 
    }
    window.addEventListener("pet-xp-update", h); return () => window.removeEventListener("pet-xp-update", h) 
  }, [])
  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: "smooth" }) }, [messages])

  const createParticles = useCallback(() => {
    const newParticles: Particle[] = []
    for (let i = 0; i < 8; i++) {
      newParticles.push({
        id: Date.now() + i,
        x: Math.random() * 60 + 20,
        y: Math.random() * 40 + 30,
        color: ["#ffd700", "#ff69b4", "#98fb98", "#87ceeb"][Math.floor(Math.random() * 4)],
        size: Math.random() * 4 + 2,
        delay: Math.random() * 0.5,
      })
    }
    setParticles(newParticles)
    setTimeout(() => setParticles([]), 1500)
  }, [])

  // Ambient particles - periodic floating sparkles around the pet
  useEffect(() => {
    if (!mounted) return
    const spawnAmbient = () => {
      if (showPanel || showHelp) return
      const count = Math.floor(Math.random() * 2) + 1
      const newAmbient: Particle[] = []
      for (let i = 0; i < count; i++) {
        newAmbient.push({
          id: Date.now() + i + Math.random(),
          x: Math.random() * 70 + 10,
          y: Math.random() * 50 + 40,
          color: ["#ffd700", "#ff69b4", "#98fb98", "#87ceeb", "#fffacd"][Math.floor(Math.random() * 5)],
          size: Math.random() * 3 + 1.5,
          delay: 0,
        })
      }
      setAmbientParticles(prev => [...prev, ...newAmbient])
      setTimeout(() => setAmbientParticles(prev => prev.filter(p => !newAmbient.includes(p))), 3000)
    }
    const interval = setInterval(spawnAmbient, 4000 + Math.random() * 3000)
    return () => clearInterval(interval)
  }, [mounted, showPanel, showHelp])

  // Eye-following cursor effect
  useEffect(() => {
    if (!mounted) return
    const onMove = (e: MouseEvent) => {
      const petEl = petDragRef.current
      if (!petEl) return
      const rect = petEl.getBoundingClientRect()
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      const dx = e.clientX - cx
      const dy = e.clientY - cy
      const dist = Math.sqrt(dx * dx + dy * dy)
      const maxOffset = 6
      if (dist < 200) {
        setEyeOffset({
          x: Math.max(-maxOffset, Math.min(maxOffset, (dx / dist) * maxOffset)),
          y: Math.max(-maxOffset, Math.min(maxOffset, (dy / dist) * maxOffset * 0.6)),
        })
      }
    }
    window.addEventListener("mousemove", onMove)
    return () => window.removeEventListener("mousemove", onMove)
  }, [mounted])

  // Enhanced drag handler with gesture detection
  useEffect(() => {
    if (!mounted) return; const el = petDragRef.current; if (!el) return

    const onDown = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest("button,input,textarea,a")) return
      if (e.button !== 0) return
      petDrag.current = { on: true, ox: e.clientX, oy: e.clientY, moved: false, lastTime: Date.now(), vx: 0, vy: 0 }

      // Long press detection - 500ms hold without moving = petting
      longPressRef.current = setTimeout(() => {
        if (!petDrag.current.moved && petDrag.current.on) {
          petDrag.current.on = false
          setState("happy"); setFloatingHeart(true); createParticles()
          setPet((p) => { const u = { ...p, happiness: Math.min(100, p.happiness + 5) }; savePetData(u); return u })
          setGestureHint("💕 被摸摸了~")
          setTimeout(() => setGestureHint(null), 1500)
          setTimeout(() => { setFloatingHeart(false); setState("idle") }, 2000)
        }
      }, 500)
    }

    const onMove = (e: MouseEvent) => {
      if (!petDrag.current.on) return
      const dx = e.clientX - petDrag.current.ox
      const dy = e.clientY - petDrag.current.oy
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        petDrag.current.moved = true
        if (longPressRef.current) { clearTimeout(longPressRef.current); longPressRef.current = null }
      }
      const now = Date.now()
      const dt = now - petDrag.current.lastTime
      if (dt > 0) {
        petDrag.current.vx = dx / dt
        petDrag.current.vy = dy / dt
        const speed = Math.sqrt(petDrag.current.vx ** 2 + petDrag.current.vy ** 2)
        dragSpeedRef.current = speed

        // Trail particles when dragging
        if (speed > 0.3 && Math.random() > 0.5) {
          const trailP: Particle = {
            id: now + Math.random(),
            x: Math.random() * 60 + 15,
            y: Math.random() * 40 + 30,
            color: ["#ffd700", "#ff69b4", "#98fb98", "#87ceeb"][Math.floor(Math.random() * 4)],
            size: Math.random() * 3 + 1.5,
            delay: 0,
          }
          setTrailParticles(prev => [...prev.slice(-8), trailP])
          setTimeout(() => setTrailParticles(prev => prev.filter(p => p.id !== trailP.id)), 600)
        }
      }
      petDrag.current.lastTime = now
      setPetPos(prev => ({ x: prev.x + dx, y: prev.y + dy }))
      petDrag.current.ox = e.clientX; petDrag.current.oy = e.clientY
    }

    const onUp = () => {
      if (longPressRef.current) { clearTimeout(longPressRef.current); longPressRef.current = null }
      if (petDrag.current.on) {
        petDrag.current.on = false
        if (petDrag.current.moved) {
          setPetPos((prev) => { try { localStorage.setItem("forest-pet-pos", JSON.stringify(prev)) } catch {}; return prev })
          // Check drag velocity - if fast, make pet dizzy
          const speed = dragSpeedRef.current
          if (speed > 2.5) {
            setState("dizzy")
            setGestureHint("💫 好晕啊~")
            setTimeout(() => setGestureHint(null), 2000)
            setTimeout(() => setState("idle"), 3000)
          }
        }
      }
    }

    // Double click detection on the pet body
    const onDoubleClick = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest("button,input,textarea,a")) return
      e.preventDefault()
      setState("dancing"); createParticles()
      setGestureHint("🎵 开心跳舞~")
      setPet((p) => { const u = { ...p, happiness: Math.min(100, p.happiness + 8) }; savePetData(u); return u })
      setTimeout(() => setGestureHint(null), 2500)
      setTimeout(() => setState("excited"), 2500)
      setTimeout(() => setState("idle"), 4000)
    }

    el.addEventListener("mousedown", onDown)
    el.addEventListener("dblclick", onDoubleClick)
    window.addEventListener("mousemove", onMove)
    window.addEventListener("mouseup", onUp)
    return () => {
      el.removeEventListener("mousedown", onDown)
      el.removeEventListener("dblclick", onDoubleClick)
      window.removeEventListener("mousemove", onMove)
      window.removeEventListener("mouseup", onUp)
    }
  }, [mounted, createParticles])

  const feed = useCallback((food: FoodItem) => {
    setState("eating"); setShowFoodMenu(false)
    setPet((p) => { const u = { ...p, hunger: Math.min(100, p.hunger + food.hunger), happiness: Math.min(100, p.happiness + food.happiness + 2), lastFed: Date.now() }; savePetData(u); return u })
    setMessages((p) => [...p, { role: "user", content: "喂了 " + food.emoji + " " + food.name }, { role: "assistant", content: food.emoji + " " + food.message + " 💕" }])
    setFloatingHeart(true); createParticles()
    setTimeout(() => { setFloatingHeart(false); setState("jumping") }, 600)
    setTimeout(() => setState("excited"), 1000)
    setTimeout(() => setState("idle"), 3000)
  }, [createParticles])

  const petPet = useCallback(() => {
    setState("happy"); setFloatingHeart(true); createParticles()
    setPet((p) => { const u = { ...p, happiness: Math.min(100, p.happiness + 5) }; savePetData(u); return u })
    setTimeout(() => setFloatingHeart(false), 1200)
    setTimeout(() => setState("idle"), 2500)
  }, [createParticles])

  const sendMessage = useCallback(async () => {
    if (!input.trim() || sending) return
    const text = input.trim(); setInput(""); setSending(true)
    const nm = [...messages, { role: "user" as const, content: text }]; setMessages(nm); setState("thinking")
    try {
      const res = await fetch("/api/emotion-chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ emotion: pet.hunger < 25 ? "饿了" : "开心", message: text, history: nm.map(m => ({ role: m.role, content: m.content })) }) })
      if (!res.ok) throw new Error()
      const json = await res.json()
      setMessages(p => [...p, { role: "assistant", content: json.data?.reply ?? "唔…也不知道说什么了~" }])
      setState("happy"); createParticles(); setTimeout(() => setState("idle"), 2000)
    } catch { setMessages(p => [...p, { role: "assistant", content: "走神了… 林间的风太大了 🍃" }]); setState("idle") }
    finally { setSending(false) }
  }, [input, sending, messages, pet.hunger, createParticles])

  const changeType = useCallback((t: PetType) => {
    const nd = { ...loadPetData(), type: t }; savePetData(nd); setPet(nd)
    setShowTypePicker(false); setState("excited"); setTimeout(() => setState("idle"), 2500)
  }, [])

  const togglePanel = useCallback(() => { setShowPanel(p => !p); if (showPanel) { setShowTypePicker(false); setShowFoodMenu(false) } }, [showPanel])

  const toggleHelp = useCallback(() => {
    setShowHelp(h => !h)
    if (!showHelp) { setShowPanel(false); setShowTypePicker(false); setShowFoodMenu(false) }
  }, [showHelp])

  const makeJump = useCallback(() => {
    setState("jumping")
    setTimeout(() => setState("excited"), 800)
    setTimeout(() => setState("idle"), 2000)
  }, [])

  if (!mounted) return <style>{A}</style>

  const p = PETS[pet.type]
  const hungry = pet.hunger < 25 && !showPanel

  return (<>
    <style>{A}</style>
    <div ref={petDragRef} className="fixed z-50 flex items-end gap-0" style={{ left: petPos.x + "px", top: petPos.y + "px", cursor: petDrag.current.on ? "grabbing" : "grab" }}>

      <div className="relative flex flex-col items-end gap-2">
        <div className="flex items-end gap-1.5 relative select-none">
          {/* 宠物本体 */}
          <div className="relative cursor-grab" onMouseEnter={() => setIsHovered(true)} onMouseLeave={() => setIsHovered(false)}>
            <div className="w-[64px] h-[72px] relative">
              <PetEmoji type={pet.type} state={state} eyeOffset={eyeOffset} />
              {ambientParticles.map(p => (
                <div key={p.id} className="absolute rounded-full f23 pointer-events-none" style={{ left: p.x + "px", top: p.y + "px", width: p.size + "px", height: p.size + "px", background: p.color, ['--dx' as any]: (Math.random() * 20 - 10) + 'px' }} />
              ))}
              {trailParticles.map(p => (
                <div key={p.id} className="absolute rounded-full f24 pointer-events-none" style={{ left: p.x + "px", top: p.y + "px", width: p.size + "px", height: p.size + "px", background: p.color }} />
              ))}
              {particles.map(p => (<div key={p.id} className="absolute rounded-full f6 pointer-events-none" style={{ left: p.x + "px", top: p.y + "px", width: p.size + "px", height: p.size + "px", background: p.color, animationDelay: p.delay + "s" }} />))}
              {floatingHeart && <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 text-lg f6 pointer-events-none">💕</span>}
            </div>
            <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full px-2 py-0.5 text-[9px] font-bold shadow-md border whitespace-nowrap opacity-0 hover:opacity-100 transition-opacity" style={{ background: "var(--bg-card)", color: "var(--sage-dark)", borderColor: "var(--sage-light)" }}>Lv.{pet.level}</div>
          </div>

          {/* 聊天气泡按钮 */}
          <div className="relative mb-1">
            <button
              onClick={togglePanel}
              className={"w-8 h-8 rounded-xl shadow-md border flex items-center justify-center transition-all " + (showPanel ? "scale-110" : "hover:scale-105")}
              style={{
                background: showPanel ? "var(--sage)" : "var(--bg-card)",
                borderColor: showPanel ? "var(--sage)" : "var(--sage-light)",
              }}
              title="聊天"
            >
              <MessageCircle className="w-4 h-4" style={{ color: showPanel ? "white" : "var(--sage-dark)" }} />
            </button>
            {messages.length > 1 && !showPanel && (
              <div className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full" style={{ background: "var(--rose)", border: "2px solid var(--bg-card)" }} />
            )}
          </div>
        </div>

        {(idleAction || hungry) && !showPanel && !showHelp && (
          <div className="absolute top-0 left-0 -translate-x-1/2 -translate-y-1/2 rounded-xl shadow-lg border px-2.5 py-1 text-xs flex items-center gap-1.5 animate-in fade-in pointer-events-none z-10 whitespace-nowrap" style={{ background: hungry ? "var(--terracotta-light)" : "var(--bg-card)", borderColor: hungry ? "var(--terracotta)" : "var(--border)", color: hungry ? "var(--terracotta)" : "var(--text)" }}>
            {hungry ? "🥺 好饿……" : <><span>{idleAction!.emoji}</span> {idleAction!.text}</>}
          </div>
        )}
        {gestureHint && (<div className="absolute top-0 left-0 -translate-x-1/2 -translate-y-1/2 rounded-xl shadow-lg border px-3 py-1 text-xs flex items-center gap-1.5 animate-in fade-in zoom-in pointer-events-none z-20 whitespace-nowrap" style={{ background: "var(--lavender-light)", borderColor: "var(--lavender)", color: "var(--lavender)" }}>{gestureHint}</div>)}
      </div>

      {/* 对话框 - 在聊天按钮旁边 */}
      {showPanel && (<div className="w-72 h-[28rem] rounded-2xl shadow-2xl flex flex-col overflow-visible ml-2" style={{ background: "var(--bg-card)", border: "1px solid var(--sage-light)", animation: 'bounceIn 0.2s ease-out' }}>
        <div className="px-4 py-3 border-b relative overflow-visible rounded-t-2xl" style={{ background: "linear-gradient(135deg, var(--sage-dark), var(--sage))", borderColor: "var(--sage-light)" }}>
          <div className="absolute top-0 right-0 w-16 h-16 rounded-full opacity-10" style={{ background: "var(--sage-light)", transform: "translate(30%, -30%)" }} />
          <div className="flex items-center justify-between relative z-10">
            <div className="flex items-center gap-2 relative">
              <div className="relative">
                <button
                  onClick={() => setShowHeaderMenu(p => !p)}
                  className={"text-lg transition-all " + (showHeaderMenu ? "scale-110" : "hover:scale-105")}
                  title="功能菜单"
                >
                  {p.emoji}
                </button>
                {showHeaderMenu && (
                  <div className="absolute top-1/2 right-full -translate-y-1/2 z-[100]" style={{ animation: 'bounceIn 0.2s ease-out' }}>
                    <div className="relative" style={{ width: '180px', height: '180px' }}>
                      {[
                        { key: "feed", icon: "🍓", label: "喂食", angle: -55, onClick: () => { setShowFoodMenu(p => !p); setShowTypePicker(false); setShowHelp(false) }, active: showFoodMenu, urgent: pet.hunger < 25 },
                        { key: "pet", icon: "🤚", label: "摸摸", angle: -33, onClick: () => { petPet(); setShowHeaderMenu(false) }, active: false, urgent: false },
                        { key: "jump", icon: "🐾", label: "让它跳", angle: -11, onClick: () => { makeJump(); setShowHeaderMenu(false) }, active: false, urgent: false },
                        { key: "type", icon: "🎨", label: "换伙伴", angle: 11, onClick: () => { setShowTypePicker(p => !p); setShowFoodMenu(false); setShowHelp(false) }, active: showTypePicker, urgent: false },
                        { key: "sleep", icon: "🌙", label: state === "sleeping" ? "唤醒" : "睡觉", angle: 33, onClick: () => { setState(s => s === "sleeping" ? "idle" : "sleeping"); setShowHeaderMenu(false) }, active: state === "sleeping", urgent: false },
                        { key: "help", icon: "❓", label: "帮助", angle: 55, onClick: () => { setShowHelp(p => !p); setShowFoodMenu(false); setShowTypePicker(false) }, active: showHelp, urgent: false },
                      ].map((toy, i) => {
                        const rad = (toy.angle * Math.PI) / 180
                        const radius = 70
                        const x = -15 - Math.cos(rad) * radius
                        const y = Math.sin(rad) * radius
                        return (
                          <div key={toy.key} className="absolute" style={{
                            left: `calc(100% + ${x}px)`,
                            top: `calc(50% + ${y}px - 14px)`,
                            animationDelay: `${i * 0.03}s`,
                            animation: 'bounceIn 0.2s ease-out both',
                          }}>
                            <button
                              onClick={(e) => { e.stopPropagation(); toy.onClick() }}
                              className={"w-7 h-7 rounded-full shadow-md border flex items-center justify-center text-xs transition-all hover:scale-110 " + (toy.urgent ? "animate-bounce" : "")}
                              style={{
                                background: toy.active ? "var(--sage-light)" : toy.urgent ? "var(--terracotta-light)" : "var(--bg-card)",
                                borderColor: toy.active ? "var(--sage)" : toy.urgent ? "var(--terracotta)" : "var(--border)",
                              }}
                              onMouseEnter={() => setHoveredToy(toy.key)}
                              onMouseLeave={() => setHoveredToy(null)}
                            >
                              {toy.icon}
                            </button>
                            {hoveredToy === toy.key && !showFoodMenu && !showTypePicker && !showHelp && (
                              <div className="absolute right-full top-1/2 -translate-y-1/2 mr-1 rounded-md shadow-md border px-1.5 py-0.5 text-[10px] font-medium whitespace-nowrap pointer-events-none z-40" style={{ background: "var(--bg-card)", borderColor: "var(--border-light)", color: "var(--text)", animation: 'bounceIn 0.15s ease-out' }}>
                                {toy.label}
                              </div>
                            )}
                            {/* 食物菜单 - 在喂食按钮左侧 */}
                            {toy.key === 'feed' && showFoodMenu && (
                              <div className="absolute right-full top-1/2 -translate-y-1/2 mr-2 rounded-2xl shadow-2xl p-3 min-w-[200px]" style={{ background: "var(--bg-card)", border: "1px solid var(--sage-light)", animation: 'bounceIn 0.2s ease-out' }}>
                                <p className="text-xs font-medium mb-2 text-center" style={{ color: "var(--sage-dark)" }}>林间美味 🍽️</p>
                                <div className="grid grid-cols-2 gap-1.5">
                                  {FOODS.map(f => (<button key={f.name} onClick={(e) => { e.stopPropagation(); feed(f) }} className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm transition-colors text-left" style={{ color: "var(--text)" }} onMouseEnter={e => { e.currentTarget.style.background = "var(--sage-light)" }} onMouseLeave={e => { e.currentTarget.style.background = "transparent" }}><span className="text-base">{f.emoji}</span><div><span className="text-[10px]">{f.name}</span><span className="text-[8px] block" style={{ color: "var(--text-light)" }}>+{f.hunger}🍓 +{f.happiness}💗</span></div></button>))}
                                </div>
                              </div>
                            )}
                            {/* 换伙伴面板 - 在换伙伴按钮左侧 */}
                            {toy.key === 'type' && showTypePicker && (
                              <div className="absolute right-full top-1/2 -translate-y-1/2 mr-2 w-72 max-h-[360px] rounded-2xl shadow-2xl flex flex-col overflow-hidden" style={{ background: "var(--bg-card)", border: "1px solid var(--sage-light)", animation: 'bounceIn 0.2s ease-out' }}>
                                <div className="flex items-center justify-between px-3 py-2 border-b" style={{ background: "linear-gradient(135deg, var(--sage-dark), var(--sage))", borderColor: "var(--sage-light)" }}>
                                  <div className="flex items-center gap-1.5">
                                    <Palette className="w-3.5 h-3.5 text-white" />
                                    <span className="font-semibold text-xs text-white">选一个林间小伙伴</span>
                                  </div>
                                  <button onClick={(e) => { e.stopPropagation(); setShowTypePicker(false) }} className="text-white/70 hover:text-white"><X className="w-3.5 h-3.5" /></button>
                                </div>
                                <div className="flex-1 overflow-y-auto px-3 py-2">
                                  <div className="grid grid-cols-4 gap-2">
                                    {(Object.entries(PETS) as [PetType, typeof PETS[PetType]][]).map(([k, v]) => {
                                      const active = pet.type === k
                                      return (
                                        <button key={k} onClick={(e) => { e.stopPropagation(); changeType(k) }} className={"flex flex-col items-center gap-1 rounded-xl p-2 transition-all " + (active ? "ring-2 scale-110" : "hover:scale-105")} style={active ? { background: "var(--sage-light)", "--tw-ring-color": "var(--sage)" } as React.CSSProperties : { background: "var(--bg-soft)" }}>
                                          <span className="text-2xl">{v.emoji}</span>
                                          <span className="text-[9px]" style={{ color: "var(--text-muted)" }}>{v.label}</span>
                                        </button>
                                      )
                                    })}
                                  </div>
                                </div>
                              </div>
                            )}
                            {/* 帮助面板 - 在帮助按钮左侧 */}
                            {toy.key === 'help' && showHelp && (
                              <div className="absolute right-full top-1/2 -translate-y-1/2 mr-2 w-72 max-h-[360px] rounded-2xl shadow-2xl flex flex-col overflow-hidden" style={{ background: "var(--bg-card)", border: "1px solid var(--sage-light)", animation: 'bounceIn 0.2s ease-out' }}>
                                <div className="flex items-center justify-between px-3 py-2 border-b" style={{ background: "linear-gradient(135deg, var(--lavender), var(--sage))", borderColor: "var(--sage-light)" }}>
                                  <div className="flex items-center gap-1.5">
                                    <HelpCircle className="w-3.5 h-3.5 text-white" />
                                    <span className="font-semibold text-xs text-white">帮助中心</span>
                                  </div>
                                  <button onClick={(e) => { e.stopPropagation(); setShowHelp(false) }} className="text-white/70 hover:text-white"><X className="w-3.5 h-3.5" /></button>
                                </div>
                                <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2">
                                  {HELP_SECTIONS.map((section, i) => (
                                    <div key={i} className="rounded-xl p-2" style={{ background: "var(--bg-soft)", border: "1px solid var(--border-light)" }}>
                                      <div className="flex items-center gap-1.5 mb-1">
                                        <span className="text-sm">{section.icon}</span>
                                        <span className="text-[10px] font-semibold" style={{ color: "var(--sage-dark)" }}>{section.title}</span>
                                      </div>
                                      <div className="space-y-0.5">
                                        {section.items.map((item, j) => (
                                          <p key={j} className="text-[10px] leading-relaxed whitespace-pre-line" style={{ color: "var(--text-muted)" }}>{item}</p>
                                        ))}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                )}
                {pet.hunger < 25 && !showHeaderMenu && (
                  <div className="absolute -top-1 -left-1 w-2.5 h-2.5 rounded-full animate-pulse" style={{ background: "var(--terracotta)", border: "2px solid var(--sage)" }} />
                )}
              </div>
              <span className="font-semibold text-sm text-white">{p.label}</span>
              <span className="text-xs px-1.5 py-0.5 rounded-full font-medium" style={{ background: "rgba(255,255,255,0.25)", color: "white" }}>Lv.{pet.level}</span>
            </div>
            <button onClick={togglePanel} className="text-white/70 hover:text-white transition-colors"><X className="w-3.5 h-3.5" /></button>
          </div>
          <div className="mt-2 space-y-1 relative z-10">
            {[
              { i: "🍓", v: pet.hunger, c: pet.hunger > 60 ? "var(--sage)" : (pet.hunger > 25 ? "var(--amber)" : "var(--terracotta)") },
              { i: "💗", v: pet.happiness, c: pet.happiness > 60 ? "var(--rose)" : (pet.happiness > 30 ? "var(--terracotta)" : "var(--terracotta)") },
              { i: "⭐", v: Math.round(pet.xp / XP_PER_LEVEL * 100), c: "var(--sage-dark)" },
            ].map((s, i) => (
              <div key={i} className="flex items-center gap-1.5 text-[9px]">
                <span className="text-[10px]">{s.i}</span>
                <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "rgba(255,255,255,0.2)" }}>
                  <div className="h-full rounded-full transition-all duration-700" style={{ width: s.v + "%", background: s.c }} />
                </div>
                <span className="w-7 text-right text-white/70">{i < 2 ? s.v : (pet.xp + "/" + XP_PER_LEVEL)}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2">
          {messages.map((msg, i) => (<div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}><div className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm leading-relaxed ${msg.role === "user" ? "text-white rounded-br-md" : "rounded-bl-md"}`} style={msg.role === "user" ? { background: "var(--sage-dark)" } : { background: "var(--bg-soft)", color: "var(--text)", border: "1px solid var(--sage-light)" }}>{msg.role === "assistant" && <span className="mr-1">{p.emoji}</span>}{msg.content}</div></div>))}
          {sending && <div className="flex justify-start w-full"><div className="rounded-2xl rounded-bl-md px-2 py-2 w-full" style={{ background: "transparent", border: "none" }}><ThinkingLoader message="loading.." /></div></div>}
          <div ref={chatEndRef} />
        </div>
        <div className="border-t p-2 flex gap-2 rounded-b-2xl" style={{ borderColor: "var(--sage-light)", background: "var(--bg-card)" }}>
          <input className="flex-1 rounded-xl border px-3 py-2 text-sm outline-none transition-all" style={{ borderColor: "var(--sage-light)", background: "var(--bg-soft)", color: "var(--text)" }} placeholder="说说话…" value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === "Enter") sendMessage() }} disabled={sending} />
          <button onClick={sendMessage} disabled={sending || !input.trim()} className="rounded-xl text-white px-3 py-2 transition-all disabled:opacity-40" style={{ background: "var(--sage-dark)" }}><MessageCircle className="w-4 h-4" /></button>
        </div>
      </div>)}
    </div>
  </>)
}
