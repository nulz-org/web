import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { Icon } from '../../components/Icon'
import { StudioIcon } from './StudioIcon'
import type { Scene } from './useScene'
import styles from './Showcase.module.css'

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect

export function Window({
  title,
  status,
  children,
  scene,
  minWidth,
  minHeight,
}: {
  title: string
  status?: ReactNode
  children: ReactNode
  scene?: Scene
  minWidth?: number
  minHeight?: number
}) {
  const frameRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const [metrics, setMetrics] = useState<{ ready: boolean; scale: number; height?: number }>({
    ready: false,
    scale: 1,
  })

  const scaled = Boolean(minWidth && metrics.scale < 1)

  useIsoLayoutEffect(() => {
    if (!minWidth) return
    const frame = frameRef.current
    const stage = stageRef.current
    if (!frame || !stage) return
    const sync = () => {
      const available = frame.clientWidth
      if (!available) return
      const nextScale = available < minWidth ? available / minWidth : 1
      const stageHeight = stage.offsetHeight
      const nextHeight = nextScale < 1 && stageHeight ? stageHeight * nextScale : undefined
      setMetrics(prev =>
        prev.ready && prev.scale === nextScale && prev.height === nextHeight
          ? prev
          : { ready: true, scale: nextScale, height: nextHeight },
      )
    }
    const observer = new ResizeObserver(sync)
    observer.observe(frame)
    observer.observe(stage)
    sync()
    return () => observer.disconnect()
  }, [minWidth, scaled])
  const content = (
    <div
      ref={stageRef}
      className={styles.appWindow}
      data-scaled={scaled || undefined}
      style={
        scaled && minWidth
          ? {
              width: minWidth,
              transform: `scale(${metrics.scale})`,
            }
          : undefined
      }
    >
      <div className={styles.windowTitle}>
        <i className={styles.windowDots} aria-hidden="true">
          <b />
          <b />
          <b />
        </i>
        <svg viewBox="0 0 299 136" width="17" height="10" aria-hidden="true">
          <use href="/studio.svg#mark" />
        </svg>
        <strong>{title}</strong>
        {status && <span>{status}</span>}
        {scene && !scene.quiet && (
          <button onClick={scene.toggle} aria-label={(scene.running ? 'Pause ' : 'Play ') + title}>
            <Icon name={scene.running ? 'pause' : 'play'} size={11} />
          </button>
        )}
      </div>
      {children}
    </div>
  )

  if (!minWidth) return content

  return (
    <div
      ref={frameRef}
      className={styles.scaleFrame}
      data-ready={metrics.ready || undefined}
      data-scaled={scaled || undefined}
      style={
        scaled && metrics.height
          ? { height: metrics.height }
          : !metrics.ready && minHeight
            ? ({ '--stage-w': minWidth, '--stage-h': minHeight } as CSSProperties)
            : undefined
      }
    >
      {content}
    </div>
  )
}

export function StatusFooter({
  badge,
  tone = 'ok',
  source,
  meta,
  right,
}: {
  badge: string
  tone?: 'ok' | 'amber' | 'cyan'
  source: string
  meta?: ReactNode
  right?: ReactNode
}) {
  return (
    <div className={styles.statusBar}>
      <b data-tone={tone}>● {badge}</b>
      <i className={styles.statusSep} aria-hidden="true" />
      <span className={styles.statusHealth} aria-hidden="true">
        <StudioIcon name="health" size={11} />
      </span>
      <span className={styles.statusSource}>{source}</span>
      {meta && <span className={styles.statusMeta}>· {meta}</span>}
      {right && <span className={styles.statusRight}>{right}</span>}
      <span className={styles.statusChev} aria-hidden="true">
        <StudioIcon name="down" size={10} />
      </span>
    </div>
  )
}

export function Pointer({ x, y, click }: { x: number; y: number | string; click?: boolean }) {
  return (
    <div
      className={styles.pointer}
      aria-hidden="true"
      data-click={click}
      style={{ left: x + '%', top: typeof y === 'number' ? y + '%' : y }}
    >
      <svg width="20" height="24" viewBox="0 0 20 24">
        <path
          d="M2 2v18l5-5 4 8 4-2-4-8h7Z"
          fill="#fff"
          stroke="#111"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  )
}

export function LinkBus({
  label,
  detail,
  reverse,
  active = true,
}: {
  label: string
  detail: string
  reverse?: boolean
  active?: boolean
}) {
  return (
    <div
      className={styles.linkBus}
      data-part="link-bus"
      data-reverse={reverse}
      data-active={active}
    >
      <span>{label}</span>
      <div aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <small>{detail}</small>
    </div>
  )
}
