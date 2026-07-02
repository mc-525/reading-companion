"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { MessageCircle, ChevronDown } from "lucide-react"

type PetType = "doll" | "cloud" | "fire" | "mushroom" | "flower" | "book"
type PetState = "idle" | "sleeping" | "happy" | "thinking" | "eating" | "sad"

interface PetData { type: PetType; xp: number; level: number; hunger: number; happiness: number; lastFed: number }
interface ChatMessage { role: "user" | "assistant"; content: string }

const PETS: Record<PetType, { label: string; emoji: string; body: string; dark: string; light: string; blush: string }> = {
  doll:     { label: "晴天娃娃", emoji: "🧸", body: "#f5f2eb", dark: "#c8bfb0", light: "#ffffff", blush: "#e0d0d4" },
  cloud:    { label: "小云朵", emoji: "☁️", body: "#e8e4dc", dark: "#c8c4b8", light: "#f5f2eb", blush: "#ddd4e0" },
  fire:     { label: "小火人", emoji: "🔥", body: "#e0c8b0", dark: "#c08060", light: "#f0d8c0", blush: "#e8c0b0" },
  mushroom: { label: "小蘑菇", emoji: "🍄", body: "#d0c8b8", dark: "#b0a898", light: "#e8e0d4", blush: "#e0d0d4" },
  flower:   { label: "小花花", emoji: "🌸", body: "#e8d8d4", dark: "#c0a0a8", light: "#f5e8e4", blush: "#e8d0d8" },
  book:     { label: "小书本", emoji: "📖", body: "#d8d4c8", dark: "#a09888", light: "#f0ede4", blush: "#e0d8c8" },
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
]

function loadPetData(): PetData {
  if (typeof window === "undefined") return { type: "doll", xp: 0, level: 1, hunger: 100, happiness: 80, lastFed: Date.now() }
  try { const r = localStorage.getItem(STORAGE_KEY); if (r) return JSON.parse(r) } catch {}
  return { type: "doll", xp: 0, level: 1, hunger: 100, happiness: 80, lastFed: Date.now() }
}
function savePetData(d: PetData) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(d)) } catch {} }

export function addPetXp(amount: number) {
  if (typeof window === "undefined") return
  const d = loadPetData(); d.xp += amount
  while (d.xp >= XP_PER_LEVEL) { d.xp -= XP_PER_LEVEL; d.level += 1 }
  savePetData(d); window.dispatchEvent(new CustomEvent("pet-xp-update", { detail: d }))
}
export const PET_XP_ACTIONS = { READING: 20, EMOTION: 10, REFLECTION: 15, BOOKSHELF: 5 } as const

const A = `
@keyframes a0{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
@keyframes a1{0%,100%{transform:scale(1)}25%,75%{transform:scale(0.9)}50%{transform:scale(1.12)}}
@keyframes a2{0%,100%{transform:translateY(0)scale(1)}50%{transform:translateY(-1px)scale(0.97)}}
@keyframes a3{0%,100%{transform:translateY(0)}50%{transform:translateY(-2px)}}
@keyframes a4{0%,100%{transform:rotate(0)scale(1)}25%{transform:rotate(-8deg)scale(1.06)}75%{transform:rotate(8deg)scale(1.06)}}
@keyframes a5{0%{opacity:1;transform:translateY(0)scale(1)}100%{opacity:0;transform:translateY(-24px)scale(0.2)}}
@keyframes a6{0%,90%,100%{transform:scaleY(1)}95%{transform:scaleY(0.08)}}
.n0{animation:a0 2.5s ease-in-out infinite}
.n1{animation:a2 3.5s ease-in-out infinite}
.n2{animation:a3 1.8s ease-in-out infinite}
.n3{animation:a4 0.6s ease-in-out 3}
.n4{animation:a1 0.35s ease-in-out 4}
.n5{animation:a5 1s ease-out forwards}
.n6{animation:a6 2.5s ease-in-out infinite}
`

// --- SVG components for each pet ---

