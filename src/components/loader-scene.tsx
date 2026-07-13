"use client"

import { useMemo } from "react"

const STYLE = `
@keyframes pageFlip1{0%{transform:rotateY(0); opacity:1}50%{transform:rotateY(-180deg); opacity:0}51%{opacity:0}100%{transform:rotateY(0); opacity:1}}
@keyframes pageFlip2{0%{transform:rotateY(0); opacity:1}25%{transform:rotateY(-180deg); opacity:0}26%{opacity:0}100%{transform:rotateY(0); opacity:1}}
@keyframes dotPulse{0%,100%{opacity:0.4; transform:scale(1)}50%{opacity:1; transform:scale(1.2)}}

.loader{display:flex; flex-direction:column; align-items:center; gap:8px; padding:8px; background:transparent}
.loader-canvas{position:relative; width:60px; height:48px; perspective:500px}
.loader-text{font-size:13px; letter-spacing:0.05em; font-weight:400; font-family:'Georgia', 'Noto Serif SC', serif}
.loader-dots{display:flex; gap:4px; align-items:center; margin-top:-2px}
.loader-dot{width:5px; height:5px; border-radius:50%; animation:dotPulse 1.2s ease-in-out infinite}
.loader-dot:nth-child(2){animation-delay:0.2s}
.loader-dot:nth-child(3){animation-delay:0.4s}

.flip-page{position:absolute; top:0; right:50%; width:50%; height:100%; transform-origin:right center; transform-style:preserve-3d; animation:pageFlip1 1.4s ease-in-out infinite}
.flip-page2{position:absolute; top:0; left:50%; width:50%; height:100%; transform-origin:left center; transform-style:preserve-3d; animation:pageFlip2 1.4s ease-in-out infinite}
`

interface SimpleLoaderProps {
  message?: string
  color?: string
}

export function SimpleLoader({ message = "loading...", color = "var(--text)" }: SimpleLoaderProps) {
  const dotColor = useMemo(() => {
    if (color.startsWith("var(")) return color
    return color
  }, [color])

  return (
    <>
      <style>{STYLE}</style>
      <div className="loader">
        <div className="loader-canvas">
          <svg viewBox="0 0 50 40" width="100%" height="100%" style={{ position: 'absolute', inset: 0 }}>
            <path d="M3,38 L3,5 Q3,2 6,2 L25,2 L25,38" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ color: dotColor }} />
            <path d="M47,38 L47,5 Q47,2 44,2 L25,2 L25,38" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ color: dotColor }} />
            <path d="M25,2 L25,38" stroke="currentColor" strokeWidth="1" style={{ color: dotColor }} />
            <path d="M6,5 L23,5 M6,8 L23,8 M6,11 L23,11 M6,14 L23,14" stroke="currentColor" strokeWidth="0.5" opacity="0.35" style={{ color: dotColor }} />
            <path d="M27,5 L44,5 M27,8 L44,8 M27,11 L44,11 M27,14 L44,14" stroke="currentColor" strokeWidth="0.5" opacity="0.35" style={{ color: dotColor }} />
          </svg>
          
          <div className="flip-page">
            <svg viewBox="0 0 25 36" style={{ width: '100%', height: '100%' }}>
              <path d="M2,36 L2,4 Q2,2 4,2 L23,2 L23,34 Q23,36 21,36 Z" fill="rgba(255,255,255,0.4)" stroke="currentColor" strokeWidth="1" style={{ color: dotColor }} />
              <path d="M4,5 L21,5 M4,8 L21,8 M4,11 L21,11 M4,14 L21,14" stroke="currentColor" strokeWidth="0.5" opacity="0.35" style={{ color: dotColor }} />
            </svg>
          </div>
          <div className="flip-page2">
            <svg viewBox="0 0 25 36" style={{ width: '100%', height: '100%' }}>
              <path d="M2,2 L23,2 L23,34 Q23,36 21,36 L2,36 Z" fill="rgba(255,255,255,0.4)" stroke="currentColor" strokeWidth="1" style={{ color: dotColor }} />
              <path d="M4,5 L21,5 M4,8 L21,8 M4,11 L21,11 M4,14 L21,14" stroke="currentColor" strokeWidth="0.5" opacity="0.35" style={{ color: dotColor }} />
            </svg>
          </div>
        </div>
        
        <div className="loader-text" style={{ color: dotColor }}>{message}</div>
        <div className="loader-dots">
          <span className="loader-dot" style={{ background: dotColor }} />
          <span className="loader-dot" style={{ background: dotColor }} />
          <span className="loader-dot" style={{ background: dotColor }} />
        </div>
      </div>
    </>
  )
}

export function ThinkingLoader({ message }: { message?: string }) {
  return <SimpleLoader message={message} />
}
