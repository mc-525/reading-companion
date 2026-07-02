"use client"

export type PetType = "doll" | "cloud" | "fire" | "mushroom" | "flower" | "book"
export type PetState = "idle" | "sleeping" | "happy" | "thinking" | "eating" | "sad"

export interface PetColors {
  label: string; emoji: string
  body: string; dark: string; light: string; blush: string
}

export const PETS: Record<PetType, PetColors> = {
  doll:     { label: "晴天娃娃", emoji: "🧸", body: "#f5f2eb", dark: "#c8bfb0", light: "#ffffff", blush: "#e0d0d4" },
  cloud:    { label: "小云朵", emoji: "☁️", body: "#e8e4dc", dark: "#c8c4b8", light: "#f5f2eb", blush: "#ddd4e0" },
  fire:     { label: "小火人", emoji: "🔥", body: "#e0c8b0", dark: "#c08060", light: "#f0d8c0", blush: "#e8c0b0" },
  mushroom: { label: "小蘑菇", emoji: "🍄", body: "#d0c8b8", dark: "#b0a898", light: "#e8e0d4", blush: "#e0d0d4" },
  flower:   { label: "小花花", emoji: "🌸", body: "#e8d8d4", dark: "#c0a0a8", light: "#f5e8e4", blush: "#e8d0d8" },
  book:     { label: "小书本", emoji: "📖", body: "#d8d4c8", dark: "#a09888", light: "#f0ede4", blush: "#e0d8c8" },
}

// ─── Individual pet SVG bodies ────────────────

function DollBody({ d, sl }: { d: PetColors; sl: boolean }) {
  const o = sl ? 0.5 : 1
  return <g opacity={o}>
    <path d="M34,50 L30,78 Q34,82 38,78 L40,50 Z" fill={d.body} stroke={d.dark} strokeWidth="0.8" />
    <path d="M66,50 L70,78 Q66,82 62,78 L60,50 Z" fill={d.body} stroke={d.dark} strokeWidth="0.8" />
    <path d="M36,52 L64,52 L68,80 Q50,85 32,80 Z" fill={d.light} stroke={d.dark} strokeWidth="0.8" />
    <circle cx="50" cy="32" r="22" fill="#ffffff" stroke={d.dark} strokeWidth="0.8" />
    <circle cx="50" cy="12" r="4" fill={d.dark} opacity="0.4" />
    <line x1="50" y1="10" x2="50" y2="20" stroke={d.dark} strokeWidth="0.8" opacity="0.4" />
    <ellipse cx="36" cy="36" rx="5" ry="3" fill={d.blush} opacity="0.4" />
    <ellipse cx="64" cy="36" rx="5" ry="3" fill={d.blush} opacity="0.4" />
  </g>
}

function CloudBody({ d, sl }: { d: PetColors; sl: boolean }) {
  const o = sl ? 0.5 : 1
  return <g opacity={o}>
    <circle cx="34" cy="50" r="18" fill={d.body} stroke={d.dark} strokeWidth="0.8" />
    <circle cx="52" cy="36" r="22" fill={d.body} stroke={d.dark} strokeWidth="0.8" />
    <circle cx="68" cy="48" r="16" fill={d.body} stroke={d.dark} strokeWidth="0.8" />
    <circle cx="48" cy="52" r="17" fill={d.light} opacity="0.3" />
    <circle cx="44" cy="44" r="12" fill={d.light} opacity="0.2" />
    <ellipse cx="38" cy="42" rx="4" ry="2.5" fill={d.blush} opacity="0.4" />
    <ellipse cx="62" cy="40" rx="4" ry="2.5" fill={d.blush} opacity="0.4" />
  </g>
}

