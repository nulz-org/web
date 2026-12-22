import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { Icon } from '../../components/Icon'
import { frequency, stock, wrap } from './replay'

export const playbackRate = .75

function useSessionState() {
  const [frame, setFrame] = useState(127)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setPlaying(!motion.matches)
    update()
    motion.addEventListener('change', update)
    return () => motion.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    if (!playing) return
    let id: number
    let clock = performance.now()
    const step = 1000 / (frequency * playbackRate)
    function tick(now: number) {
      const frames = Math.floor((now - clock) / step)
      if (frames > 0) {
        setFrame(i => wrap(i + frames))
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
  }, [playing])

  function seek(to: number) {
    setPlaying(false)
    setFrame(to)
  }

  return { frame, playing, seek, toggle: () => setPlaying(p => !p), map: stock }
}

const Context = createContext<ReturnType<typeof useSessionState> | null>(null)

export function Session({ children }: { children: ReactNode }) {
  return <Context.Provider value={useSessionState()}>{children}</Context.Provider>
}

export function useSession() {
  const value = useContext(Context)
  if (!value) throw Error('Missing Studio session')
  return value
}

export function Playback() {
  const { playing, toggle } = useSession()
  const label = playing ? 'Pause playback' : 'Resume playback'
  return <button className="playback" onClick={toggle} aria-label={label} title={label}>
    <Icon name={playing ? 'pause' : 'play'} size={14} />
  </button>
}
