"use client"

import { Suspense, useEffect, useState } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import { SimpleLoader } from "@/components/loader-scene"

function RouteLoaderInner() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isLoading, setIsLoading] = useState(false)
  const [prevPath, setPrevPath] = useState("")

  useEffect(() => {
    const currentPath = pathname + "?" + searchParams.toString()
    if (prevPath && prevPath !== currentPath) {
      setIsLoading(true)
      const timer = setTimeout(() => {
        setIsLoading(false)
      }, 600)
      return () => clearTimeout(timer)
    }
    setPrevPath(currentPath)
  }, [pathname, searchParams, prevPath])

  if (!isLoading) return null

  return (
    <div className="fixed inset-0 z-[9998] flex items-center justify-center" style={{
      background: "rgba(255, 252, 245, 0.88)",
      backdropFilter: "blur(10px)",
    }}>
      <SimpleLoader message="翻开新的一页..." color="var(--sage-dark)" />
    </div>
  )
}

export function RouteLoader() {
  return (
    <Suspense fallback={null}>
      <RouteLoaderInner />
    </Suspense>
  )
}