function FireBody({ d, sl }: { d: PetColors; sl: boolean }) {
  const o = sl ? 0.5 : 1
  return <g opacity={o}>
    <path d="M50,10 Q30,38 30,56 Q30,74 50,78 Q70,74 70,56 Q70,38 50,10Z" fill={d.body} stroke={d.dark} strokeWidth="0.8" />
    <path d="M50,22 Q40,40 40,52 Q40,64 50,68 Q60,64 60,52 Q60,40 50,22Z" fill={d.light} opacity="0.5" />
    <ellipse cx="50" cy="55" rx="12" ry="10" fill={d.light} opacity="0.3" />
    <ellipse cx="38" cy="45" rx="4" ry="2.5" fill={d.blush} opacity="0.5" />
    <ellipse cx="62" cy="45" rx="4" ry="2.5" fill={d.blush} opacity="0.5" />
  </g>
}

function MushroomBody({ d, sl }: { d: PetColors; sl: boolean }) {
  const o = sl ? 0.5 : 1
  return <g opacity={o}>
    <rect x="40" y="46" width="20" height="26" rx="8" fill={d.light} stroke={d.dark} strokeWidth="0.8" />
    <path d="M22,38 Q22,14 50,14 Q78,14 78,38 Z" fill={d.body} stroke={d.dark} strokeWidth="0.8" />
    <path d="M28,36 Q28,20 50,20 Q72,20 72,36 Z" fill={d.light} opacity="0.3" />
    <circle cx="38" cy="28" r="4.5" fill={d.light} opacity="0.5" />
    <circle cx="58" cy="30" r="3.5" fill={d.light} opacity="0.5" />
    <circle cx="48" cy="22" r="3" fill={d.light} opacity="0.5" />
    <ellipse cx="36" cy="44" rx="4" ry="2.5" fill={d.blush} opacity="0.4" />
    <ellipse cx="64" cy="44" rx="4" ry="2.5" fill={d.blush} opacity="0.4" />
  </g>
}

function FlowerBody({ d, sl }: { d: PetColors; sl: boolean }) {
  const o = sl ? 0.5 : 1
  return <g opacity={o}>
    <line x1="50" y1="52" x2="50" y2="78" stroke={d.dark} strokeWidth="2" opacity="0.5" />
    <ellipse cx="40" cy="66" rx="8" ry="4" fill={d.body} stroke={d.dark} strokeWidth="0.5" transform="rotate(-20,40,66)" opacity="0.6" />
    <circle cx="50" cy="30" r="10" fill={d.body} stroke={d.dark} strokeWidth="0.5" />
    <circle cx="42" cy="24" r="10" fill={d.light} stroke={d.dark} strokeWidth="0.5" opacity="0.7" />
    <circle cx="58" cy="24" r="10" fill={d.light} stroke={d.dark} strokeWidth="0.5" opacity="0.7" />
    <circle cx="44" cy="37" r="10" fill={d.light} stroke={d.dark} strokeWidth="0.5" opacity="0.7" />
    <circle cx="56" cy="37" r="10" fill={d.light} stroke={d.dark} strokeWidth="0.5" opacity="0.7" />
    <circle cx="50" cy="31" r="10" fill={d.light} />
    <ellipse cx="44" cy="34" rx="3" ry="2" fill={d.blush} opacity="0.5" />
    <ellipse cx="56" cy="34" rx="3" ry="2" fill={d.blush} opacity="0.5" />
  </g>
}

function BookBody({ d, sl }: { d: PetColors; sl: boolean }) {
  const o = sl ? 0.5 : 1
  return <g opacity={o}>
    <rect x="28" y="22" width="44" height="52" rx="4" fill={d.body} stroke={d.dark} strokeWidth="1" />
    <line x1="28" y1="22" x2="28" y2="74" stroke={d.dark} strokeWidth="2" opacity="0.5" />
    <line x1="32" y1="22" x2="32" y2="74" stroke={d.light} strokeWidth="1" opacity="0.5" />
    <line x1="34" y1="22" x2="34" y2="74" stroke={d.light} strokeWidth="0.5" opacity="0.3" />
    <rect x="34" y="28" width="34" height="20" rx="2" fill={d.light} opacity="0.3" />
    <line x1="50" y1="22" x2="50" y2="14" stroke={d.blush} strokeWidth="2" />
    <polygon points="48,14 50,20 52,14" fill={d.blush} />
    <ellipse cx="40" cy="48" rx="4" ry="2.5" fill={d.blush} opacity="0.4" />
    <ellipse cx="60" cy="48" rx="4" ry="2.5" fill={d.blush} opacity="0.4" />
  </g>
}

