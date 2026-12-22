import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Icon } from '../../components/Icon'
import { frequency, stock, wrap } from './replay'
import styles from './Showcase.module.css'

export const playbackRate = .75

type FrameListener = (frame: number) => void

interface SessionValue {
  playing: boolean
  seek: (to: number) => void
  toggle: () => void
  map: number[]
  getFrame: () => number
  subscribe: (listener: FrameListener) => () => void
}

function useSessionState(): SessionValue {
  const frameRef = useRef(127)
  const listeners = useRef(new Set<FrameListener>())
  const [playing, setPlaying] = useState(false)

  const emit = useCallback((next: number) => {
    frameRef.current = next
    for (const listener of listeners.current) listener(next)
  }, [])

  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setPlaying(!motion.matches)
    update()
    motion.addEventListener('change', update)
    return () => motion.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    if (!playing) return
    let id = 0
    let clock = performance.now()
    const step = 1000 / (frequency * playbackRate)
    function tick(now: number) {
      const frames = Math.floor((now - clock) / step)
      if (frames > 0) {
        emit(wrap(frameRef.current + frames))
        clock += frames * step
      }
      id = requestAnimationFrame(tick)
    }
    function sync() {
      cancelAnimationFrame(id)
      clock = performance.now()
      if (!document.hidden) id = requestAnimationFrame(tick)
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => {
      document.removeEventListener('visibilitychange', sync)
      cancelAnimationFrame(id)
    }
  }, [playing, emit])

  const seek = useCallback((to: number) => {
    setPlaying(false)
    emit(to)
  }, [emit])

  const toggle = useCallback(() => setPlaying(p => !p), [])
  const getFrame = useCallback(() => frameRef.current, [])
  const subscribe = useCallback((listener: FrameListener) => {
    listeners.current.add(listener)
    return () => { listeners.current.delete(listener) }
  }, [])

  return useMemo(() => ({ playing, seek, toggle, map: stock, getFrame, subscribe }), [playing, seek, toggle, getFrame, subscribe])
}

const Context = createContext<SessionValue | null>(null)

export function Session({ children }: { children: ReactNode }) {
  return <Context.Provider value={useSessionState()}>{children}</Context.Provider>
}

export function useSession() {
  const value = useContext(Context)
  if (!value) throw Error('Missing Studio session')
  return value
}

export function useSessionFrame(active = true) {
  const { getFrame, subscribe } = useSession()
  const [frame, setFrame] = useState(getFrame)
  useEffect(() => {
    if (!active) return
    setFrame(getFrame())
    return subscribe(setFrame)
  }, [active, getFrame, subscribe])
  return frame
}

export function Playback() {
  const { playing, toggle } = useSession()
  const label = playing ? 'Pause playback' : 'Resume playback'
  return <button className={styles.playback} data-part="playback" onClick={toggle} aria-label={label} title={label}>
    <Icon name={playing ? 'pause' : 'play'} size={14} />
  </button>
}
