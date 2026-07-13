"use client"

import { useEffect, useState } from "react"

interface WheatStalk {
  id: number
  x: number
  height: number
  delay: number
  className: string
}

interface FloatingLeaf {
  id: number
  x: number
  y: number
  delay: number
  size: number
}

export function WheatFieldBackground() {
  const [stalks, setStalks] = useState<WheatStalk[]>([])
  const [leaves, setLeaves] = useState<FloatingLeaf[]>([])

  useEffect(() => {
    const newStalks: WheatStalk[] = []
    const swayClasses = ["wheat-sway-1", "wheat-sway-2", "wheat-sway-3", "wheat-sway-4", "wheat-sway-5"]
    for (let i = 0; i < 25; i++) {
      newStalks.push({
        id: i,
        x: Math.random() * 100,
        height: 30 + Math.random() * 40,
        delay: Math.random() * 2,
        className: swayClasses[Math.floor(Math.random() * swayClasses.length)],
      })
    }
    setStalks(newStalks)

    const newLeaves: FloatingLeaf[] = []
    for (let i = 0; i < 8; i++) {
      newLeaves.push({
        id: i,
        x: Math.random() * 100,
        y: 80 + Math.random() * 20,
        delay: Math.random() * 8,
        size: 6 + Math.random() * 8,
      })
    }
    setLeaves(newLeaves)
  }, [])

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
      <div className="absolute inset-0" style={{
        background: "linear-gradient(to bottom, var(--bg-page) 0%, color-mix(in srgb, var(--olive-light) 5%, var(--bg-page)) 100%)",
      }} />
      <div className="absolute bottom-0 left-0 right-0 h-48" style={{
        background: "linear-gradient(to top, color-mix(in srgb, var(--olive-light) 20%, transparent) 0%, transparent 100%)",
      }} />
      {stalks.map((stalk) => (
        <div key={stalk.id} className={`absolute bottom-0 wheat-stalk ${stalk.className}`} style={{ left: `${stalk.x}%`, animationDelay: `${stalk.delay}s` }}>
          <svg width="20" height={stalk.height} viewBox={`0 0 20 ${stalk.height}`} style={{ overflow: "visible" }}>
            <path d={`M10,${stalk.height} Q8,${stalk.height * 0.6} 10,${stalk.height * 0.4} Q12,${stalk.height * 0.2} 10,5`} stroke="var(--olive-dark)" strokeWidth="1.5" fill="none" opacity="0.3" />
            <ellipse cx="10" cy={stalk.height * 0.7} rx="2" ry="4" fill="var(--olive)" opacity="0.4" />
            <ellipse cx="10" cy={stalk.height * 0.5} rx="2" ry="3" fill="var(--amber)" opacity="0.5" />
            <ellipse cx="10" cy="8" rx="3" ry="5" fill="var(--amber-light)" opacity="0.6" />
            <circle cx="8" cy="6" r="2" fill="var(--amber)" opacity="0.7" />
            <circle cx="12" cy="7" r="2" fill="var(--olive)" opacity="0.6" />
            <circle cx="10" cy="3" r="2" fill="var(--amber-light)" opacity="0.8" />
          </svg>
        </div>
      ))}
      {leaves.map((leaf) => (
        <div key={leaf.id} className="leaf-float absolute" style={{ left: `${leaf.x}%`, top: `${leaf.y}%`, animationDelay: `${leaf.delay}s` }}>
          <svg width={leaf.size} height={leaf.size * 0.6} viewBox="0 0 20 12">
            <ellipse cx="10" cy="6" rx="9" ry="5" fill="var(--sage)" opacity="0.5" />
            <path d="M10,2 Q10,6 10,10" stroke="var(--sage-dark)" strokeWidth="0.5" fill="none" opacity="0.3" />
          </svg>
        </div>
      ))}
      <div className="absolute bottom-0 left-0 right-0 h-8" style={{ background: "linear-gradient(to top, var(--olive-light) 0%, transparent 100%)", opacity: 0.3 }} />
    </div>
  )
}