function DollSVG({ d, sl }: { d: typeof PETS[PetType]; sl: boolean }) {
  const o = sl ? 0.5 : 1
  return <g opacity={o}>
    {/* Body - hanging cloth */}
    <path d="M34,50 L30,78 Q34,82 38,78 L40,50 Z" fill={d.body} stroke={d.dark} strokeWidth="0.8" />
    <path d="M66,50 L70,78 Q66,82 62,78 L60,50 Z" fill={d.body} stroke={d.dark} strokeWidth="0.8" />
    <path d="M36,52 L64,52 L68,80 Q50,85 32,80 Z" fill={d.light} stroke={d.dark} strokeWidth="0.8" />
    {/* Head - round */}
    <circle cx="50" cy="32" r="22" fill="#ffffff" stroke={d.dark} strokeWidth="0.8" />
    {/* Top knot */}
    <circle cx="50" cy="12" r="4" fill={d.dark} opacity="0.4" />
    <line x1="50" y1="10" x2="50" y2="20" stroke={d.dark} strokeWidth="0.8" opacity="0.4" />
    {/* Blush cheeks */}
    <ellipse cx="36" cy="36" rx="5" ry="3" fill={d.blush} opacity="0.4" />
    <ellipse cx="64" cy="36" rx="5" ry="3" fill={d.blush} opacity="0.4" />
  </g>
}

function CloudSVG({ d, sl }: { d: typeof PETS[PetType]; sl: boolean }) {
  const o = sl ? 0.5 : 1
  return <g opacity={o}>
    <circle cx="34" cy="50" r="18" fill={d.body} stroke={d.dark} strokeWidth="0.8" />
    <circle cx="52" cy="36" r="22" fill={d.body} stroke={d.dark} strokeWidth="0.8" />
    <circle cx="68" cy="48" r="16" fill={d.body} stroke={d.dark} strokeWidth="0.8" />
    <circle cx="48" cy="52" r="17" fill={d.light} opacity="0.3" />
    {/* Tiny cloud details */}
    <circle cx="44" cy="44" r="12" fill={d.light} opacity="0.2" />
    {/* Blush */}
    <ellipse cx="38" cy="42" rx="4" ry="2.5" fill={d.blush} opacity="0.4" />
    <ellipse cx="62" cy="40" rx="4" ry="2.5" fill={d.blush} opacity="0.4" />
  </g>
}

function FireSVG({ d, sl }: { d: typeof PETS[PetType]; sl: boolean }) {
  const o = sl ? 0.5 : 1
  return <g opacity={o}>
    {/* Main flame body */}
    <path d="M50,10 Q30,38 30,56 Q30,74 50,78 Q70,74 70,56 Q70,38 50,10Z" fill={d.body} stroke={d.dark} strokeWidth="0.8" />
    {/* Inner flame */}
    <path d="M50,22 Q40,40 40,52 Q40,64 50,68 Q60,64 60,52 Q60,40 50,22Z" fill={d.light} opacity="0.5" />
    {/* Core glow */}
    <ellipse cx="50" cy="55" rx="12" ry="10" fill={d.light} opacity="0.3" />
    {/* Blush */}
    <ellipse cx="38" cy="45" rx="4" ry="2.5" fill={d.blush} opacity="0.5" />
    <ellipse cx="62" cy="45" rx="4" ry="2.5" fill={d.blush} opacity="0.5" />
  </g>
}

function MushroomSVG({ d, sl }: { d: typeof PETS[PetType]; sl: boolean }) {
  const o = sl ? 0.5 : 1
  return <g opacity={o}>
    {/* Stem */}
    <rect x="40" y="46" width="20" height="26" rx="8" fill={d.light} stroke={d.dark} strokeWidth="0.8" />
    {/* Cap */}
    <path d="M22,38 Q22,14 50,14 Q78,14 78,38 Z" fill={d.body} stroke={d.dark} strokeWidth="0.8" />
    {/* Cap inner */}
    <path d="M28,36 Q28,20 50,20 Q72,20 72,36 Z" fill={d.light} opacity="0.3" />
    {/* Spots */}
    <circle cx="38" cy="28" r="4.5" fill={d.light} opacity="0.5" />
    <circle cx="58" cy="30" r="3.5" fill={d.light} opacity="0.5" />
    <circle cx="48" cy="22" r="3" fill={d.light} opacity="0.5" />
    {/* Blush */}
    <ellipse cx="36" cy="44" rx="4" ry="2.5" fill={d.blush} opacity="0.4" />
    <ellipse cx="64" cy="44" rx="4" ry="2.5" fill={d.blush} opacity="0.4" />
  </g>
}

