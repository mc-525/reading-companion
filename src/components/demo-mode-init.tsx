"use client"

import { useEffect } from "react"
import { initDemoFetch } from "@/lib/demo-fetch"

/**
 * 在客户端初始化 demo 模式的 fetch 拦截器。
 * 在静态导出（无后端）的环境下，拦截所有 /api/ 请求并返回示例数据。
 */
export function DemoModeInit() {
  useEffect(() => {
    initDemoFetch()
  }, [])

  return null
}
