"use client"

import { useCallback, useRef, useState, useEffect } from "react"

interface DragPosition {
  x: number
  y: number
}

const STORAGE_KEY_PREFIX = "ys-drag-"

export function useDraggable(
  id: string,
  defaultPos: DragPosition
): {
  position: DragPosition
  dragRef: React.RefObject<HTMLDivElement | null>
  isDragging: boolean
} {
  const [position, setPosition] = useState<DragPosition>(() => {
    if (typeof window === "undefined") return defaultPos
    try {
      const saved = localStorage.getItem(STORAGE_KEY_PREFIX + id)
      if (saved) return JSON.parse(saved)
    } catch {
      /* ignore */
    }
    return defaultPos
  })

  const [isDragging, setIsDragging] = useState(false)
  const dragRef = useRef<HTMLDivElement | null>(null)
  const offset = useRef({ x: 0, y: 0 })

  const savePosition = useCallback(
    (pos: DragPosition) => {
      try {
        localStorage.setItem(STORAGE_KEY_PREFIX + id, JSON.stringify(pos))
      } catch {
        /* ignore */
      }
    },
    [id]
  )

  useEffect(() => {
    const el = dragRef.current
    if (!el) return

    const onMouseDown = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest("button, input, textarea, a")) return
      if (e.button !== 0) return
      setIsDragging(true)
      const rect = el.getBoundingClientRect()
      offset.current = { x: e.clientX - rect.left, y: e.clientY - rect.top }
      e.preventDefault()
    }

    const onTouchStart = (e: TouchEvent) => {
      if ((e.target as HTMLElement).closest("button, input, textarea, a")) return
      setIsDragging(true)
      const rect = el.getBoundingClientRect()
      const touch = e.touches[0]
      offset.current = { x: touch.clientX - rect.left, y: touch.clientY - rect.top }
    }

    el.addEventListener("mousedown", onMouseDown)
    el.addEventListener("touchstart", onTouchStart, { passive: true })

    return () => {
      el.removeEventListener("mousedown", onMouseDown)
      el.removeEventListener("touchstart", onTouchStart)
    }
  }, [])

  useEffect(() => {
    if (!isDragging) return

    const onMouseMove = (e: MouseEvent) => {
      setPosition({ x: e.clientX - offset.current.x, y: e.clientY - offset.current.y })
    }

    const onTouchMove = (e: TouchEvent) => {
      const touch = e.touches[0]
      setPosition({ x: touch.clientX - offset.current.x, y: touch.clientY - offset.current.y })
    }

    const onEnd = () => {
      setIsDragging(false)
      setPosition((prev) => {
        savePosition(prev)
        return prev
      })
    }

    window.addEventListener("mousemove", onMouseMove)
    window.addEventListener("mouseup", onEnd)
    window.addEventListener("touchmove", onTouchMove, { passive: true })
    window.addEventListener("touchend", onEnd)

    return () => {
      window.removeEventListener("mousemove", onMouseMove)
      window.removeEventListener("mouseup", onEnd)
      window.removeEventListener("touchmove", onTouchMove)
      window.removeEventListener("touchend", onEnd)
    }
  }, [isDragging, savePosition])

  return { position, dragRef, isDragging }
}