function FlowerSVG({ d, sl }: { d: typeof PETS[PetType]; sl: boolean }) {
  const o = sl ? 0.5 : 1
  return <g opacity={o}>
    {/* Stem */}
    <line x1="50" y1="52" x2="50" y2="78" stroke={d.dark} strokeWidth="2" opacity="0.5" />
    {/* Leaf */}
    <ellipse cx="40" cy="66" rx="8" ry="4" fill={d.body} stroke={d.dark} strokeWidth="0.5" transform="rotate(-20,40,66)" opacity="0.6" />
    {/* Petals */}
    <circle cx="50" cy="30" r="10" fill={d.body} stroke={d.dark} strokeWidth="0.5" />
    <circle cx="42" cy="24" r="10" fill={d.light} stroke={d.dark} strokeWidth="0.5" opacity="0.7" />
    <circle cx="58" cy="24" r="10" fill={d.light} stroke={d.dark} strokeWidth="0.5" opacity="0.7" />
    <circle cx="44" cy="37" r="10" fill={d.light} stroke={d.dark} strokeWidth="0.5" opacity="0.7" />
    <circle cx="56" cy="37" r="10" fill={d.light} stroke={d.dark} strokeWidth="0.5" opacity="0.7" />
    {/* Face area - center */}
    <circle cx="50" cy="31" r="10" fill={d.light} />
    {/* Blush */}
    <ellipse cx="44" cy="34" rx="3" ry="2" fill={d.blush} opacity="0.5" />
    <ellipse cx="56" cy="34" rx="3" ry="2" fill={d.blush} opacity="0.5" />
  </g>
}

function BookSVG({ d, sl }: { d: typeof PETS[PetType]; sl: boolean }) {
  const o = sl ? 0.5 : 1
  return <g opacity={o}>
    {/* Book body */}
    <rect x="28" y="22" width="44" height="52" rx="4" fill={d.body} stroke={d.dark} strokeWidth="1" />
    {/* Spine */}
    <line x1="28" y1="22" x2="28" y2="74" stroke={d.dark} strokeWidth="2" opacity="0.5" />
    {/* Pages edge */}
    <line x1="32" y1="22" x2="32" y2="74" stroke={d.light} strokeWidth="1" opacity="0.5" />
    <line x1="34" y1="22" x2="34" y2="74" stroke={d.light} strokeWidth="0.5" opacity="0.3" />
    {/* Cover detail */}
    <rect x="34" y="28" width="34" height="20" rx="2" fill={d.light} opacity="0.3" />
    {/* Bookmark ribbon */}
    <line x1="50" y1="22" x2="50" y2="14" stroke={d.blush} strokeWidth="2" />
    <polygon points="48,14 50,20 52,14" fill={d.blush} />
    {/* Blush */}
    <ellipse cx="40" cy="48" rx="4" ry="2.5" fill={d.blush} opacity="0.4" />
    <ellipse cx="60" cy="48" rx="4" ry="2.5" fill={d.blush} opacity="0.4" />
  </g>
}

