import { timelineData, type MilestoneDef, type TrackId } from './data'
import { drawStationSchematic, type StationMeta } from './schematics'
import { normHeat, PixelSurface, presentSurface, samplePolyline, type DisplayMode } from './surface'

const START_MS = Date.parse(`${timelineData.start}T00:00:00Z`)
const DAY_MS = 86_400_000
const TOTAL_DAYS = timelineData.days
const BOT_H = 19
const CRUISE_PX_PER_SEC = 120
const CRUISE_TOUCH_RY_PER_SEC = 54
const CAM_DAMP_LAMBDA = 14
const TOUCH_FRICTION = 3.4
const TOUCH_MAX_VEL = 4200
const DESKTOP_MEDIA = '(min-width: 821px), (min-width: 560px) and (max-height: 480px)'
const COARSE_MEDIA = '(pointer: coarse)'
const TAP_SLOP_PX = 8
const TOUCH_PAN_SLOP_PX = 6
const MONTH_NAMES = [
  'JAN',
  'FEB',
  'MAR',
  'APR',
  'MAY',
  'JUN',
  'JUL',
  'AUG',
  'SEP',
  'OCT',
  'NOV',
  'DEC',
] as const

export function dateToDay(iso: string) {
  return Math.max(
    0,
    Math.min(TOTAL_DAYS - 1, Math.round((Date.parse(`${iso}T00:00:00Z`) - START_MS) / DAY_MS)),
  )
}

export function dayToDate(day: number) {
  const d = new Date(START_MS + Math.round(Math.max(0, Math.min(TOTAL_DAYS - 1, day))) * DAY_MS)
  return d.toISOString().slice(0, 10)
}

const TRACKS = timelineData.tracks.map((t, i) => ({
  ...t,
  idx: i,
  birthDay: dateToDay(t.birth),
}))

const TRACK_BY_ID = Object.fromEntries(TRACKS.map(t => [t.id, t])) as Record<
  TrackId,
  (typeof TRACKS)[number]
>

const PHASES = timelineData.phases.map(p => ({
  ...p,
  d0: dateToDay(p.start),
  d1: dateToDay(p.end),
  trackIdx: TRACK_BY_ID[p.track].idx,
}))

const EVENTS = timelineData.events.map((e, i) => ({
  ...e,
  idx: i,
  trackIdx: TRACK_BY_ID[e.track].idx,
}))

const EVENT_BY_ID: Record<string, (typeof EVENTS)[number]> = Object.fromEntries(
  EVENTS.map(e => [e.id, e]),
)

const MODEL_ERAS = timelineData.modelEras.map(m => ({
  ...m,
  day: dateToDay(m.start),
}))

// Dynamic month ruler generated from timelineData.start .. timelineData.end
const MONTHS: Array<{ day: number; label: string }> = (() => {
  const out: Array<{ day: number; label: string }> = []
  const start = new Date(START_MS)
  const endMs = Date.parse(`${timelineData.end}T00:00:00Z`)
  out.push({ day: 0, label: MONTH_NAMES[start.getUTCMonth()] })
  let year = start.getUTCFullYear()
  let month = start.getUTCMonth() + 1
  if (month >= 12) {
    month = 0
    year++
  }
  while (true) {
    const ms = Date.UTC(year, month, 1)
    if (ms > endMs) break
    out.push({
      day: Math.max(0, Math.min(TOTAL_DAYS - 1, Math.round((ms - START_MS) / DAY_MS))),
      label: MONTH_NAMES[month],
    })
    month++
    if (month >= 12) {
      month = 0
      year++
    }
  }
  return out
})()

const MAX_DAILY_COMMITS = (() => {
  let peak = 1
  for (let d = 0; d < TOTAL_DAYS; d++) {
    let sum = 0
    for (const tr of TRACKS) sum += timelineData.dailyCommits[tr.id][d] ?? 0
    if (sum > peak) peak = sum
  }
  return peak
})()

// Honest activity-weighted calendar waterfall coordinate
const DAY_LEFT_Y = new Float32Array(TOTAL_DAYS)
const eventDaySet = new Set(EVENTS.map(e => e.day))
for (let d = 1; d < TOTAL_DAYS; d++) {
  let tot = 0
  for (const tr of TRACKS) tot += timelineData.dailyCommits[tr.id][d] ?? 0
  const near = eventDaySet.has(d) || eventDaySet.has(d - 1) || eventDaySet.has(d + 1)
  const step = 6.5 + Math.min(7.0, Math.log1p(tot) * 2.2) + (near ? 2.5 : 0.0)
  DAY_LEFT_Y[d] = DAY_LEFT_Y[d - 1] + step
}

function dayToLeftY(dayFloat: number) {
  const c = Math.max(0, Math.min(TOTAL_DAYS - 1, dayFloat))
  const i0 = Math.floor(c)
  const i1 = Math.min(TOTAL_DAYS - 1, i0 + 1)
  return DAY_LEFT_Y[i0] + (c - i0) * (DAY_LEFT_Y[i1] - DAY_LEFT_Y[i0])
}

function leftYToDay(ly: number) {
  if (ly <= DAY_LEFT_Y[0]) return 0
  if (ly >= DAY_LEFT_Y[TOTAL_DAYS - 1]) return TOTAL_DAYS - 1
  let lo = 0
  let hi = TOTAL_DAYS - 1
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1
    if (DAY_LEFT_Y[mid] <= ly) lo = mid
    else hi = mid
  }
  const span = Math.max(0.001, DAY_LEFT_Y[hi] - DAY_LEFT_Y[lo])
  return lo + (ly - DAY_LEFT_Y[lo]) / span
}

export const STATION_PITCH = 204

export const STATIONS: StationMeta[] = [
  {
    idx: 0,
    key: 'intro',
    leftY: -36,
    rightY: 0,
    day: 0,
    event: null,
    viz: 'intro-boot',
    trackIdx: 0,
  },
  ...EVENTS.map((e, i) => ({
    idx: i + 1,
    key: e.id,
    leftY: dayToLeftY(e.dayFloat),
    rightY: (i + 1) * STATION_PITCH,
    day: e.day,
    event: e as MilestoneDef,
    viz: e.viz,
    trackIdx: e.trackIdx,
  })),
  {
    idx: EVENTS.length + 1,
    key: 'finale',
    leftY: DAY_LEFT_Y[TOTAL_DAYS - 1] + 36,
    rightY: (EVENTS.length + 1) * STATION_PITCH,
    day: TOTAL_DAYS - 1,
    event: null,
    viz: 'web-topo',
    trackIdx: 5,
  },
]

export const MAX_RIGHT_Y = STATIONS[STATIONS.length - 1].rightY

// Smooth monotonic left camera track coupled to station coordinate u
const CAM_LEFT_STOPS = new Float32Array(STATIONS.length)
for (let i = 0; i < STATIONS.length; i++) {
  let num = 0
  let den = 0
  for (let j = 0; j < STATIONS.length; j++) {
    const w = Math.exp(-0.5 * Math.pow((i - j) / 2.2, 2))
    num += w * STATIONS[j].leftY
    den += w
  }
  let v = num / den
  if (i === 0) v = STATIONS[0].leftY + 16
  if (i === STATIONS.length - 1) v = STATIONS[i].leftY - 16
  const diff = STATIONS[i].leftY - v
  if (diff > 74) v = STATIONS[i].leftY - 74
  if (diff < -74) v = STATIONS[i].leftY + 74
  CAM_LEFT_STOPS[i] = v
}
for (let i = 1; i < CAM_LEFT_STOPS.length; i++) {
  if (CAM_LEFT_STOPS[i] < CAM_LEFT_STOPS[i - 1] + 2) CAM_LEFT_STOPS[i] = CAM_LEFT_STOPS[i - 1] + 2
}

const CAM_SLOPES = new Float32Array(STATIONS.length)
for (let i = 0; i < STATIONS.length; i++) {
  if (i === 0) CAM_SLOPES[i] = CAM_LEFT_STOPS[1] - CAM_LEFT_STOPS[0]
  else if (i === STATIONS.length - 1) CAM_SLOPES[i] = CAM_LEFT_STOPS[i] - CAM_LEFT_STOPS[i - 1]
  else {
    const d0 = CAM_LEFT_STOPS[i] - CAM_LEFT_STOPS[i - 1]
    const d1 = CAM_LEFT_STOPS[i + 1] - CAM_LEFT_STOPS[i]
    CAM_SLOPES[i] = d0 * d1 <= 0 ? 0 : (2 * d0 * d1) / (d0 + d1)
  }
}

