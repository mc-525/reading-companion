"use client"

import { useState, useRef, useEffect } from "react"

export interface RefItem {
  source: string
  title: string
  author?: string
  detail: string
}

/**
 * 渲染带参考文献小标的文本
 * 文本中的 [1] [2] 等标记会被渲染为可悬浮的小标
 */
export function RefText({
  text,
  references,
  className,
  style,
}: {
  text: string
  references?: RefItem[]
  className?: string
  style?: React.CSSProperties
}) {
  const [hoveredRef, setHoveredRef] = useState<number | null>(null)
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 })
  const containerRef = useRef<HTMLSpanElement>(null)

  // 将文本按 [n] 标记拆分
  const parts = text.split(/(\[\d+\])/g)

  return (
    <span ref={containerRef} className={className} style={style}>
      {parts.map((part, i) => {
        const match = part.match(/^\[(\d+)\]$/)
        if (match) {
          const refNum = parseInt(match[1])
          const ref = references?.[refNum - 1]
          return (
            <span key={i} className="relative inline">
              <sup
                className="cursor-help select-none rounded px-0.5 text-[0.65em] font-medium transition-colors"
                style={{
                  color: "var(--sage-dark)",
                  background: "var(--sage-light)",
                }}
                onMouseEnter={(e) => {
                  if (ref) {
                    setHoveredRef(refNum)
                    const rect = (e.target as HTMLElement).getBoundingClientRect()
                    const containerRect = containerRef.current?.getBoundingClientRect()
                    setTooltipPos({
                      x: rect.left - (containerRect?.left || 0),
                      y: rect.bottom - (containerRect?.top || 0) + 4,
                    })
                  }
                }}
                onMouseLeave={() => setHoveredRef(null)}
              >
                {refNum}
              </sup>
              {hoveredRef === refNum && ref && (
                <span
                  className="absolute z-50 rounded-lg shadow-xl px-3 py-2 text-xs leading-relaxed whitespace-normal"
                  style={{
                    left: tooltipPos.x,
                    top: tooltipPos.y,
                    background: "var(--bg-card)",
                    border: "1px solid var(--border)",
                    color: "var(--text)",
                    width: "240px",
                    maxWidth: "240px",
                    animation: "bounceIn 0.15s ease-out",
                  }}
                >
                  <span className="block text-[10px] font-semibold mb-1" style={{ color: "var(--sage-dark)" }}>
                    {ref.source}
                  </span>
                  <span className="block font-medium mb-0.5">{ref.title}</span>
                  {ref.author && (
                    <span className="block text-[10px] mb-1" style={{ color: "var(--text-muted)" }}>
                      {ref.author}
                    </span>
                  )}
                  <span className="block text-[10px]" style={{ color: "var(--text-muted)" }}>
                    {ref.detail}
                  </span>
                </span>
              )}
            </span>
          )
        }
        return <span key={i}>{part}</span>
      })}
    </span>
  )
}

/**
 * 参考文献列表展示组件
 */
export function ReferenceList({ references }: { references?: RefItem[] }) {
  if (!references || references.length === 0) return null

  return (
    <div className="mt-4 pt-3" style={{ borderTop: "1px solid var(--border-light)" }}>
      <p className="text-[10px] font-semibold mb-2" style={{ color: "var(--text-muted)" }}>
        参考文献
      </p>
      <div className="space-y-1.5">
        {references.map((ref, i) => (
          <div key={i} className="flex gap-1.5 text-[10px] leading-relaxed" style={{ color: "var(--text-muted)" }}>
            <span className="font-medium flex-shrink-0" style={{ color: "var(--sage-dark)" }}>[{i + 1}]</span>
            <div>
              <span className="font-medium" style={{ color: "var(--text)" }}>{ref.title}</span>
              {ref.author && <span> — {ref.author}</span>}
              <span style={{ color: "var(--text-light)" }}> ({ref.source})</span>
              {ref.detail && <div style={{ color: "var(--text-muted)" }}>{ref.detail}</div>}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * CSS 动画注入（如果页面没有全局定义 bounceIn）
 */
export function RefTextStyles() {
  return (
    <style>{`
      @keyframes bounceIn {
        0% { opacity: 0; transform: scale(0.9) translateY(-4px); }
        100% { opacity: 1; transform: scale(1) translateY(0); }
      }
    `}</style>
  )
}