export function WheatFieldHero() {
  return (
    <div className="relative h-64 md:h-80 overflow-hidden rounded-2xl mb-8">
      {/* 多层渐变背景 - 模拟晨曦中的田野 */}
      <div className="absolute inset-0" style={{
        background: "linear-gradient(180deg, #d4c5a9 0%, #c9b896 30%, #b8a67c 60%, #9aab8e 100%)",
      }} />

      {/* 远山剪影 */}
      <svg className="absolute bottom-0 left-0 w-full h-2/5" viewBox="0 0 1200 200" preserveAspectRatio="none">
        <path d="M0 200 L0 120 Q150 80 300 110 Q450 140 600 90 Q750 50 900 100 Q1050 130 1200 80 L1200 200 Z" fill="rgba(106,122,106,0.35)" />
        <path d="M0 200 L0 150 Q200 120 400 145 Q600 170 800 130 Q1000 100 1200 140 L1200 200 Z" fill="rgba(106,122,106,0.25)" />
      </svg>

      {/* 太阳/光晕 */}
      <div className="absolute top-8 right-12 w-24 h-24 rounded-full" style={{
        background: "radial-gradient(circle, rgba(245,228,193,0.6) 0%, rgba(245,228,193,0) 70%)",
      }} />

      {/* 噪点纹理 */}
      <div className="absolute inset-0 opacity-[0.04]" style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
      }} />

      {/* 麦穗 */}
      <div className="absolute inset-0">
        {[...Array(18)].map((_, i) => (
          <div
            key={i}
            className={`absolute wheat-stalk ${["wheat-sway-1", "wheat-sway-2", "wheat-sway-3", "wheat-sway-4", "wheat-sway-5"][i % 5]}`}
            style={{
              left: `${(i * 5.5) % 100 + 1}%`,
              bottom: "0",
              animationDelay: `${i * 0.12}s`,
            }}
          >
            <svg width="20" height={50 + (i % 4) * 18} viewBox={`0 0 20 ${70 + (i % 4) * 18}`}>
              <path
                d={`M10,${70 + (i % 4) * 18} Q9,${50 + (i % 4) * 18} 10,${30 + (i % 4) * 14} Q11,${15 + (i % 4) * 8} 10,8`}
                stroke="rgba(139,115,85,0.5)"
                strokeWidth="1.2"
                fill="none"
              />
              <ellipse cx="10" cy={50 + (i % 4) * 18} rx="2" ry="4" fill="rgba(154,140,110,0.5)" />
              <ellipse cx="10" cy={35 + (i % 4) * 14} rx="2.5" ry="4" fill="rgba(200,170,120,0.6)" />
              <ellipse cx="10" cy="14" rx="3" ry="5" fill="rgba(220,190,140,0.7)" />
              <circle cx="8" cy="11" r="2" fill="rgba(200,170,120,0.6)" />
              <circle cx="12" cy="13" r="2" fill="rgba(154,140,110,0.5)" />
              <circle cx="10" cy="6" r="2.5" fill="rgba(230,200,150,0.7)" />
            </svg>
          </div>
        ))}
      </div>

      {/* 渐变遮罩 - 让底部麦穗融入 */}
      <div className="absolute bottom-0 left-0 right-0 h-20" style={{
        background: "linear-gradient(to top, rgba(154,171,140,0.4) 0%, transparent 100%)",
      }} />

      {/* 文字内容 */}
      <div className="absolute inset-0 flex flex-col items-center justify-center z-10">
        <div className="text-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full mb-4" style={{
            background: "rgba(255,255,255,0.25)",
            backdropFilter: "blur(8px)",
          }}>
            <span className="text-[11px] tracking-[0.2em] uppercase" style={{ color: "rgba(255,255,255,0.9)" }}>Reading & Living</span>
          </div>
          <h1 className="text-3xl md:text-5xl font-serif font-bold mb-3" style={{
            color: "rgba(255,255,255,0.95)",
            textShadow: "0 2px 12px rgba(106,90,60,0.3)",
          }}>
            在知识的田野中漫步
          </h1>
          <p className="text-sm md:text-base" style={{ color: "rgba(255,255,255,0.75)" }}>
            记录阅读，沉淀思考，陪伴你每一步成长
          </p>
        </div>
      </div>

      {/* 飘动的叶子 */}
      {[...Array(5)].map((_, i) => (
        <div key={i} className="leaf-float absolute" style={{
          left: `${15 + i * 18}%`,
          top: `${30 + (i % 2) * 30}%`,
          animationDelay: `${i * 1.2}s`,
        }}>
          <svg width="14" height="9" viewBox="0 0 20 12">
            <ellipse cx="10" cy="6" rx="9" ry="5" fill="white" opacity="0.3" />
            <path d="M10,2 Q10,6 10,10" stroke="white" strokeWidth="0.5" fill="none" opacity="0.2" />
          </svg>
        </div>
      ))}
    </div>
  )
}