function SpiritSVG({ type, state }: { type: PetType; state: PetState }) {
  const d = PETS[type]
  const sl = state === "sleeping"; const sa = state === "sad"
  const ha = state === "happy"; const ea = state === "eating"; const th = state === "thinking"
  const cls = sl ? "n1" : sa ? "n2" : ha ? "n3" : ea ? "n4" : "n0"

  const Body = () => {
    switch (type) {
      case "doll": return <DollSVG d={d} sl={sl} />
      case "cloud": return <CloudSVG d={d} sl={sl} />
      case "fire": return <FireSVG d={d} sl={sl} />
      case "mushroom": return <MushroomSVG d={d} sl={sl} />
      case "flower": return <FlowerSVG d={d} sl={sl} />
      case "book": return <BookSVG d={d} sl={sl} />
    }
  }

  const Eyes = () => sl
    ? <g><path d="M38,34Q42,31 46,34" fill="none" stroke={d.dark} strokeWidth="1.5" strokeLinecap="round" /><path d="M54,34Q58,31 62,34" fill="none" stroke={d.dark} strokeWidth="1.5" strokeLinecap="round" /></g>
    : sa
    ? <g><ellipse cx="42" cy="33" rx="3.2" ry="3.8" fill={d.dark} /><ellipse cx="58" cy="33" rx="3.2" ry="3.8" fill={d.dark} /><circle cx="43" cy="31.5" r="1.3" fill="white" /><circle cx="59" cy="31.5" r="1.3" fill="white" /></g>
    : <g><ellipse cx="42" cy="32" rx="4.5" ry="5.2" fill={d.dark} className="n6" style={{transformOrigin:"42px 32px"}} /><ellipse cx="58" cy="32" rx="4.5" ry="5.2" fill={d.dark} className="n6" style={{transformOrigin:"58px 32px"}} /><circle cx="43.5" cy="30" r="1.8" fill="white" /><circle cx="59.5" cy="30" r="1.8" fill="white" /></g>

  const Mouth = () => ha
    ? <path d="M44,43Q50,48 56,43" fill="none" stroke={d.dark} strokeWidth="1" strokeLinecap="round" />
    : sa ? <path d="M44,44Q50,41 56,44" fill="none" stroke={d.dark} strokeWidth="0.9" strokeLinecap="round" />
    : <path d="M45,43Q50,46 55,43" fill="none" stroke={d.dark} strokeWidth="0.9" strokeLinecap="round" />

  const Nose = () => <ellipse cx="50" cy="39" rx="2.5" ry="2" fill={d.dark} opacity="0.3" />
  const Zzz = () => sl ? <g fill="#9aaba0" opacity="0.8"><text x="62" y="18" fontSize="7" fontWeight="bold">z</text><text x="70" y="12" fontSize="8" fontWeight="bold">z</text><text x="80" y="5" fontSize="9" fontWeight="bold">z</text></g> : null
  const Think = () => th ? <g><circle cx="68" cy="18" r="2.5" fill="#b8a8c0" opacity="0.7" /><text x="74" y="14" fontSize="7">💭</text></g> : null

  return (
    <svg viewBox="0 0 100 90" className={`w-full h-full drop-shadow-lg ${cls}`}>
      <Body /><Eyes /><Nose /><Mouth /><Zzz /><Think />
    </svg>
  )
}