function sampleCamLeft(camRightY: number) {
  const u = Math.max(0, Math.min(STATIONS.length - 1, camRightY / STATION_PITCH))
  const i = Math.min(STATIONS.length - 2, Math.floor(u))
  const t = u - i
  const t2 = t * t
  const t3 = t2 * t
  return (
    (2 * t3 - 3 * t2 + 1) * CAM_LEFT_STOPS[i] +
    (t3 - 2 * t2 + t) * CAM_SLOPES[i] +
    (-2 * t3 + 3 * t2) * CAM_LEFT_STOPS[i + 1] +
    (t3 - t2) * CAM_SLOPES[i + 1]
  )
}

function interpSeries(arr: readonly number[], dayFloat: number) {
  const c = Math.max(0, Math.min(arr.length - 1, dayFloat))
  const i0 = Math.floor(c)
  const i1 = Math.min(arr.length - 1, i0 + 1)
  return arr[i0] + (c - i0) * (arr[i1] - arr[i0])
}

function formatTokensB(tokM: number) {
  return `${(Math.max(0, tokM) / 1000).toFixed(2)}B`
}

export interface TimelineEngineHandle {
  setDisp: (d: DisplayMode) => void
  setPlaying: (on: boolean) => void
  scrollToStation: (idx: number, instant?: boolean, fromCard?: boolean) => void
  stepStation: (delta: number) => void
  focusTrack: (trackId: TrackId | null) => void
  setHoverIdx: (idx: number) => void
  destroy: () => void
}

interface MountOptions {
  rootEl: HTMLElement
  viewportEl: HTMLElement
  canvas: HTMLCanvasElement
  scrollDriver: HTMLElement
  sceneDom: HTMLElement
  stationEls: HTMLElement[]
  initialDisp: DisplayMode
  initialStop: number | null
  noScrollInit: boolean
  onPlayingChange: (playing: boolean) => void
  onDispChange: (disp: DisplayMode) => void
}