// ─── Shared face elements ─────────────────────

function Eyes({ d, sl, sa }: { d: PetColors; sl: boolean; sa: boolean }) {
  if (sl) return (
    <g>
      <path d="M38,34Q42,31 46,34" fill="none" stroke={d.dark} strokeWidth="1.5" strokeLinecap="round" />
      <path d="M54,34Q58,31 62,34" fill="none" stroke={d.dark} strokeWidth="1.5" strokeLinecap="round" />
    </g>
  )
  if (sa) return (
    <g>
      <ellipse cx="42" cy="33" rx="3.2" ry="3.8" fill={d.dark} />
      <ellipse cx="58" cy="33" rx="3.2" ry="3.8" fill={d.dark} />
      <circle cx="43" cy="31.5" r="1.3" fill="white" />
      <circle cx="59" cy="31.5" r="1.3" fill="white" />
    </g>
  )
  return (
    <g>
      <ellipse cx="42" cy="32" rx="4.5" ry="5.2" fill={d.dark} className="n6" style={{ transformOrigin: "42px 32px" }} />
      <ellipse cx="58" cy="32" rx="4.5" ry="5.2" fill={d.dark} className="n6" style={{ transformOrigin: "58px 32px" }} />
      <circle cx="43.5" cy="30" r="1.8" fill="white" />
      <circle cx="59.5" cy="30" r="1.8" fill="white" />
    </g>
  )
}

function Mouth({ d, ha, sa }: { d: PetColors; ha: boolean; sa: boolean }) {
  if (ha) return <path d="M44,43Q50,48 56,43" fill="none" stroke={d.dark} strokeWidth="1" strokeLinecap="round" />
  if (sa) return <path d="M44,44Q50,41 56,44" fill="none" stroke={d.dark} strokeWidth="0.9" strokeLinecap="round" />
  return <path d="M45,43Q50,46 55,43" fill="none" stroke={d.dark} strokeWidth="0.9" strokeLinecap="round" />
}

// ─── Main Spirit SVG ──────────────────────────

export function SpiritSVG({ type, state }: { type: PetType; state: PetState }) {
  const d = PETS[type]
  const sl = state === "sleeping"
  const sa = state === "sad"
  const ha = state === "happy"
  const th = state === "thinking"

  const animClass = sl ? "n1" : sa ? "n2" : ha ? "n3" : "n0"

  const Body = () => {
    switch (type) {
      case "doll": return <DollBody d={d} sl={sl} />
      case "cloud": return <CloudBody d={d} sl={sl} />
      case "fire": return <FireBody d={d} sl={sl} />
      case "mushroom": return <MushroomBody d={d} sl={sl} />
      case "flower": return <FlowerBody d={d} sl={sl} />
      case "book": return <BookBody d={d} sl={sl} />
    }
  }

  return (
    <svg viewBox="0 0 100 90" className={`w-full h-full drop-shadow-lg ${animClass}`}>
      <Body />
      <Eyes d={d} sl={sl} sa={sa} />
      <ellipse cx="50" cy="39" rx="2.5" ry="2" fill={d.dark} opacity="0.3" />
      <Mouth d={d} ha={ha} sa={sa} />
      {sl && <g fill="#9aaba0" opacity="0.8"><text x="62" y="18" fontSize="7" fontWeight="bold">z</text><text x="70" y="12" fontSize="8" fontWeight="bold">z</text><text x="80" y="5" fontSize="9" fontWeight="bold">z</text></g>}
      {th && <g><circle cx="68" cy="18" r="2.5" fill="#b8a8c0" opacity="0.7" /><text x="74" y="14" fontSize="7">💭</text></g>}
    </svg>
  )
}

// ─── CSS animations ───────────────────────────

export const PET_ANIMATIONS = `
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
