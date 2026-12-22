import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from '../../components/Icon'
import styles from './Showcase.module.css'

export function useScene(end: number, loop = true) {
  const ref = useRef<HTMLDivElement>(null)
  const [tick, setTick] = useState(0)
  const [paused, pause] = useState(false)
  const [visible, show] = useState(false)
  const [quiet, reduce] = useState(false)
  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => {
      reduce(motion.matches)
      if (motion.matches) setTick(end)
    }
    const observer = new IntersectionObserver(([e]) => show(e.intersectionRatio >= .24), { threshold: .24 })
    observer.observe(ref.current!)
    motion.addEventListener('change', update)
    update()
    return () => {
      observer.disconnect()
      motion.removeEventListener('change', update)
    }
  }, [end])
  const finished = !loop && tick === end
  useEffect(() => {
    if (!visible || paused || quiet || finished) return
    const timer = window.setInterval(() => {
      if (!document.hidden) setTick(n => n === end ? 0 : n + 1)
    }, 100)
    return () => clearInterval(timer)
  }, [visible, paused, quiet, end, finished])
  return {
    ref, tick, running: visible && !paused && !quiet, quiet,
    toggle: () => pause(!paused),
    restart: () => { setTick(quiet ? end : 0); pause(false) },
  }
}

export type Scene = ReturnType<typeof useScene>

export function Window({ title, status, children, scene }: {
  title: string; status?: ReactNode; children: ReactNode; scene?: Scene
}) {
  return <div className={styles.appWindow}>
    <div className={styles.windowTitle}>
      <svg viewBox="0 0 299 136" width="23" height="14" aria-hidden="true"><use href="/studio.svg#mark" /></svg>
      {title}
      <span>{status}</span>
      {scene && !scene.quiet && <button onClick={scene.toggle} aria-label={(scene.running ? 'Pause ' : 'Play ') + title}>
        <Icon name={scene.running ? 'pause' : 'play'} size={12} /></button>}
    </div>
    {children}
  </div>
}

export function Pointer({ x, y, click }: { x: number; y: number | string; click?: boolean }) {
  return <div className={styles.pointer} aria-hidden="true" data-click={click} style={{ left: x + '%', top: typeof y === 'number' ? y + '%' : y }}>
    <svg width="20" height="24" viewBox="0 0 20 24">
      <path d="M2 2v18l5-5 4 8 4-2-4-8h7Z" fill="#fff" stroke="#111" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  </div>
}

export function LinkBus({ label, detail, reverse, active = true }: {
  label: string; detail: string; reverse?: boolean; active?: boolean
}) {
  return <div className={styles.linkBus} data-part="link-bus" data-reverse={reverse} data-active={active}>
    <span>{label}</span><div aria-hidden="true"><i /><i /><i /></div><small>{detail}</small>
  </div>
}

export function Chip() {
  return <svg className={styles.chip} width="36" height="36" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
    <rect x="6" y="6" width="20" height="20" rx="3" /><rect x="11" y="11" width="10" height="10" rx="1" />
    {[10,14,18,22].map(i => <path key={i} d={`M${i} 2v4m0 20v4M2 ${i}h4m20 0h4`} />)}
  </svg>
}
