import { createContext, useContext, useSyncExternalStore } from 'react'

export const playbackRate = 0.75

export type FrameListener = (frame: number) => void

export interface SessionValue {
  playing: boolean
  seek: (to: number) => void
  toggle: () => void
  map: number[]
  getFrame: () => number
  subscribe: (listener: FrameListener) => () => void
}

export const SessionContext = createContext<SessionValue | null>(null)

export function useSession() {
  const value = useContext(SessionContext)
  if (!value) throw Error('Missing Studio session')
  return value
}

const noopSubscribe = () => () => {}

export function useSessionFrame(active = true) {
  const { getFrame, subscribe } = useSession()
  return useSyncExternalStore(active ? subscribe : noopSubscribe, getFrame, getFrame)
}
