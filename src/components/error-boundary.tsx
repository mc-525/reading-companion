"use client"

import { Component, type ReactNode } from "react"
import { AlertTriangle, RefreshCw, Home } from "lucide-react"
import Link from "next/link"

interface Props {
  children: ReactNode
  fallback?: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("[林间随笔] Error Boundary 捕获:", error, errorInfo)
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null })
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback

      return (
        <div
          className="min-h-screen flex items-center justify-center p-8"
          style={{ background: "var(--bg-page)" }}
        >
          <div className="max-w-md w-full text-center">
            {/* Illustration */}
            <div
              className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-3xl"
              style={{ background: "var(--terracotta-light)" }}
            >
              <AlertTriangle
                className="h-10 w-10"
                style={{ color: "var(--terracotta)" }}
              />
            </div>

            <h2
              className="text-xl font-serif font-bold mb-2"
              style={{ color: "var(--text)" }}
            >
              林间小径迷路了
            </h2>
            <p
              className="text-sm mb-6 leading-relaxed"
              style={{ color: "var(--text-muted)" }}
            >
              这片页面遇到了一点意外。别担心，你的数据都还在。
              试试刷新页面，或者回到首页重新开始探索 🌿
            </p>

            {/* Error details in dev */}
            {process.env.NODE_ENV === "development" && this.state.error && (
              <div
                className="mb-6 rounded-xl p-4 text-left text-xs font-mono"
                style={{
                  background: "var(--bg-soft)",
                  border: "1px solid var(--border-light)",
                  color: "var(--text-muted)",
                  maxHeight: "120px",
                  overflow: "auto",
                }}
              >
                {this.state.error.message}
              </div>
            )}

            <div className="flex items-center justify-center gap-3">
              <button
                onClick={this.handleReset}
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium text-white transition-all hover:opacity-90"
                style={{ background: "var(--sage-dark)" }}
              >
                <RefreshCw className="h-4 w-4" />
                重试
              </button>
              <Link
                href="/"
                className="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-all hover:opacity-80"
                style={{
                  background: "var(--bg-card)",
                  border: "1px solid var(--border-light)",
                  color: "var(--text)",
                }}
              >
                <Home className="h-4 w-4" />
                回首页
              </Link>
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}
