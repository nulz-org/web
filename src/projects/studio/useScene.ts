import { useEffect, useState, useSyncExternalStore } from 'react'

function subscribeReducedMotion(onChange: () => void) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  motion.addEventListener('change', onChange)
  return () => motion.removeEventListener('change', onChange)
}

function getReducedMotion() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches
}

function getServerReducedMotion() {
  return false
}

export function useScene(end: number, loop = true) {
  const [node, setNode] = useState<HTMLDivElement | null>(null)
  const [rawTick, setTick] = useState(0)
  const [paused, pause] = useState(false)
  const [visible, show] = useState(false)
  const quiet = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotion,
    getServerReducedMotion,
  )

  useEffect(() => {
    if (!node) return
    const observer = new IntersectionObserver(([e]) => show(e.intersectionRatio >= 0.24), {
      threshold: 0.24,
    })
    observer.observe(node)
    return () => observer.disconnect()
  }, [node])

  const tick = quiet ? end : rawTick
  const finished = !loop && tick === end
  useEffect(() => {
    if (!visible || paused || quiet || finished) return
    const timer = window.setInterval(() => {
      if (!document.hidden) setTick(n => (n === end ? 0 : n + 1))
    }, 100)
    return () => clearInterval(timer)
  }, [visible, paused, quiet, end, finished])

  return [
    setNode,
    {
      tick,
      running: visible && !paused && !quiet,
      quiet,
      toggle: () => pause(p => !p),
      restart: () => {
        setTick(quiet ? end : 0)
        pause(false)
      },
    },
  ] as const
}

export type Scene = ReturnType<typeof useScene>[1]