export function DesktopPet() {
  const [mounted, setMounted] = useState(false)
  const [petPos, setPetPos] = useState({ x: 0, y: 0 })
  const petDragRef = useRef<HTMLDivElement | null>(null)
  const petDrag = useRef({ on: false, ox: 0, oy: 0, moved: false })
  const [pet, setPet] = useState<PetData>({ type: "doll", xp: 0, level: 1, hunger: 100, happiness: 80, lastFed: Date.now() })
  const [state, setState] = useState<PetState>("idle")
  const [showPanel, setShowPanel] = useState(false)
  const [showTypePicker, setShowTypePicker] = useState(false)
  const [showFoodMenu, setShowFoodMenu] = useState(false)
  const [messages, setMessages] = useState<ChatMessage[]>([{ role: "assistant", content: "你来啦！林间的小伙伴等你好久了~ 🌿" }])
  const [input, setInput] = useState("")
  const [sending, setSending] = useState(false)
  const [idleAction, setIdleAction] = useState<{ emoji: string; text: string } | null>(null)
  const [floatingHeart, setFloatingHeart] = useState(false)
  const chatEndRef = useRef<HTMLDivElement>(null)
  const hungerRef = useRef<ReturnType<typeof setInterval>>(null!)
  const idleRef = useRef<ReturnType<typeof setTimeout>>(null!)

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
    if (pet.hunger < 25 && !["eating", "sleeping", "thinking"].includes(state)) setState("sad")
    else if (state === "sad" && pet.hunger >= 25) setState("idle")
  }, [pet.hunger, state])

  useEffect(() => { const t = setInterval(() => setPet(loadPetData()), 30000); return () => clearInterval(t) }, [])
  useEffect(() => { const h = () => setPet(loadPetData()); window.addEventListener("pet-xp-update", h); return () => window.removeEventListener("pet-xp-update", h) }, [])
  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: "smooth" }) }, [messages])

  useEffect(() => {
    if (!mounted) return; const el = petDragRef.current; if (!el) return
    const onDown = (e: MouseEvent) => { if ((e.target as HTMLElement).closest("button,input,textarea,a")) return; if (e.button !== 0) return; petDrag.current = { on: true, ox: e.clientX, oy: e.clientY, moved: false } }
    const onMove = (e: MouseEvent) => { if (!petDrag.current.on) return; const dx = e.clientX - petDrag.current.ox; const dy = e.clientY - petDrag.current.oy; if (Math.abs(dx) > 3 || Math.abs(dy) > 3) petDrag.current.moved = true; setPetPos(prev => ({ x: prev.x + dx, y: prev.y + dy })); petDrag.current.ox = e.clientX; petDrag.current.oy = e.clientY }
    const onUp = () => { if (petDrag.current.on) { petDrag.current.on = false; if (petDrag.current.moved) { setPetPos((prev) => { try { localStorage.setItem("forest-pet-pos", JSON.stringify(prev)) } catch {}; return prev }) } } }
    el.addEventListener("mousedown", onDown); window.addEventListener("mousemove", onMove); window.addEventListener("mouseup", onUp)
    return () => { el.removeEventListener("mousedown", onDown); window.removeEventListener("mousemove", onMove); window.removeEventListener("mouseup", onUp) }
  }, [mounted])

  const feed = useCallback((food: FoodItem) => {
    setState("eating"); setShowFoodMenu(false)
    setPet((p) => { const u = { ...p, hunger: Math.min(100, p.hunger + food.hunger), happiness: Math.min(100, p.happiness + food.happiness + 2), lastFed: Date.now() }; savePetData(u); return u })
    setMessages((p) => [...p, { role: "user", content: "喂了 " + food.emoji + " " + food.name }, { role: "assistant", content: food.emoji + " " + food.message + " 💕" }])
    setFloatingHeart(true); setTimeout(() => setFloatingHeart(false), 1200)
    setTimeout(() => setState("happy"), 500); setTimeout(() => setState("idle"), 2500)
  }, [])

  const petPet = useCallback(() => {
    setState("happy"); setFloatingHeart(true); setTimeout(() => setFloatingHeart(false), 1200)
    setPet((p) => { const u = { ...p, happiness: Math.min(100, p.happiness + 5) }; savePetData(u); return u })
    setTimeout(() => setState("idle"), 2000)
  }, [])

  const sendMessage = useCallback(async () => {
    if (!input.trim() || sending) return
    const text = input.trim(); setInput(""); setSending(true)
    const nm = [...messages, { role: "user" as const, content: text }]; setMessages(nm); setState("thinking")
    try {
      const res = await fetch("/api/emotion-chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ emotion: pet.hunger < 25 ? "饿了" : "开心", message: text, history: nm.map(m => ({ role: m.role, content: m.content })) }) })
      if (!res.ok) throw new Error()
      const json = await res.json()
      setMessages(p => [...p, { role: "assistant", content: json.data?.reply ?? "唔…也不知道说什么了~" }])
      setState("happy"); setTimeout(() => setState("idle"), 2000)
    } catch { setMessages(p => [...p, { role: "assistant", content: "走神了… 林间的风太大了 🍃" }]); setState("idle") }
    finally { setSending(false) }
  }, [input, sending, messages, pet.hunger])

  const changeType = useCallback((t: PetType) => {
    const nd = { ...loadPetData(), type: t }; savePetData(nd); setPet(nd)
    setShowTypePicker(false); setState("happy"); setTimeout(() => setState("idle"), 2000)
  }, [])

  const togglePanel = useCallback(() => { setShowPanel(p => !p); if (showPanel) { setShowTypePicker(false); setShowFoodMenu(false) } }, [showPanel])

  if (!mounted) return <style>{A}</style>

  const p = PETS[pet.type]
  const hungry = pet.hunger < 25 && !showPanel

  return (<>
    <style>{A}</style>
    <div ref={petDragRef} className="fixed z-50 flex-col items-end gap-2" style={{ left: petPos.x + "px", top: petPos.y + "px", cursor: petDrag.current.on ? "grabbing" : "grab" }}>

      {showPanel && (<div className="w-72 h-[28rem] rounded-2xl shadow-2xl flex flex-col overflow-hidden" style={{ background: "var(--bg-card)", border: "1px solid var(--sage-light)" }}>
        <div className="flex items-center justify-between px-4 py-3 border-b relative overflow-hidden" style={{ background: "linear-gradient(135deg, var(--sage-dark), var(--sage))", borderColor: "var(--sage-light)" }}>
          <div className="absolute top-0 right-0 w-16 h-16 rounded-full opacity-10" style={{ background: "var(--sage-light)", transform: "translate(30%, -30%)" }} />
          <div className="flex items-center gap-2 relative z-10"><span className="text-lg">{p.emoji}</span><span className="font-semibold text-sm text-white">{p.label}</span><span className="text-xs px-1.5 py-0.5 rounded-full font-medium" style={{ background: "rgba(255,255,255,0.25)", color: "white" }}>Lv.{pet.level}</span></div>
          <button onClick={togglePanel} className="text-white/70 hover:text-white transition-colors relative z-10"><ChevronDown className="w-4 h-4" /></button>
        </div>
        <div className="px-4 py-2 space-y-1.5 border-b" style={{ background: "var(--bg-soft)", borderColor: "var(--sage-light)" }}>
          {[
            { i: "🍓", v: pet.hunger, c: pet.hunger > 60 ? "var(--sage)" : (pet.hunger > 25 ? "var(--amber)" : "var(--terracotta)") },
            { i: "💗", v: pet.happiness, c: pet.happiness > 60 ? "var(--rose)" : (pet.happiness > 30 ? "var(--terracotta)" : "var(--terracotta)") },
            { i: "⭐", v: Math.round(pet.xp / XP_PER_LEVEL * 100), c: "var(--sage-dark)" },
          ].map((s, i) => (
            <div key={i} className="flex items-center gap-2 text-[10px]">
              <span>{s.i}</span>
              <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "var(--bg-hover)" }}>
                <div className="h-full rounded-full transition-all duration-700" style={{ width: s.v + "%", background: s.c }} />
              </div>
              <span className="w-8 text-right" style={{ color: "var(--text-muted)" }}>{i < 2 ? s.v : (pet.xp + "/" + XP_PER_LEVEL)}</span>
            </div>
          ))}
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2">
          {messages.map((msg, i) => (<div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}><div className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm leading-relaxed ${msg.role === "user" ? "text-white rounded-br-md" : "rounded-bl-md"}`} style={msg.role === "user" ? { background: "var(--sage-dark)" } : { background: "var(--bg-soft)", color: "var(--text)", border: "1px solid var(--sage-light)" }}>{msg.role === "assistant" && <span className="mr-1">{p.emoji}</span>}{msg.content}</div></div>))}
          {sending && <div className="flex justify-start"><div className="rounded-2xl rounded-bl-md px-3 py-2 text-sm" style={{ background: "var(--bg-soft)", border: "1px solid var(--sage-light)", color: "var(--text-muted)" }}>林间思考中…</div></div>}
          <div ref={chatEndRef} />
        </div>
        <div className="border-t p-2 flex gap-2" style={{ borderColor: "var(--sage-light)", background: "var(--bg-card)" }}>
          <input className="flex-1 rounded-xl border px-3 py-2 text-sm outline-none transition-all" style={{ borderColor: "var(--sage-light)", background: "var(--bg-soft)", color: "var(--text)" }} placeholder="说说话…" value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === "Enter") sendMessage() }} disabled={sending} />
          <button onClick={sendMessage} disabled={sending || !input.trim()} className="rounded-xl text-white px-3 py-2 transition-all disabled:opacity-40" style={{ background: "var(--sage-dark)" }}><MessageCircle className="w-4 h-4" /></button>
        </div>
      </div>)}

      {showFoodMenu && (<div className="rounded-2xl shadow-2xl p-3 mb-1 min-w-[210px]" style={{ background: "var(--bg-card)", border: "1px solid var(--sage-light)" }}><p className="text-xs font-medium mb-2 text-center" style={{ color: "var(--sage-dark)" }}>林间美味 🍽️</p><div className="grid grid-cols-2 gap-1.5">{FOODS.map(f => (<button key={f.name} onClick={() => feed(f)} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm transition-colors text-left" style={{ color: "var(--text)" }} onMouseEnter={e => { e.currentTarget.style.background = "var(--sage-light)" }} onMouseLeave={e => { e.currentTarget.style.background = "transparent" }}><span className="text-lg">{f.emoji}</span><div><span className="text-xs">{f.name}</span><span className="text-[9px] block" style={{ color: "var(--text-light)" }}>+{f.hunger}🍓 +{f.happiness}💗</span></div></button>))}</div></div>)}

      {showTypePicker && (<div className="rounded-2xl shadow-2xl p-3 mb-1" style={{ background: "var(--bg-card)", border: "1px solid var(--sage-light)" }}><p className="text-xs font-medium mb-2 text-center" style={{ color: "var(--text-muted)" }}>选一个林间小伙伴 🌿</p><div className="grid grid-cols-3 gap-1.5">{(Object.entries(PETS) as [PetType, typeof PETS[PetType]][]).map(([k, v]) => { const active = pet.type === k; return (<button key={k} onClick={() => changeType(k)} className={"flex flex-col items-center gap-0.5 rounded-xl p-2 transition-all " + (active ? "ring-2 scale-105" : "hover:bg-[var(--bg-hover)]")} style={active ? { background: "var(--sage-light)", "--tw-ring-color": "var(--sage)" } as React.CSSProperties : undefined}><span className="text-2xl">{v.emoji}</span><span className="text-[9px]" style={{ color: "var(--text-muted)" }}>{v.label}</span></button>)})}</div></div>)}

      <div className="flex items-end gap-2 relative select-none">
        <div className="flex flex-col gap-1.5 mb-1">
          <button onClick={() => setShowFoodMenu(p => !p)} className={"w-8 h-8 rounded-full shadow-md border flex items-center justify-center text-base transition-all " + (pet.hunger < 25 ? "bg-[var(--terracotta-light)] border-[var(--terracotta)] animate-bounce" : "bg-[var(--bg-card)] border-[var(--border)] hover:bg-[var(--bg-hover)]")} title="喂食">🍓</button>
          <button onClick={petPet} className="w-8 h-8 rounded-full shadow-md border flex items-center justify-center text-base transition-colors bg-[var(--bg-card)] border-[var(--border)] hover:bg-[var(--rose-light)]" title="摸摸">🤚</button>
          <button onClick={() => setShowTypePicker(p => !p)} className="w-8 h-8 rounded-full shadow-md border flex items-center justify-center text-base transition-colors bg-[var(--bg-card)] border-[var(--border)] hover:bg-[var(--bg-hover)]" title="换伙伴">🎨</button>
          <button onClick={() => setState(s => s === "sleeping" ? "idle" : "sleeping")} className="w-8 h-8 rounded-full shadow-md border flex items-center justify-center text-base transition-colors bg-[var(--bg-card)] border-[var(--border)] hover:bg-[var(--bg-hover)]" title="睡觉/唤醒">🌙</button>
        </div>
        <div className="relative cursor-pointer" onClick={togglePanel}><div className="w-[88px] h-[96px]"><SpiritSVG type={pet.type} state={state} /></div>{floatingHeart && <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 text-lg n5 pointer-events-none">💕</span>}<div className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full px-2 py-0.5 text-[9px] font-bold shadow-md border whitespace-nowrap opacity-0 hover:opacity-100 transition-opacity" style={{ background: "var(--bg-card)", color: "var(--sage-dark)", borderColor: "var(--sage-light)" }}>Lv.{pet.level}</div></div>
      </div>
      {idleAction && !showPanel && (<div className="absolute -top-8 right-2 rounded-xl shadow-lg border px-2.5 py-1 text-xs flex items-center gap-1.5 animate-in fade-in pointer-events-none z-10 whitespace-nowrap" style={{ background: "var(--bg-card)", borderColor: "var(--border)", color: "var(--text)" }}><span>{idleAction.emoji}</span> {idleAction.text}</div>)}
      {hungry && (<div className="absolute -top-7 left-1/2 -translate-x-1/2 rounded-xl px-2.5 py-1 text-xs flex items-center gap-1 animate-bounce whitespace-nowrap pointer-events-none shadow-md z-10" style={{ background: "var(--terracotta-light)", border: "1px solid var(--terracotta)", color: "var(--terracotta)" }}>🥺 好饿……</div>)}
    </div>
  </>)
}