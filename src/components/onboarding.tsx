"use client"

import { useEffect, useState } from "react"
import {
  Sparkles, BookOpen, MessageCircle, Search,
  ArrowRight, ArrowLeft, TreePine, Zap, Keyboard,
} from "lucide-react"

interface Step {
  icon: typeof Sparkles
  title: string
  emoji: string
  description: string
  hint: string
  color: string
  bg: string
}

const STEPS: Step[] = [
  {
    icon: Zap,
    emoji: "📝",
    title: "随手记录",
    description:
      "按下 Ctrl+Shift+K，呼出「林间随笔」弹窗。\n粘贴微信读书划线、突然的想法或此刻的心情——AI 会自动分类。",
    hint: "试试看：Ctrl+Shift+K",
    color: "var(--sage-dark)",
    bg: "var(--sage-light)",
  },
  {
    icon: BookOpen,
    emoji: "📖",
    title: "深度分析",
    description:
      "在阅读中心粘贴内容，AI 会提取主题、作者观点、思维导图和深度思考问题。\n不是摘要，而是帮你理解和思考。",
    hint: "去阅读中心 →",
    color: "var(--terracotta)",
    bg: "var(--terracotta-light)",
  },
  {
    icon: MessageCircle,
    emoji: "🦊",
    title: "林间小伙伴",
    description:
      "右下角住着一只小伙伴。喂它吃东西、跟它聊天，它会陪你一起成长。\n阅读越多，小伙伴越开心！",
    hint: "看看右下角 →",
    color: "var(--rose)",
    bg: "var(--rose-light)",
  },
  {
    icon: Search,
    emoji: "🔍",
    title: "全局搜索",
    description:
      "按 Cmd/Ctrl+K 随时搜索你所有记录——阅读笔记、思考、情绪、书籍。\n你的知识不会丢失。",
    hint: "试试看：Ctrl+K",
    color: "var(--amber)",
    bg: "var(--amber-light)",
  },
]

import { isOnboardingDone, markOnboardingDone } from "@/lib/store"

export function Onboarding() {
  const [show, setShow] = useState(false)
  const [step, setStep] = useState(0)
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    if (!isOnboardingDone()) setShow(true)
  }, [])

  const finish = () => {
    setLeaving(true)
    markOnboardingDone()
    setTimeout(() => setShow(false), 400)
  }

  const next = () => {
    if (step < STEPS.length - 1) setStep(s => s + 1)
    else finish()
  }

  const prev = () => {
    if (step > 0) setStep(s => s - 1)
  }

  if (!show) return null

  const current = STEPS[step]
  const isLast = step === STEPS.length - 1
  const Icon = current.icon

  return (
    <>
      {/* Backdrop */}
      <div
        className={`fixed inset-0 z-[200] flex items-center justify-center p-6 ${
          leaving ? "animate-out fade-out duration-300" : "animate-in fade-in duration-300"
        }`}
        style={{ background: "rgba(26, 21, 16, 0.45)", backdropFilter: "blur(4px)" }}
      >
        <div
          className={`w-full max-w-md rounded-3xl shadow-2xl overflow-hidden ${
            leaving ? "animate-out zoom-out-95 fade-out duration-300" : "animate-in zoom-in-95 fade-in duration-300"
          }`}
          style={{ background: "var(--bg-card)" }}
          onClick={e => e.stopPropagation()}
        >
          {/* Hero area with gradient */}
          <div
            className="relative h-40 flex items-center justify-center overflow-hidden"
            style={{
              background: `linear-gradient(135deg, ${current.color}, color-mix(in srgb, ${current.color} 60%, white))`,
            }}
          >
            {/* Decorative trees in background */}
            <div className="absolute -left-4 -top-4 opacity-10">
              <TreePine className="w-24 h-24 text-white" />
            </div>
            <div className="absolute right-0 -bottom-4 opacity-8">
              <TreePine className="w-20 h-20 text-white" />
            </div>

            <div className="relative z-10 text-center">
              <div className="text-5xl mb-3 drop-shadow-lg">{current.emoji}</div>
              <h2 className="text-2xl font-serif font-bold text-white drop-shadow-sm">
                {current.title}
              </h2>
            </div>
          </div>

          {/* Content */}
          <div className="p-6">
            <p
              className="text-sm leading-relaxed whitespace-pre-line"
              style={{ color: "var(--text-muted)" }}
            >
              {current.description}
            </p>

            {/* Hint badge */}
            <div
              className="mt-4 inline-flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium"
              style={{ background: current.bg, color: current.color }}
            >
              <Keyboard className="h-3 w-3" />
              {current.hint}
            </div>

            {/* Progress dots */}
            <div className="flex items-center justify-center gap-2 mt-6">
              {STEPS.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setStep(i)}
                  className="rounded-full transition-all duration-300"
                  style={{
                    width: i === step ? "24px" : "8px",
                    height: "8px",
                    background: i === step ? current.color : "var(--border-light)",
                  }}
                />
              ))}
            </div>

            {/* Actions */}
            <div className="flex items-center justify-between mt-6">
              <button
                onClick={finish}
                className="text-xs font-medium transition-colors hover:opacity-70"
                style={{ color: "var(--text-light)" }}
              >
                跳过引导
              </button>

              <div className="flex items-center gap-2">
                {step > 0 && (
                  <button
                    onClick={prev}
                    className="flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium transition-all hover:opacity-80"
                    style={{
                      background: "var(--bg-soft)",
                      color: "var(--text)",
                      border: "1px solid var(--border-light)",
                    }}
                  >
                    <ArrowLeft className="h-4 w-4" />
                    上一步
                  </button>
                )}
                <button
                  onClick={next}
                  className="flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-medium text-white transition-all hover:opacity-90 shadow-md"
                  style={{ background: current.color }}
                >
                  {isLast ? "开始探索" : "下一步"}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