export function mountTimelineEngine(opts: MountOptions): TimelineEngineHandle {
  const ctx = opts.canvas.getContext('2d', { alpha: false })
  if (!ctx) {
    delete document.documentElement.dataset.js
    delete opts.rootEl.dataset.engine
    return {
      setDisp: () => {},
      setPlaying: () => {},
      scrollToStation: () => {},
      stepStation: () => {},
      focusTrack: () => {},
      setHoverIdx: () => {},
      destroy: () => {},
    }
  }

  let surf: PixelSurface | null = null
  let imgData: ImageData | null = null
  let canvasRect: DOMRect = opts.canvas.getBoundingClientRect()
  const desktopQuery =
    typeof window.matchMedia === 'function' ? window.matchMedia(DESKTOP_MEDIA) : null
  const coarseQuery =
    typeof window.matchMedia === 'function' ? window.matchMedia(COARSE_MEDIA) : null
  let isDesktopLayout = desktopQuery
    ? desktopQuery.matches
    : window.innerWidth > 820 || (window.innerWidth >= 560 && window.innerHeight <= 480)
  let isTouchMode =
    (coarseQuery?.matches ?? false) ||
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0 && !isDesktopLayout)
  let rafId = 0
  let destroyed = false

  const motionQuery =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null
  let reducedMotion = motionQuery?.matches ?? false

  const state = {
    disp: opts.initialDisp,
    playing: false,
    focusTrack: null as TrackId | null,
    camRightY: 0,
    targetRightY: 0,
    activeIdx: 0,
    navTargetIdx: null as number | null,
    navSetMs: 0,
    hoverIdx: -1,
    booted: false,
    draggingRibbon: false,
    touchVelY: 0,
    touch: {
      mode: 'none' as 'none' | 'pending' | 'pan' | 'ribbon',
      id: -1,
      startX: 0,
      startY: 0,
      lastY: 0,
      startedOnControl: false,
      stoppedMomentum: false,
      didPanCamera: false,
      scrollEl: null as HTMLElement | null,
      tapAction: null as (() => void) | null,
      samples: [] as Array<{ t: number; y: number }>,
    },
    pendingTap: null as {
      pointerId: number
      clientX: number
      clientY: number
      action: () => void
    } | null,
    lastFrameMs: 0,
    cruiseRemainder: 0,
    spawnFlash: TRACKS.map(() => 0),
    hitRegions: [] as Array<{ x: number; y: number; w: number; h: number; action: () => void }>,
  }

  let wheelMode: 'none' | 'desktop' | 'touch' = 'none'

  function syncWheelListener() {
    const desired = isTouchMode ? 'touch' : 'desktop'
    if (wheelMode === desired) return
    if (wheelMode === 'desktop') window.removeEventListener('wheel', onWheel)
    if (wheelMode === 'touch') opts.viewportEl.removeEventListener('wheel', onWheel)
    wheelMode = desired
    if (desired === 'desktop') window.addEventListener('wheel', onWheel, { passive: true })
    else opts.viewportEl.addEventListener('wheel', onWheel, { passive: false })
  }

  function syncTouchDataset() {
    if (isTouchMode) opts.rootEl.dataset.touch = '1'
    else delete opts.rootEl.dataset.touch
    state.pendingTap = null
    if (!isTouchMode) state.touchVelY = 0
    if (wheelMode !== 'none') syncWheelListener()
  }

  function currentTopH() {
    return isDesktopLayout ? 30 : 60
  }

  function snapIfMobile() {
    if (!isDesktopLayout) {
      const snapped = Math.round(state.targetRightY / STATION_PITCH) * STATION_PITCH
      state.targetRightY = Math.max(0, Math.min(MAX_RIGHT_Y, snapped))
      if (reducedMotion) state.camRightY = state.targetRightY
    }
    scheduleTick()
  }

  function scheduleTick() {
    if (destroyed || document.hidden || rafId !== 0) return
    rafId = requestAnimationFrame(renderFrame)
  }

  function cancelTick() {
    if (rafId !== 0) {
      cancelAnimationFrame(rafId)
      rafId = 0
    }
  }

  function updateTargetFromScroll() {
    if (isTouchMode) return
    const maxScroll = Math.max(1, opts.scrollDriver.offsetHeight - window.innerHeight)
    const frac = Math.max(0, Math.min(1, window.scrollY / maxScroll))
    state.targetRightY = frac * MAX_RIGHT_Y
    if (reducedMotion) state.camRightY = state.targetRightY
  }

  function resizeSurface(schedule = true) {
    canvasRect = opts.canvas.getBoundingClientRect()
    const vw = Math.max(
      1,
      Math.round(canvasRect.width || document.documentElement.clientWidth || window.innerWidth),
    )
    const vh = Math.max(
      1,
      Math.round(canvasRect.height || document.documentElement.clientHeight || window.innerHeight),
    )
    isDesktopLayout = desktopQuery ? desktopQuery.matches : vw > 820 || (vw >= 560 && vh <= 480)
    const prevTouchMode = isTouchMode
    isTouchMode =
      (coarseQuery?.matches ?? false) ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0 && !isDesktopLayout)
    syncTouchDataset()
    if (prevTouchMode && !isTouchMode) {
      // Switching from virtual touch camera back to window-scroll mode: sync scrollY to camera
      const maxScroll = Math.max(1, opts.scrollDriver.offsetHeight - window.innerHeight)
      window.scrollTo({
        top: Math.round((state.camRightY / MAX_RIGHT_Y) * maxScroll),
        behavior: 'instant',
      })
    }
    const baseW = isDesktopLayout ? 640 : vw < 520 ? 340 : 440
    const minH = isDesktopLayout ? 280 : 360
    const maxH = isDesktopLayout ? 1200 : 960
    let logicalW = baseW
    let logicalH = Math.round(logicalW * (vh / vw))
    if (logicalH < minH) {
      logicalH = minH
      logicalW = Math.min(960, Math.max(baseW, Math.round(logicalH * (vw / vh))))
    } else if (logicalH > maxH) {
      logicalH = maxH
      logicalW = Math.max(280, Math.round(logicalH * (vw / vh)))
    }
    if (!surf || surf.w !== logicalW || surf.h !== logicalH) {
      opts.canvas.width = logicalW
      opts.canvas.height = logicalH
      surf = new PixelSurface(logicalW, logicalH)
      imgData = ctx!.createImageData(logicalW, logicalH)
    }
    updateTargetFromScroll()
    if (schedule) scheduleTick()
  }

  function onResize() {
    resizeSurface(true)
  }

  function setPlaying(on: boolean) {
    state.playing = on
    if (on) {
      state.navTargetIdx = null
      state.touchVelY = 0
    }
    if (!on) state.cruiseRemainder = 0
    opts.onPlayingChange(on)
    if (on) {
      state.lastFrameMs = 0
      scheduleTick()
    }
  }

  function scrollToRightY(ry: number, instant = false) {
    const clampedRy = Math.max(0, Math.min(MAX_RIGHT_Y, ry))
    const useInstant = instant || reducedMotion
    if (isTouchMode) {
      state.touchVelY = 0
      state.targetRightY = clampedRy
      if (useInstant) state.camRightY = clampedRy
      scheduleTick()
      return
    }
    const maxScroll = Math.max(1, opts.scrollDriver.offsetHeight - window.innerHeight)
    const frac = Math.max(0, Math.min(1, clampedRy / MAX_RIGHT_Y))
    window.scrollTo({
      top: Math.round(frac * maxScroll),
      behavior: useInstant ? 'instant' : 'smooth',
    })
    if (useInstant) {
      state.targetRightY = clampedRy
      state.camRightY = clampedRy
    }
    scheduleTick()
  }

  function scrollToStation(idx: number, instant = false, fromCard = false) {
    if (fromCard && !isDesktopLayout) return
    const clamped = Math.max(0, Math.min(STATIONS.length - 1, idx))
    setPlaying(false)
    state.navTargetIdx = instant || reducedMotion ? null : clamped
    state.navSetMs = performance.now()
    scrollToRightY(STATIONS[clamped].rightY, instant)
  }

  function stepStation(delta: number) {
    scrollToStation((state.navTargetIdx ?? state.activeIdx) + delta)
  }

  function clientToCanvas(clientX: number, clientY: number) {
    const r = canvasRect.width > 0 ? canvasRect : opts.canvas.getBoundingClientRect()
    const sw = surf?.w ?? 640
    const sh = surf?.h ?? 380
    return {
      x: ((clientX - r.left) / Math.max(1, r.width)) * sw,
      y: ((clientY - r.top) / Math.max(1, r.height)) * sh,
    }
  }

  function canvasCoords(ev: PointerEvent) {
    return clientToCanvas(ev.clientX, ev.clientY)
  }

  function findHitAction(p: { x: number; y: number }): (() => void) | null {
    for (let i = state.hitRegions.length - 1; i >= 0; i--) {
      const r = state.hitRegions[i]
      if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
        return r.action
      }
    }
    return null
  }

  function scrubRibbon(p: { x: number; y: number }) {
    if (!surf) return
    state.navTargetIdx = null
    state.touchVelY = 0
    const topH = currentTopH()
    const mapY0 = topH + 5
    const mapH = Math.max(20, surf.h - topH - BOT_H - 10)
    const t = Math.max(0, Math.min(1, (p.y - mapY0) / mapH))
    const targetDay = t * (TOTAL_DAYS - 1)
    let bestRy = t * MAX_RIGHT_Y
    for (let i = 0; i < STATIONS.length - 1; i++) {
      const a = STATIONS[i]
      const b = STATIONS[i + 1]
      if (targetDay >= a.day && targetDay <= b.day) {
        const f = b.day > a.day ? (targetDay - a.day) / (b.day - a.day) : 0
        bestRy = a.rightY + f * (b.rightY - a.rightY)
        break
      }
    }
    scrollToRightY(bestRy, true)
  }

  function onPointerDown(ev: PointerEvent) {
    if (!surf || !ev.isPrimary) return
    if (isTouchMode && ev.pointerType === 'touch') return
    if (ev.pointerType !== 'touch' && ev.button !== 0) return
    state.pendingTap = null
    const p = canvasCoords(ev)
    const topH = currentTopH()
    if (p.x <= 24 && p.y >= topH && p.y <= surf.h - BOT_H) {
      if (ev.pointerType !== 'touch') {
        setPlaying(false)
        state.draggingRibbon = true
        opts.canvas.setPointerCapture(ev.pointerId)
        scrubRibbon(p)
      } else {
        state.pendingTap = {
          pointerId: ev.pointerId,
          clientX: ev.clientX,
          clientY: ev.clientY,
          action: () => {
            setPlaying(false)
            scrubRibbon(p)
          },
        }
      }
      return
    }
    const action = findHitAction(p)
    if (action) {
      state.pendingTap = {
        pointerId: ev.pointerId,
        clientX: ev.clientX,
        clientY: ev.clientY,
        action,
      }
    }
  }

  function onPointerMove(ev: PointerEvent) {
    if (isTouchMode && ev.pointerType === 'touch') return
    if (state.draggingRibbon && surf) {
      scrubRibbon(canvasCoords(ev))
      return
    }
    if (state.pendingTap && ev.pointerId === state.pendingTap.pointerId) {
      if (
        Math.hypot(ev.clientX - state.pendingTap.clientX, ev.clientY - state.pendingTap.clientY) >=
        TAP_SLOP_PX
      ) {
        state.pendingTap = null
      }
    }
  }

  function onPointerUp(ev: PointerEvent) {
    if (isTouchMode && ev.pointerType === 'touch') return
    state.draggingRibbon = false
    const tap = state.pendingTap
    state.pendingTap = null
    if (
      tap &&
      ev.pointerId === tap.pointerId &&
      Math.hypot(ev.clientX - tap.clientX, ev.clientY - tap.clientY) < TAP_SLOP_PX
    ) {
      tap.action()
      scheduleTick()
    }
  }

  function cancelPointer() {
    state.draggingRibbon = false
    state.pendingTap = null
  }

  function findInnerScrollable(target: EventTarget | null): HTMLElement | null {
    let el = target instanceof HTMLElement ? target : null
    while (el && el !== opts.viewportEl) {
      if (el.scrollHeight > el.clientHeight + 2) {
        const ov = getComputedStyle(el).overflowY
        if (ov === 'auto' || ov === 'scroll') return el
      }
      el = el.parentElement
    }
    return null
  }

  function touchPanGain() {
    if (!isDesktopLayout) return 1.25
    const rectH = canvasRect.height > 0 ? canvasRect.height : window.innerHeight
    const scaleY = rectH / Math.max(1, surf?.h ?? 380)
    return 1 / Math.max(0.5, scaleY)
  }

  function resetTouchGesture() {
    const prevMode = state.touch.mode
    const didPanCamera = state.touch.didPanCamera
    const wasRibbon = state.draggingRibbon
    state.touch.mode = 'none'
    state.touch.id = -1
    state.touch.startedOnControl = false
    state.touch.stoppedMomentum = false
    state.touch.didPanCamera = false
    state.touch.tapAction = null
    state.touch.scrollEl = null
    state.touch.samples = []
    state.draggingRibbon = false
    if (prevMode === 'pan' && didPanCamera) {
      snapIfMobile()
    } else if (wasRibbon) {
      scheduleTick()
    }
  }

  function onTouchStart(ev: TouchEvent) {
    if (!surf || !isTouchMode) return
    if (ev.touches.length !== 1) {
      resetTouchGesture()
      return
    }
    const targetEl = ev.target instanceof HTMLElement ? ev.target : null
    if (targetEl?.closest('[data-hud="true"]')) return

    const t = ev.touches[0]
    const p = clientToCanvas(t.clientX, t.clientY)
    const topH = currentTopH()
    const startedOnControl = Boolean(targetEl?.closest('a, button, summary, [role="button"]'))
    const wasMoving = !startedOnControl && Math.abs(state.touchVelY) > 45

    if (!startedOnControl) {
      state.touchVelY = 0
      state.navTargetIdx = null
      if (state.playing) setPlaying(false)
    }

    // Left thermal ribbon: dedicated direct touch scrubber
    if (!startedOnControl && p.x <= 24 && p.y >= topH && p.y <= surf.h - BOT_H) {
      state.touch.mode = 'ribbon'
      state.touch.id = t.identifier
      state.touch.startX = t.clientX
      state.touch.startY = t.clientY
      state.touch.lastY = t.clientY
      state.touch.startedOnControl = false
      state.touch.stoppedMomentum = false
      state.touch.didPanCamera = false
      state.touch.tapAction = null
      state.touch.scrollEl = null
      state.draggingRibbon = true
      if (ev.cancelable) ev.preventDefault()
      scrubRibbon(p)
      return
    }

    const now = performance.now()
    state.touch.mode = 'pending'
    state.touch.id = t.identifier
    state.touch.startX = t.clientX
    state.touch.startY = t.clientY
    state.touch.lastY = t.clientY
    state.touch.startedOnControl = startedOnControl
    state.touch.stoppedMomentum = wasMoving
    state.touch.didPanCamera = false
    state.touch.scrollEl = findInnerScrollable(ev.target)
    state.touch.tapAction =
      !wasMoving && !startedOnControl && targetEl === opts.canvas ? findHitAction(p) : null
    state.touch.samples = [{ t: now, y: t.clientY }]
  }

  function findActiveTouch(list: TouchList, id: number): Touch | null {
    for (let i = 0; i < list.length; i++) {
      if (list[i].identifier === id) return list[i]
    }
    return null
  }

  function onTouchMove(ev: TouchEvent) {
    if (!isTouchMode) {
      state.navTargetIdx = null
      if (state.playing) setPlaying(false)
      return
    }
    if (state.touch.mode === 'none') return
    const t = findActiveTouch(ev.touches, state.touch.id)
    if (!t) return

    if (state.touch.mode === 'ribbon') {
      if (ev.cancelable) ev.preventDefault()
      scrubRibbon(clientToCanvas(t.clientX, t.clientY))
      return
    }

    const dx = t.clientX - state.touch.startX
    const dyFromStart = state.touch.startY - t.clientY

    if (state.touch.mode === 'pending') {
      const slop = state.touch.startedOnControl ? 10 : TOUCH_PAN_SLOP_PX
      if (Math.hypot(dx, dyFromStart) < slop) return

      state.touch.mode = 'pan'
      state.touch.tapAction = null
      state.touch.stoppedMomentum = false
      state.touchVelY = 0
      state.navTargetIdx = null
      if (state.playing) setPlaying(false)
      state.touch.lastY = t.clientY
      state.touch.samples = []
    }

    if (state.touch.mode === 'pan') {
      if (ev.cancelable) ev.preventDefault()
      const stepY = state.touch.lastY - t.clientY
      state.touch.lastY = t.clientY

      // Drive overflowing card text directly first, then carry any remainder into camera pan
      let remY = stepY
      const sc = state.touch.scrollEl
      if (sc && sc.scrollHeight > sc.clientHeight + 2 && remY !== 0) {
        const prevTop = sc.scrollTop
        sc.scrollTop = prevTop + remY
        remY -= sc.scrollTop - prevTop
      }

      if (Math.abs(remY) > 0.01) {
        const now = performance.now()
        if (!state.touch.didPanCamera) {
          state.touch.samples = [{ t: now - 16, y: t.clientY + remY }]
        }
        state.touch.didPanCamera = true
        const next = Math.max(0, Math.min(MAX_RIGHT_Y, state.targetRightY + remY * touchPanGain()))
        state.targetRightY = next
        state.camRightY = next
        state.touch.samples.push({ t: now, y: t.clientY })
        while (state.touch.samples.length > 6 || now - state.touch.samples[0].t > 100) {
          if (state.touch.samples.length <= 2) break
          state.touch.samples.shift()
        }
        scheduleTick()
      }
    }
  }

  function onTouchEnd(ev: TouchEvent) {
    if (!isTouchMode || state.touch.mode === 'none') return
    const ended = findActiveTouch(ev.changedTouches, state.touch.id)
    if (!ended) return

    const mode = state.touch.mode
    const tapAction = state.touch.tapAction
    const stoppedMomentum = state.touch.stoppedMomentum
    const didPanCamera = state.touch.didPanCamera
    const samples = state.touch.samples
    state.touch.mode = 'none'
    state.touch.id = -1
    state.touch.startedOnControl = false
    state.touch.stoppedMomentum = false
    state.touch.didPanCamera = false
    state.touch.tapAction = null
    state.touch.scrollEl = null
    state.touch.samples = []
    state.draggingRibbon = false

    if (mode === 'ribbon') {
      if (ev.cancelable) ev.preventDefault()
      scheduleTick()
      return
    }

    if (mode === 'pan') {
      if (ev.cancelable) ev.preventDefault()
      if (!didPanCamera) return
      const now = performance.now()
      let vel = 0
      if (!reducedMotion && samples.length >= 2) {
        const newest = samples[samples.length - 1]
        if (now - newest.t < 85) {
          const oldest = samples[0]
          const dtSec = (newest.t - oldest.t) / 1000
          if (dtSec > 0.008) {
            const rawVel = ((oldest.y - newest.y) / dtSec) * touchPanGain()
            vel = Math.max(-TOUCH_MAX_VEL, Math.min(TOUCH_MAX_VEL, rawVel))
          }
        }
      }
      if (Math.abs(vel) > 80) {
        state.touchVelY = vel
        scheduleTick()
      } else {
        state.touchVelY = 0
        snapIfMobile()
      }
      return
    }

    if (mode === 'pending') {
      if (stoppedMomentum) {
        if (ev.cancelable) ev.preventDefault()
        snapIfMobile()
      } else if (tapAction) {
        if (ev.cancelable) ev.preventDefault()
        tapAction()
        scheduleTick()
      }
    }
  }

  function onTouchCancel() {
    resetTouchGesture()
  }

  function onWheel(ev: WheelEvent) {
    state.navTargetIdx = null
    state.touchVelY = 0
    if (state.playing) setPlaying(false)
    if (isTouchMode) {
      if (ev.cancelable) ev.preventDefault()
      const dyPx =
        ev.deltaMode === 1
          ? ev.deltaY * 16
          : ev.deltaMode === 2
            ? ev.deltaY * window.innerHeight
            : ev.deltaY
      const next = Math.max(0, Math.min(MAX_RIGHT_Y, state.targetRightY + dyPx * 0.65))
      state.targetRightY = next
      if (reducedMotion) state.camRightY = next
      scheduleTick()
    }
  }

  function onScroll() {
    updateTargetFromScroll()
    scheduleTick()
  }

  function onVisibilityChange() {
    if (document.hidden) {
      cancelTick()
    } else {
      state.lastFrameMs = 0
      scheduleTick()
    }
  }

  function onMotionChange(ev: MediaQueryListEvent) {
    reducedMotion = ev.matches
    if (reducedMotion) {
      state.camRightY = state.targetRightY
    } else {
      state.lastFrameMs = 0
    }
    scheduleTick()
  }

  function onKeyDown(ev: KeyboardEvent) {
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return
    const target = ev.target
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLTextAreaElement ||
      target instanceof HTMLSelectElement ||
      (target instanceof HTMLElement && target.isContentEditable)
    ) {
      return
    }
    if (ev.key === ' ') {
      if (
        target instanceof HTMLElement &&
        target.closest('button, a, summary, [role="button"], [contenteditable]')
      ) {
        return
      }
      ev.preventDefault()
      setPlaying(!state.playing)
    } else if (ev.key === 'Escape') {
      state.navTargetIdx = null
      setPlaying(false)
      if (state.focusTrack !== null) {
        state.focusTrack = null
        scheduleTick()
      }
    } else if (ev.key === 'j' || ev.key === 'J' || ev.key === 'ArrowDown') {
      ev.preventDefault()
      scrollToStation((state.navTargetIdx ?? state.activeIdx) + 1)
    } else if (ev.key === 'k' || ev.key === 'K' || ev.key === 'ArrowUp') {
      ev.preventDefault()
      scrollToStation((state.navTargetIdx ?? state.activeIdx) - 1)
    } else if (ev.key === 'd' || ev.key === 'D') {
      const order: DisplayMode[] = ['therm', 'cvbs', 'na589']
      const next = order[(order.indexOf(state.disp) + 1) % order.length]
      state.disp = next
      opts.onDispChange(next)
      scheduleTick()
    } else if (ev.key === '0' || ev.key === 'Home') {
      scrollToStation(0)
    }
  }

  function renderFrame(nowMs: number) {
    rafId = 0
    if (destroyed || document.hidden) return
    if (!surf || !imgData) resizeSurface()
    const s = surf!
    const w = s.w
    const h = s.h
    const dt =
      state.lastFrameMs > 0
        ? Math.min(0.05, Math.max(0, (nowMs - state.lastFrameMs) / 1000))
        : 1 / 60
    state.lastFrameMs = nowMs
    const tSec = reducedMotion ? 0 : nowMs * 0.001

    if (state.playing) {
      if (isTouchMode) {
        if (state.targetRightY >= MAX_RIGHT_Y - 1) {
          setPlaying(false)
        } else {
          state.targetRightY = Math.min(
            MAX_RIGHT_Y,
            state.targetRightY + CRUISE_TOUCH_RY_PER_SEC * dt,
          )
          state.camRightY = state.targetRightY
        }
      } else {
        const maxScroll = Math.max(1, opts.scrollDriver.offsetHeight - window.innerHeight)
        if (window.scrollY >= maxScroll - 2) {
          setPlaying(false)
        } else {
          state.cruiseRemainder += CRUISE_PX_PER_SEC * dt
          const step = Math.trunc(state.cruiseRemainder)
          if (step > 0) {
            state.cruiseRemainder -= step
            window.scrollBy({ top: step, behavior: 'instant' })
            updateTargetFromScroll()
          }
        }
      }
    }

    if (isTouchMode && Math.abs(state.touchVelY) > 1 && state.touch.mode !== 'pan') {
      const next = state.targetRightY + state.touchVelY * dt
      if (next <= 0 || next >= MAX_RIGHT_Y) {
        state.targetRightY = Math.max(0, Math.min(MAX_RIGHT_Y, next))
        state.touchVelY = 0
      } else {
        state.targetRightY = next
        state.touchVelY *= Math.exp(-TOUCH_FRICTION * dt)
        if (Math.abs(state.touchVelY) < 45) {
          state.touchVelY = 0
          snapIfMobile()
        }
      }
    }

    if (reducedMotion || state.touch.mode === 'pan' || state.touch.mode === 'ribbon') {
      state.camRightY = state.targetRightY
    } else {
      const alpha = 1 - Math.exp(-CAM_DAMP_LAMBDA * dt)
      state.camRightY += (state.targetRightY - state.camRightY) * alpha
      if (Math.abs(state.targetRightY - state.camRightY) < 0.05) {
        state.camRightY = state.targetRightY
      }
    }
    if (
      state.navTargetIdx !== null &&
      (Math.abs(STATIONS[state.navTargetIdx].rightY - state.camRightY) < 2 ||
        nowMs - state.navSetMs > 2500)
    ) {
      state.navTargetIdx = null
    }

    const camLeftY = sampleCamLeft(state.camRightY)
    const isWide = isDesktopLayout
    const topH = currentTopH()
    const viewY0 = topH
    const viewY1 = h - BOT_H
    const viewH = viewY1 - viewY0

    const schH = 88
    const portOffset = 24
    const mobCardH = Math.min(220, Math.max(176, Math.round(viewH * 0.36)))
    const mobSchW = Math.min(306, w - 28)
    const mobSchX = Math.max(22, Math.round((w - mobSchW + 18) / 2))
    const mobSchY = Math.max(viewY0 + 92, viewY1 - mobCardH - schH - 6)
    const wfY1 = isWide ? viewY1 : mobSchY - 12

    const rightSchAnchor = (viewY0 + Math.round(viewH * 0.24)) | 0
    const leftAnchor = isWide
      ? (viewY0 + Math.round(viewH * 0.43)) | 0
      : (viewY0 + Math.round((wfY1 - viewY0) * 0.5)) | 0

    const mapX = isWide ? 6 : 4
    const mapW = isWide ? 12 : 10
    const rulerX = isWide ? 22 : 18
    const lanesX0 = 44
    const extraW = isWide ? Math.max(0, w - 640) : 0
    const lanesX1 = isWide ? 284 + Math.round(extraW * 0.42) : w - 6
    const railX = isWide ? lanesX1 + 4 : lanesX1
    const stationX = lanesX1 + 48
    const stationW = w - stationX - 10
    const laneW = (lanesX1 - lanesX0) / TRACKS.length
    const laneCenter = (ti: number) => (lanesX0 + (ti + 0.5) * laneW) | 0

    const leftToY = (ly: number) => leftAnchor + (ly - camLeftY)
    const rightToSchY = (ry: number) => rightSchAnchor + (ry - state.camRightY)

    let bestSt = STATIONS[0]
    let bestDist = Infinity
    for (const st of STATIONS) {
      const d = Math.abs(st.rightY - state.camRightY)
      if (d < bestDist) {
        bestDist = d
        bestSt = st
      }
    }
    state.activeIdx = bestSt.idx

    const uStation = Math.max(0, Math.min(STATIONS.length - 1, state.camRightY / STATION_PITCH))
    const ui0 = Math.min(STATIONS.length - 2, Math.floor(uStation))
    const uFrac = uStation - ui0
    const smoothDay = STATIONS[ui0].day + uFrac * (STATIONS[ui0 + 1].day - STATIONS[ui0].day)
    const curDayInt = Math.max(0, Math.min(TOTAL_DAYS - 1, Math.round(smoothDay)))
    const liveTokM = interpSeries(timelineData.cumTokM, smoothDay)
    const liveOutM = interpSeries(timelineData.cumOutM, smoothDay)
    const liveModel = timelineData.dailyModel[curDayInt] ?? timelineData.dailyModel[0] ?? 'AI'

    const trackReveal = new Float32Array(TRACKS.length)
    let activeChannels = 0
    for (let ti = 0; ti < TRACKS.length; ti++) {
      const birthY = leftToY(dayToLeftY(TRACKS[ti].birthDay))
      const rev = ti === 0 ? 1 : Math.max(0, Math.min(1, (wfY1 + 10 - birthY) / 88))
      trackReveal[ti] = rev
      if (rev > 0.35) {
        activeChannels++
        if (!state.spawnFlash[ti]) state.spawnFlash[ti] = state.booted ? nowMs : -2000
      } else {
        state.spawnFlash[ti] = 0
      }
    }
    if (state.focusTrack !== null && trackReveal[TRACK_BY_ID[state.focusTrack].idx] <= 0.35) {
      state.focusTrack = null
    }
    state.booted = true

    s.clear()
    state.hitRegions = []

    function pushSceneHit(x: number, y: number, bw: number, bh: number, action: () => void) {
      const cy0 = Math.max(viewY0, y)
      const cy1 = Math.min(wfY1, y + bh)
      if (cy1 <= cy0) return
      state.hitRegions.push({ x, y: cy0, w: bw, h: cy1 - cy0, action })
    }

    const placedLabels: Array<{ x: number; y: number; w: number; h: number }> = []
    function boxFree(x: number, y: number, bw: number, bh: number) {
      for (const b of placedLabels) {
        if (x < b.x + b.w + 3 && x + bw + 3 > b.x && y < b.y + b.h + 2 && y + bh + 2 > b.y)
          return false
      }
      return true
    }

    // A. CLIPPED SCROLLING SCENE (on mobile, waterfall occupies viewY0..wfY1 above the docked console)
    s.setClip(viewY0, wfY1)

    // 1. Date ruler, months & AI Model-Era handoff hairlines
    for (let d = 0; d < TOTAL_DAYS; d += 7) {
      const y = leftToY(dayToLeftY(d)) | 0
      if (y <= viewY0 + 2 || y >= wfY1 - 2) continue
      s.hline(rulerX + 16, rulerX + 20, y, 48)
    }
    for (const m of MONTHS) {
      const y = leftToY(dayToLeftY(m.day)) | 0
      if (y <= viewY0 + 5 || y >= wfY1 - 5) continue
      s.hline(rulerX + 20, railX, y, 22, 3)
      s.text(rulerX, y - 3, m.label, 108)
    }

    const actNodeYPre = leftToY(bestSt.leftY) | 0
    for (const era of MODEL_ERAS) {
      const y = leftToY(dayToLeftY(era.day)) | 0
      if (y <= viewY0 + 10 || y >= wfY1 - 8) continue
      s.hline(rulerX + 20, railX - 2, y, 32, 4)
      if (Math.abs(y - actNodeYPre) < 12) continue
      const tag = `AI:${era.tag}`
      const tw = s.textWidth(tag)
      const tx = railX - tw - 4
      if (tx > lanesX0 + 44 && boxFree(tx - 2, y - 9, tw + 4, 9)) {
        s.clearRect(tx - 2, y - 9, tw + 4, 9, true)
        s.text(tx, y - 8, tag, 92)
        placedLabels.push({ x: tx - 2, y: y - 9, w: tw + 4, h: 9 })
      }
    }

    // 2. Vertical Breakout Bus Spine
    if (isWide) {
      s.vline(railX, viewY0, viewY1, 62)
      for (let d = 0; d < TOTAL_DAYS; d += 14) {
        const y = leftToY(dayToLeftY(d)) | 0
        if (y > viewY0 + 2 && y < viewY1 - 2) s.hline(railX - 2, railX + 1, y, 88)
      }
    }

    // 3. 6 Separate Vertical Track Lanes (true-time Bayer spectrogram + forks + phase hatches)
    for (let ti = 0; ti < TRACKS.length; ti++) {
      const tr = TRACKS[ti]
      const cx = laneCenter(ti)
      const dimmed = state.focusTrack !== null && state.focusTrack !== tr.id
      const reveal = trackReveal[ti]
      if (reveal <= 0.01) continue

      const birthY = leftToY(dayToLeftY(tr.birthDay))
      if (birthY < wfY1 + 20) {
        const startY = Math.max(viewY0, birthY | 0)
        const fullEndY = Math.min(wfY1, leftToY(dayToLeftY(TOTAL_DAYS - 1)) | 0)
        const endY = Math.round(startY + (fullEndY - startY) * reveal)

        const arr = timelineData.dailyCommits[tr.id]
        const maxDay = Math.max(...arr, 1)
        for (let sy = startY; sy < endY; sy += 3) {
          const ly = camLeftY + (sy - leftAnchor)
          const df = leftYToDay(ly)
          if (df < tr.birthDay - 0.5) continue
          const dInt = Math.floor(df)
          const frac = df - dInt
          const c0 = arr[Math.max(0, Math.min(TOTAL_DAYS - 1, dInt))] ?? 0
          const c1 = arr[Math.max(0, Math.min(TOTAL_DAYS - 1, dInt + 1))] ?? 0
          const u = 0.5 - 0.5 * Math.cos(frac * Math.PI)
          const cInterp = c0 * (1 - u) + c1 * u
          if (cInterp <= 0.05) continue
          const sh = Math.min(3, endY - sy)
          const inten = normHeat(cInterp, maxDay) * reveal * (dimmed ? 0.25 : 1)
          const hw = Math.max(4, Math.round(inten * (laneW * 0.4)))
          s.heatRect(cx - hw, sy, hw * 2, sh, inten)
        }

        for (const ph of PHASES) {
          if (ph.trackIdx !== ti) continue
          const py0 = Math.max(viewY0, leftToY(dayToLeftY(ph.d0)) | 0)
          const py1 = Math.min(endY, leftToY(dayToLeftY(ph.d1)) | 0)
          if (py1 - py0 > 4) {
            s.hatchedRect(cx - 4, py0, 9, py1 - py0, Math.round((dimmed ? 38 : 98) * reveal), 5, 2)
          }
        }

        if (endY > startY) {
          s.vline(cx, startY, endY, Math.round((dimmed ? 55 : 150) * reveal))
          const pOff = ((tSec * 52 + ti * 37) % Math.max(24, endY - startY)) | 0
          if (!dimmed && reveal > 0.5)
            s.vline(cx, startY + pOff, Math.min(endY, startY + pOff + 5), 225)
        }

        if (tr.parent && birthY >= viewY0 - 20 && birthY <= viewY1 + 20) {
          const pTrack = TRACK_BY_ID[tr.parent]
          const px = laneCenter(pTrack.idx)
          const by = birthY | 0
          const py = by - 12
          const bendX = px + Math.min(12, Math.abs(cx - px))
          const tipX = Math.round(bendX + (cx - bendX) * reveal)
          const col = Math.round((dimmed ? 60 : 215) * reveal)
          s.line(px, py, bendX, by, col)
          s.hline(bendX, tipX, by, col)
          const u = (tSec * 1.15 + ti * 0.23) % 1
          s.circle(Math.round(bendX + (tipX - bendX) * u), by, 2, 255, true)
          if (reveal > 0.72) {
            s.diamond(cx, by, 5, 255, true)
            const bw = s.textWidth(tr.code) + 6
            const bx = Math.max(lanesX0, Math.min(railX - bw - 4, cx - (bw >> 1)))
            const pyPill = by - 16
            s.pill(bx, pyPill, tr.code, 225, false)
            placedLabels.push({ x: bx, y: pyPill, w: bw, h: 11 })
          }
        }
      }
    }

    // 4. Cross-track causal links connected to active milestone
    if (bestSt.event) {
      const ae = bestSt.event
      for (const [aId, bId] of timelineData.links) {
        if (aId !== ae.id && bId !== ae.id) continue
        const a = EVENT_BY_ID[aId]
        const b = EVENT_BY_ID[bId]
        if (!a || !b || trackReveal[a.trackIdx] < 0.35 || trackReveal[b.trackIdx] < 0.35) continue
        const ax = laneCenter(a.trackIdx)
        const bx = laneCenter(b.trackIdx)
        const ay = leftToY(dayToLeftY(a.dayFloat)) | 0
        const by = leftToY(dayToLeftY(b.dayFloat)) | 0
        if ((ay < viewY0 && by < viewY0) || (ay > viewY1 && by > viewY1)) continue
        if (ax === bx) {
          s.vline(ax, ay, by, 215)
        } else {
          const midY = (ay + by) >> 1
          s.vline(ax, ay, midY, 195)
          s.hline(ax, bx, midY, 195)
          s.vline(bx, midY, by, 195)
          const u = (tSec * 1.35) % 1
          s.circle(Math.round(ax + (bx - ax) * u), midY, 2, 255, true)
        }
      }
    }

    // 5. Dynamic left-ruler pointer '>' tracking the ACTIVE event's real-time nodeY
    const actNodeY = leftToY(bestSt.leftY) | 0
    if (actNodeY >= viewY0 + 3 && actNodeY <= wfY1 - 3) {
      const ptrX = lanesX0 - 7
      s.hline(ptrX + 5, laneCenter(bestSt.trackIdx) - 7, actNodeY, 64, 2)
      s.text(ptrX, actNodeY - 3, '>', 255)
    }

    // 6. Scene-anchored Stations + Articulated Diagonal Callout Fan-Out
    const rectW = canvasRect.width > 0 ? canvasRect.width : window.innerWidth
    const rectH = canvasRect.height > 0 ? canvasRect.height : window.innerHeight
    const scaleX = rectW / w
    const scaleY = rectH / h
    opts.sceneDom.style.top = `${Math.round(viewY0 * scaleY)}px`
    opts.sceneDom.style.bottom = `${Math.round(BOT_H * scaleY)}px`

    const maxCardHeightPx = Math.max(58, Math.round((STATION_PITCH - schH - 6) * scaleY))

    const drawOrder = STATIONS.slice().sort((a, b) => {
      const pa = a.idx === bestSt.idx ? 2 : a.idx === state.hoverIdx ? 1 : 0
      const pb = b.idx === bestSt.idx ? 2 : b.idx === state.hoverIdx ? 1 : 0
      return pa - pb
    })

    for (const st of drawOrder) {
      const rev = trackReveal[st.trackIdx]
      const ny = leftToY(st.leftY) | 0
      const schY = Math.round(rightToSchY(st.rightY))
      const portY = schY + portOffset
      const domEl = opts.stationEls[st.idx]

      const isAct = st.idx === bestSt.idx
      const isHov = st.idx === state.hoverIdx
      const stationVisible = isWide ? schY + schH + 128 > viewY0 && schY - 20 < viewY1 : isAct
      const nodeVisible = ny >= viewY0 - 6 && ny <= wfY1 + 6 && rev > 0.25

      if (!stationVisible && domEl) {
        domEl.style.display = 'none'
      }
      if (!stationVisible && !nodeVisible) continue

      const distR = Math.abs(st.rightY - state.camRightY)
      const focus = isAct
        ? 1
        : Math.min(
            1,
            Math.max(0.42, Math.min(1, 1 - Math.max(0, distR - 18) / 185)) * (isHov ? 1.18 : 1),
          )
      const nx = laneCenter(st.trackIdx)
      const dimmed =
        state.focusTrack !== null && st.event !== null && st.event.track !== state.focusTrack

      if (nodeVisible) {
        if (st.event) {
          const e = st.event
          const nv = Math.round(
            (isAct ? 255 : e.kind === 'REL' || e.kind === 'SPAWN' ? 228 : 185) *
              rev *
              (dimmed ? 0.35 : 1),
          )
          if (e.kind === 'REL' || e.kind === 'SPAWN') {
            s.clearRect(nx - 4, ny - 3, 9, 7, true)
            s.fillRect(nx - 3, ny - 2, 7, 5, nv)
          } else {
            s.clearRect(nx - 3, ny - 3, 7, 7, true)
            s.circle(nx, ny, isAct ? 3 : 2, nv, true)
          }
          if (isAct) s.diamond(nx, ny, 6, 255, true)
          else if (isHov) s.diamond(nx, ny, 5, 220, false)

          pushSceneHit(nx - 12, ny - 7, 24, 14, () => scrollToStation(st.idx))

          const lbl = e.short
          const lw = s.textWidth(lbl)
          if (isAct && e.kind !== 'SPAWN') {
            const pw = lw + 6
            let lx = nx + 9
            if (lx + pw > railX - 4) lx = nx - pw - 9
            const ly = ny - 13
            if (lx >= lanesX0 - 2 && ly > viewY0 + 2 && boxFree(lx, ly, pw, 11)) {
              s.pill(lx, ly, lbl, 245, true)
              placedLabels.push({ x: lx, y: ly, w: pw, h: 11 })
            }
          } else if (!isAct && !dimmed && rev > 0.7 && e.kind !== 'SPAWN') {
            let lx = nx + 7
            if (lx + lw + 2 > railX - 4) lx = nx - lw - 7
            const ly = ny - 3
            if (
              lx >= lanesX0 - 2 &&
              ly > viewY0 + 2 &&
              ly < viewY1 - 9 &&
              boxFree(lx - 2, ly - 1, lw + 4, 9)
            ) {
              s.clearRect(lx - 2, ly - 1, lw + 4, 9, true)
              s.text(lx, ly, lbl, Math.round(145 * rev))
              placedLabels.push({ x: lx - 2, y: ly - 1, w: lw + 4, h: 9 })
              pushSceneHit(lx - 2, ly - 2, lw + 4, 11, () => scrollToStation(st.idx))
            }
          }
        } else if (st.key === 'intro') {
          s.diamond(nx, ny, isAct ? 6 : 4, Math.round(255 * focus), true)
        } else if (st.key === 'finale') {
          s.hline(laneCenter(0), laneCenter(TRACKS.length - 1), ny, Math.round(165 * focus))
          s.diamond(nx, ny, isAct ? 6 : 4, Math.round(255 * focus), true)
        }

        if (isWide) {
          s.hline(
            railX - 2,
            railX + 2,
            ny,
            Math.round((isAct ? 255 : stationVisible ? 150 : 75) * rev),
          )
        }
      }

      if (isWide && rev > 0.25 && (stationVisible || nodeVisible)) {
        if (stationVisible) {
          const dy = portY - ny
          const stubL = railX + 5
          const diagDx = Math.max(12, Math.min(30, Math.round(Math.abs(dy))))
          const kneeX = stubL + diagDx
          const jackX = stationX - 4

          const baseV = isAct ? 245 : isHov ? 185 : Math.round(62 + focus * 68)
          const wireV = Math.round(baseV * rev * (dimmed ? 0.42 : 1))
          const innerDash = isAct || isHov ? 0 : 2

          if (ny >= viewY0 - 4 && ny <= viewY1 + 4) {
            s.hline(nx + 7, railX, ny, Math.round(wireV * (isAct ? 1 : 0.72)), innerDash)
            if (isAct || isHov) s.fillRect(railX - 1, ny - 1, 3, 3, wireV)
          }

          s.hline(railX, stubL, ny, wireV)
          s.line(stubL, ny, kneeX, portY, wireV)
          s.hline(kneeX, jackX, portY, wireV)

          if (isAct || isHov) {
            const poly = [
              [nx + 7, ny],
              [railX, ny],
              [stubL, ny],
              [kneeX, portY],
              [jackX, portY],
            ] as const
            const pu = (tSec * 1.45) % 1
            const [px, py] = samplePolyline(poly, pu)
            s.fillRect(Math.round(px) - 1, Math.round(py) - 1, 3, 3, 255)
            const [px2, py2] = samplePolyline(poly, (pu + 0.5) % 1)
            s.set(Math.round(px2), Math.round(py2), 235)
          }
        } else if (nodeVisible && !dimmed) {
          s.hline(nx + 6, railX - 2, ny, Math.round(42 * rev), 3)
        }
      }

      if (stationVisible) {
        if (isWide) {
          drawStationSchematic(s, stationX, schY, stationW, schH, st, tSec, focus)
          s.chevronJack(stationX, portY, Math.round(255 * focus), isAct || isHov)
          pushSceneHit(stationX, schY, stationW, schH, () => scrollToStation(st.idx))
        } else {
          // Mobile handheld deck: render live 60fps schematic docked below the waterfall + articulated trace
          s.setClip(viewY0, viewY1)
          s.clearRect(rulerX - 2, mobSchY - 11, w - rulerX + 2, viewY1 - mobSchY + 11, true)
          s.hline(rulerX, w - 4, mobSchY - 10, 52, 2)

          const portX = Math.max(mobSchX + 18, Math.min(mobSchX + mobSchW - 18, nx))
          const clampedNy = Math.max(viewY0 + 6, Math.min(wfY1 - 4, ny))
          const kneeY = Math.max(clampedNy + 6, mobSchY - 10)
          s.vline(nx, clampedNy + 6, kneeY, 245)
          if (portX !== nx) s.hline(nx, portX, kneeY, 245)
          s.vline(portX, kneeY, mobSchY - 3, 245)
          const mPoly = [
            [nx, clampedNy + 6],
            [nx, kneeY],
            [portX, kneeY],
            [portX, mobSchY - 3],
          ] as const
          const mpu = (tSec * 1.45) % 1
          const [mpx, mpy] = samplePolyline(mPoly, mpu)
          s.fillRect(Math.round(mpx) - 1, Math.round(mpy) - 1, 3, 3, 255)

          drawStationSchematic(s, mobSchX, mobSchY, mobSchW, schH, st, tSec, 1)
          // Top entry jack sitting flush on the top edge above schematic header text
          s.diamond(portX, mobSchY - 2, 3, 255, true)
          s.setClip(viewY0, wfY1)
        }

        if (domEl) {
          domEl.style.display = 'flex'
          if (isWide) {
            const copyLogicalY = schY + schH + 2 - viewY0
            domEl.style.top = '0px'
            domEl.style.bottom = ''
            domEl.style.left = `${Math.round(stationX * scaleX)}px`
            domEl.style.right = ''
            domEl.style.width = `${Math.round(stationW * scaleX)}px`
            domEl.style.maxHeight = `${maxCardHeightPx}px`
            domEl.style.transform = `translate3d(0, ${Math.round(copyLogicalY * scaleY)}px, 0)`
            domEl.style.opacity = String(isAct ? 1 : (0.44 + focus * 0.42).toFixed(2))
          } else {
            const cardTopPx = Math.round((mobSchY + schH + 3 - viewY0) * scaleY)
            const cardHpx = Math.max(0, Math.floor((viewY1 - (mobSchY + schH + 5)) * scaleY))
            domEl.style.top = `${cardTopPx}px`
            domEl.style.bottom = ''
            domEl.style.left = `${Math.round(mobSchX * scaleX)}px`
            domEl.style.right = ''
            domEl.style.width = `${Math.round(mobSchW * scaleX)}px`
            domEl.style.maxHeight = `${cardHpx}px`
            domEl.style.transform = 'none'
            domEl.style.opacity = '1'
          }
        }
      }
    }

    // B. UNCLIPPED TOP & BOTTOM INSTRUMENT BEZELS + LEFT THERMAL & TOKEN RIBBON
    s.resetClip()

    const mapY0 = viewY0 + 5
    const mapH = Math.max(20, viewH - 10)
    s.clearRect(0, viewY0, mapX + mapW + 3, viewH, true)
    s.strokeRect(mapX - 1, mapY0 - 1, mapW + 2, mapH + 2, state.draggingRibbon ? 235 : 62)
    const peakTokM = Math.max(1, timelineData.totals.peakDayTokensB * 1000)
    for (let py = 0; py < mapH; py++) {
      const d = Math.min(TOTAL_DAYS - 1, Math.floor((py / mapH) * TOTAL_DAYS))
      let sum = 0
      for (const tr of TRACKS) sum += timelineData.dailyCommits[tr.id][d] ?? 0
      s.heatRect(mapX, mapY0 + py, mapW - 3, 1, normHeat(sum, MAX_DAILY_COMMITS))
      const tokM = timelineData.dailyTokM[d] ?? 0
      if (tokM > 5) {
        const tv = Math.min(245, Math.round(55 + (tokM / peakTokM) * 190))
        s.hline(mapX + mapW - 2, mapX + mapW - 1, mapY0 + py, tv)
      }
    }
    const visDay0 = Math.max(0, leftYToDay(camLeftY - (leftAnchor - viewY0)))
    const visDay1 = Math.min(TOTAL_DAYS - 1, leftYToDay(camLeftY + (viewY1 - leftAnchor)))
    const brY0 = Math.round(mapY0 + (visDay0 / (TOTAL_DAYS - 1)) * (mapH - 1))
    const brY1 = Math.max(brY0 + 8, Math.round(mapY0 + (visDay1 / (TOTAL_DAYS - 1)) * (mapH - 1)))
    s.strokeRect(mapX - 2, brY0, mapW + 4, Math.min(mapY0 + mapH - brY0, brY1 - brY0), 235)
    const rMapY = Math.round(mapY0 + (smoothDay / (TOTAL_DAYS - 1)) * (mapH - 1))
    if (state.draggingRibbon) {
      s.fillRect(mapX - 3, rMapY - 1, mapW + 7, 3, 255)
    } else {
      s.hline(mapX - 3, mapX + mapW + 3, rMapY, 255)
    }

    // Top bezel (two-row on mobile so .topHud never overlaps track chips)
    s.clearRect(0, 0, w, topH, true)
    s.hline(0, w - 1, topH - 1, 78)
    s.fillRect(6, isWide ? 5 : 7, 5, 5, 255)
    s.text(14, isWide ? 4 : 6, 'NULZ', 255)
    s.text(6, isWide ? 15 : 18, `CH ${activeChannels}/${TRACKS.length}`, 145)
    if (!isWide) s.hline(0, w - 1, 33, 36)

    const chipY = isWide ? 4 : 36
    const meterY = chipY + 15
    for (let ti = 0; ti < TRACKS.length; ti++) {
      const tr = TRACKS[ti]
      const cx = laneCenter(ti)
      const born = trackReveal[ti] > 0.35
      const isOwner =
        (bestSt.event !== null && bestSt.event.track === tr.id) ||
        (bestSt.key === 'intro' && ti === 0)
      const isFocused = state.focusTrack === tr.id
      const flashAge =
        born && state.spawnFlash[ti] > 0 ? Math.min(1, (nowMs - state.spawnFlash[ti]) / 680) : 1

      const fw = Math.min(isWide ? 39 : 46, Math.max(24, (laneW - 2) | 0))
      const fx = cx - (fw >> 1)
      if (!born) {
        s.strokeRect(fx, chipY, fw, 11, 32)
        s.text(cx - 8, chipY + 2, '---', 40)
        s.hline(fx, fx + fw - 1, meterY + 1, 18)
      } else {
        const solid = isOwner || isFocused || flashAge < 0.35
        if (solid) {
          s.fillRect(fx, chipY, fw, 11, 248)
          s.text(cx - (s.textWidth(tr.code) >> 1), chipY + 2, tr.code, 0, true)
        } else {
          s.strokeRect(fx, chipY, fw, 11, 130)
          s.text(cx - (s.textWidth(tr.code) >> 1), chipY + 2, tr.code, 195)
        }
        const arr = timelineData.dailyCommits[tr.id]
        let winC = 0
        for (
          let d = Math.max(0, curDayInt - 7);
          d <= Math.min(TOTAL_DAYS - 1, curDayInt + 7);
          d++
        ) {
          winC += arr[d] ?? 0
        }
        const barW = Math.max(
          2,
          Math.min(fw - 2, Math.round((Math.log1p(winC) / Math.log1p(140)) * (fw - 2))),
        )
        s.hline(fx + 1, fx + fw - 2, meterY + 3, 34)
        s.fillRect(fx + 1, meterY, barW, 4, solid ? 250 : 140)
        if (flashAge < 1) s.brackets(fx - 2, chipY - 2, fw + 4, 15, 3, 255)
      }
      state.hitRegions.push({
        x: fx,
        y: chipY - 2,
        w: fw,
        h: 24,
        action: () => {
          if (!born) {
            const first = EVENTS.find(e => e.track === tr.id)
            if (first) scrollToStation(first.idx + 1)
          } else {
            state.focusTrack = state.focusTrack === tr.id ? null : tr.id
          }
        },
      })
    }

    // Bottom bezel: Date + Live Active AI Model + Real-Time Rolling Token Accumulator
    s.clearRect(0, viewY1, w, BOT_H, true)
    s.hline(0, w - 1, viewY1, 78)
    s.pill(6, viewY1 + 4, dayToDate(smoothDay), 245, true)

    if (isWide) {
      const mdlStr = `AI ${liveModel}`
      const mdlBox = s.pill(74, viewY1 + 4, mdlStr, 195, false)

      const totalB = timelineData.totals.tokensTotal / 1e9
      const tokStr = `TOK ${formatTokensB(liveTokM)}/${totalB.toFixed(1)}B`
      const outStr = `OUT ${liveOutM.toFixed(1)}M`
      const rightText = `${tokStr} · ${outStr}`
      const rx = w - s.textWidth(rightText) - 8
      s.text(rx, viewY1 + 6, tokStr, 245)
      s.text(rx + s.textWidth(tokStr), viewY1 + 6, ` · ${outStr}`, 155)

      const barX = mdlBox.x + mdlBox.w + 8
      const barW = rx - barX - 10
      if (barW >= 24) {
        const tokFrac = Math.max(0, Math.min(1, liveTokM / (totalB * 1000)))
        s.strokeRect(barX, viewY1 + 6, barW, 7, 72)
        const fillW = Math.round((barW - 4) * tokFrac)
        if (fillW > 0) {
          s.heatRect(barX + 2, viewY1 + 8, fillW, 3, 0.85)
          s.fillRect(barX + 2, viewY1 + 8, fillW, 3, 235)
        }
      }
    } else {
      const totalB = (timelineData.totals.tokensTotal / 1e9).toFixed(1)
      const tokStr = `${formatTokensB(liveTokM)}/${totalB}B`
      const rx = w - s.textWidth(tokStr) - 6
      s.text(rx, viewY1 + 6, tokStr, 245)
      const maxModelChars = Math.max(6, Math.floor((rx - 78) / 6))
      s.text(74, viewY1 + 6, liveModel.slice(0, maxModelChars), 195)
    }

    presentSurface(s, ctx!, imgData!, state.disp)

    const needsMotion =
      state.playing ||
      Math.abs(state.touchVelY) > 1 ||
      Math.abs(state.targetRightY - state.camRightY) >= 0.05
    if (!reducedMotion || needsMotion) {
      rafId = requestAnimationFrame(renderFrame)
    }
  }

  // Lock stage geometry, paint first complete frame synchronously, then reveal
  opts.rootEl.dataset.disp = opts.initialDisp
  opts.rootEl.dataset.engine = 'mounting'
  syncTouchDataset()
  resizeSurface(false)
  if (opts.initialStop !== null && !Number.isNaN(opts.initialStop)) {
    const sf = Math.max(0, Math.min(STATIONS.length - 1, opts.initialStop))
    const ry = sf * STATION_PITCH
    state.camRightY = ry
    state.targetRightY = ry
    if (!opts.noScrollInit) scrollToRightY(ry, true)
  } else {
    updateTargetFromScroll()
    state.camRightY = state.targetRightY
  }

  const resizeObserver =
    typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => {
          if (!destroyed) resizeSurface(true)
        })
      : null
  resizeObserver?.observe(opts.canvas)

  window.addEventListener('scroll', onScroll, { passive: true })
  syncWheelListener()
  window.addEventListener('resize', onResize)
  window.addEventListener('keydown', onKeyDown)
  document.addEventListener('visibilitychange', onVisibilityChange)
  desktopQuery?.addEventListener('change', onResize)
  coarseQuery?.addEventListener('change', onResize)
  motionQuery?.addEventListener('change', onMotionChange)
  opts.viewportEl.addEventListener('touchstart', onTouchStart, { passive: false })
  opts.viewportEl.addEventListener('touchmove', onTouchMove, { passive: false })
  opts.viewportEl.addEventListener('touchend', onTouchEnd, { passive: false })
  opts.viewportEl.addEventListener('touchcancel', onTouchCancel)
  opts.canvas.addEventListener('pointerdown', onPointerDown)
  opts.canvas.addEventListener('pointermove', onPointerMove)
  opts.canvas.addEventListener('pointerup', onPointerUp)
  opts.canvas.addEventListener('pointercancel', cancelPointer)
  opts.canvas.addEventListener('lostpointercapture', cancelPointer)

  cancelTick()
  if (!document.hidden) {
    renderFrame(performance.now())
  }
  opts.rootEl.dataset.engine = 'ready'

  return {
    setDisp: d => {
      state.disp = d
      scheduleTick()
    },
    setPlaying,
    scrollToStation,
    stepStation,
    focusTrack: trackId => {
      state.focusTrack = trackId
      scheduleTick()
    },
    setHoverIdx: idx => {
      if (isTouchMode) return
      state.hoverIdx = idx
      scheduleTick()
    },
    destroy: () => {
      destroyed = true
      cancelTick()
      resizeObserver?.disconnect()
      delete opts.rootEl.dataset.engine
      delete opts.rootEl.dataset.touch
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('wheel', onWheel)
      opts.viewportEl.removeEventListener('wheel', onWheel)
      wheelMode = 'none'
      window.removeEventListener('resize', onResize)
      window.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      desktopQuery?.removeEventListener('change', onResize)
      coarseQuery?.removeEventListener('change', onResize)
      motionQuery?.removeEventListener('change', onMotionChange)
      opts.viewportEl.removeEventListener('touchstart', onTouchStart)
      opts.viewportEl.removeEventListener('touchmove', onTouchMove)
      opts.viewportEl.removeEventListener('touchend', onTouchEnd)
      opts.viewportEl.removeEventListener('touchcancel', onTouchCancel)
      opts.canvas.removeEventListener('pointerdown', onPointerDown)
      opts.canvas.removeEventListener('pointermove', onPointerMove)
      opts.canvas.removeEventListener('pointerup', onPointerUp)
      opts.canvas.removeEventListener('pointercancel', cancelPointer)
      opts.canvas.removeEventListener('lostpointercapture', cancelPointer)
    },
  }
}
