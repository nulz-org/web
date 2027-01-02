import { timelineData, type MilestoneDef, type TrackId } from './data'
import { createSurfacePresenter } from './presenter'
import { drawStationSchematic, type StationMeta } from './schematics'
import { normHeat, PixelSurface, samplePolyline, type DisplayMode } from './surface'

const START_MS = Date.parse(`${timelineData.start}T00:00:00Z`)
const DAY_MS = 86_400_000
const TOTAL_DAYS = timelineData.days
const BOT_H = 19
const CRUISE_PX_PER_SEC = 120
const CAM_DAMP_LAMBDA = 14
const DESKTOP_MEDIA = '(min-width: 821px), (min-width: 560px) and (max-height: 480px)'
const COARSE_MEDIA = '(pointer: coarse)'
const TAP_SLOP_PX = 8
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

// Precomputed per-track daily heat, 15-day window meter, and thermal ribbon series
const TRACK_HEAT: Float32Array[] = TRACKS.map(tr => {
  const arr = timelineData.dailyCommits[tr.id]
  let maxDay = 1
  for (let d = 0; d < TOTAL_DAYS; d++) {
    const v = arr[d] ?? 0
    if (v > maxDay) maxDay = v
  }
  const out = new Float32Array(TOTAL_DAYS)
  for (let d = 0; d < TOTAL_DAYS; d++) out[d] = normHeat(arr[d] ?? 0, maxDay)
  return out
})

const TRACK_WIN_BAR: Float32Array[] = TRACKS.map(tr => {
  const arr = timelineData.dailyCommits[tr.id]
  const out = new Float32Array(TOTAL_DAYS)
  const denom = Math.log1p(140)
  for (let d = 0; d < TOTAL_DAYS; d++) {
    let winC = 0
    const d0 = d > 7 ? d - 7 : 0
    const d1 = d + 7 < TOTAL_DAYS ? d + 7 : TOTAL_DAYS - 1
    for (let k = d0; k <= d1; k++) winC += arr[k] ?? 0
    out[d] = Math.log1p(winC) / denom
  }
  return out
})

const DAY_RIBBON_HEAT = new Float32Array(TOTAL_DAYS)
const DAY_RIBBON_TOK = new Uint8Array(TOTAL_DAYS)
{
  const peakTokM = Math.max(1, timelineData.totals.peakDayTokensB * 1000)
  for (let d = 0; d < TOTAL_DAYS; d++) {
    let sum = 0
    for (const tr of TRACKS) sum += timelineData.dailyCommits[tr.id][d] ?? 0
    DAY_RIBBON_HEAT[d] = normHeat(sum, MAX_DAILY_COMMITS)
    const tokM = timelineData.dailyTokM[d] ?? 0
    DAY_RIBBON_TOK[d] = tokM > 5 ? Math.min(245, Math.round(55 + (tokM / peakTokM) * 190)) : 0
  }
}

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

const MAX_LEFT_Y = DAY_LEFT_Y[TOTAL_DAYS - 1]

function rawDayToLeftY(dayFloat: number) {
  const c = Math.max(0, Math.min(TOTAL_DAYS - 1, dayFloat))
  const i0 = Math.floor(c)
  const i1 = Math.min(TOTAL_DAYS - 1, i0 + 1)
  return DAY_LEFT_Y[i0] + (c - i0) * (DAY_LEFT_Y[i1] - DAY_LEFT_Y[i0])
}

function rawLeftYToDay(ly: number) {
  if (ly <= DAY_LEFT_Y[0]) return 0
  if (ly >= MAX_LEFT_Y) return TOTAL_DAYS - 1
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

// Newest-first vertical projection: timelineData.end sits at leftY = 0, start sits at MAX_LEFT_Y
function dayToLeftY(dayFloat: number) {
  return MAX_LEFT_Y - rawDayToLeftY(dayFloat)
}

function leftYToDay(ly: number) {
  return rawLeftYToDay(MAX_LEFT_Y - ly)
}

const REV_EVENTS = EVENTS.slice().reverse()

export const STATION_PITCH = 204

export const STATIONS: StationMeta[] = [
  {
    idx: 0,
    key: 'intro',
    leftY: -26,
    rightY: 0,
    day: TOTAL_DAYS - 1,
    event: null,
    viz: 'eco-topo',
    trackIdx: 5,
  },
  ...REV_EVENTS.map((e, i) => ({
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
    leftY: MAX_LEFT_Y + 36,
    rightY: (EVENTS.length + 1) * STATION_PITCH,
    day: 0,
    event: null,
    viz: 'intro-boot',
    trackIdx: 0,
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

function smoothstep(t: number) {
  const c = Math.max(0, Math.min(1, t))
  return c * c * (3 - 2 * c)
}

export interface TimelineEngineHandle {
  setDisp: (d: DisplayMode) => void
  setPlaying: (on: boolean) => void
  togglePlaying: () => void
  scrollToStation: (idx: number, instant?: boolean, fromCard?: boolean) => void
  focusTrack: (trackId: TrackId | null) => void
  setHoverIdx: (idx: number) => void
  destroy: () => void
}

interface MountOptions {
  rootEl: HTMLElement
  viewportEl: HTMLElement
  stageHostEl: HTMLElement
  stageClassName: string
  scrollDriver: HTMLElement
  sceneDom: HTMLElement
  railScrubEl: HTMLElement
  lvhProbeEl: HTMLElement
  stationEls: HTMLElement[]
  initialDisp: DisplayMode
  initialStop: number | null
  noScrollInit: boolean
  onPlayingChange: (playing: boolean) => void
  onDispChange: (disp: DisplayMode) => void
}

export function mountTimelineEngine(opts: MountOptions): TimelineEngineHandle {
  let scheduleTickRef: () => void = () => {}
  let onFatalPresenterRef: () => void = () => {}

  function makeCanvas(): HTMLCanvasElement {
    const c = document.createElement('canvas')
    c.className = opts.stageClassName
    c.setAttribute('aria-label', 'Interactive nulz project chronograph')
    c.style.height = '100%'
    return c
  }

  let presenter = createSurfacePresenter(
    makeCanvas,
    () => scheduleTickRef(),
    () => onFatalPresenterRef(),
  )
  if (!presenter) {
    delete document.documentElement.dataset.js
    delete opts.rootEl.dataset.engine
    return {
      setDisp: () => {},
      setPlaying: () => {},
      togglePlaying: () => {},
      scrollToStation: () => {},
      focusTrack: () => {},
      setHoverIdx: () => {},
      destroy: () => {},
    }
  }
  let activeCanvas: HTMLCanvasElement = presenter.canvas
  opts.stageHostEl.replaceChildren(activeCanvas)
  if (presenter.drawsFx) opts.rootEl.dataset.gl = '1'
  else delete opts.rootEl.dataset.gl

  let surf: PixelSurface | null = null
  let pendingLogicalW = 640
  let pendingLogicalH = 380
  let cachedRectW = Math.max(1, opts.viewportEl.clientWidth || window.innerWidth)
  let visVh = Math.max(1, window.visualViewport?.height || window.innerHeight)
  let smoothVisVh = visVh
  let maxVh = visVh
  let anchorVh = visVh
  let cachedMaxScroll = Math.max(1, opts.scrollDriver.offsetHeight - anchorVh)
  let lastResizeVw = 0
  let curActiveH = pendingLogicalH
  let sceneClipBotPx = -1

  // Bridges iOS Safari's ~100ms window.scrollY IPC freeze during toolbar collapse/expand
  // using passive screenY touch deltas while dragging and UIScrollView deceleration (exp(-2t)) on flick
  const scrollPred = {
    prevRawY: 0,
    prevRawT: 0,
    rawPos: 0,
    rawVel: 0,
    smoothY: 0,
    staleFrames: 0,
    touching: false,
    touchId: -1,
    lastScreenY: 0,
    lastTouchMs: 0,
    fingerDelta: 0,
    fingerTravel: 0,
    fingerVel: 0,
    fingerMoved: false,
    coasting: false,
  }

  function resetTouchTracking() {
    scrollPred.touching = false
    scrollPred.touchId = -1
    scrollPred.fingerDelta = 0
    scrollPred.fingerTravel = 0
    scrollPred.fingerVel = 0
    scrollPred.fingerMoved = false
    scrollPred.rawVel = 0
    scrollPred.coasting = false
  }

  function syncScrollPred(y: number) {
    const clamped = Math.max(0, Math.min(cachedMaxScroll, y))
    scrollPred.prevRawY = clamped
    scrollPred.prevRawT = performance.now()
    scrollPred.rawPos = clamped
    scrollPred.rawVel = 0
    scrollPred.smoothY = clamped
    scrollPred.staleFrames = 0
    scrollPred.fingerDelta = 0
    scrollPred.fingerTravel = 0
    scrollPred.fingerVel = 0
    scrollPred.fingerMoved = false
    scrollPred.coasting = false
  }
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
    ribbonTouchId: -1,
    pendingTap: null as {
      pointerId: number
      clientX: number
      clientY: number
      action: () => void
    } | null,
    lastFrameMs: 0,
    lastDrawMs: 0,
    lastActivityMs: 0,
    cruiseRemainder: 0,
    spawnFlash: TRACKS.map(() => 0),
    hitRegions: [] as Array<{ x: number; y: number; w: number; h: number; action: () => void }>,
  }

  // Preallocated per-frame scratch buffers and DOM style cache (zero layout thrash on scroll)
  const trackReveal = new Float32Array(TRACKS.length)
  const drawOrder = STATIONS.slice()
  const placedLabels: Array<{ x: number; y: number; w: number; h: number }> = []
  let rowDayInt = new Int16Array(512)
  let rowDayFrac = new Float32Array(512)
  let sceneTopPx = -1
  let sceneBotPx = -1
  const domCache = STATIONS.map(() => ({
    vis: false,
    y: Number.NaN,
    op: -1,
    left: -1,
    width: -1,
    maxH: -1,
  }))

  function markActive() {
    state.lastActivityMs = performance.now()
    state.lastDrawMs = 0
  }

  function syncTouchDataset() {
    if (isTouchMode) opts.rootEl.dataset.touch = '1'
    else delete opts.rootEl.dataset.touch
    state.pendingTap = null
  }

  function currentTopH() {
    return isDesktopLayout ? 30 : 58
  }

  function currentRailGrabX() {
    return isDesktopLayout ? 24 : 16
  }

  function scheduleTick() {
    if (destroyed || document.hidden || !presenter || rafId !== 0) return
    rafId = requestAnimationFrame(renderFrame)
  }
  scheduleTickRef = scheduleTick

  function cancelTick() {
    if (rafId !== 0) {
      cancelAnimationFrame(rafId)
      rafId = 0
    }
  }

  function updateTargetFromScroll() {
    const frac = Math.max(0, Math.min(1, window.scrollY / cachedMaxScroll))
    state.targetRightY = frac * MAX_RIGHT_Y
    if (reducedMotion) state.camRightY = state.targetRightY
  }

  function computeLogicalSize(vw: number, vh: number) {
    const baseW = isDesktopLayout ? 640 : Math.min(440, Math.max(360, Math.round(vw)))
    const minH = isDesktopLayout ? 280 : 420
    const maxH = isDesktopLayout ? 1200 : 1100
    let logicalW = baseW
    let logicalH = Math.round(logicalW * (vh / vw))
    if (logicalH < minH) {
      logicalH = minH
      logicalW = Math.min(960, Math.max(baseW, Math.round(logicalH * (vw / vh))))
    } else if (logicalH > maxH) {
      logicalH = maxH
      logicalW = Math.max(280, Math.round(logicalH * (vw / vh)))
    }
    return { logicalW, logicalH }
  }

  function readVisibleVh() {
    const vv = window.visualViewport
    const raw = vv && vv.scale <= 1.01 ? vv.height : window.innerHeight
    return Math.max(1, Math.round(raw || window.innerHeight))
  }

  function readLayoutModes(vw: number, vh: number) {
    const nextDesktop = desktopQuery ? desktopQuery.matches : vw > 820 || (vw >= 560 && vh <= 480)
    const nextTouch =
      (coarseQuery?.matches ?? false) ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0 && !nextDesktop)
    return { nextDesktop, nextTouch }
  }

  function syncRailScrubGeometry() {
    const sw = pendingLogicalW
    const sh = pendingLogicalH
    const scaleX = cachedRectW / sw
    const scaleY = maxVh / sh
    const topPx = Math.round(currentTopH() * scaleY)
    const botPx = Math.round(BOT_H * scaleY)
    opts.railScrubEl.style.top = `${topPx}px`
    opts.railScrubEl.style.width = `${Math.max(18, Math.round(currentRailGrabX() * scaleX))}px`
    if (isTouchMode) {
      opts.railScrubEl.style.bottom = 'auto'
      opts.railScrubEl.style.height = `${Math.max(60, maxVh - topPx)}px`
    } else {
      opts.railScrubEl.style.bottom = `${botPx}px`
      opts.railScrubEl.style.height = ''
    }
  }

  function resizeSurface(schedule = true, observedW?: number, observedH?: number) {
    const vw = Math.max(
      1,
      Math.round(
        observedW ??
          (opts.viewportEl.clientWidth ||
            document.documentElement.clientWidth ||
            window.innerWidth),
      ),
    )
    const desktopVh = Math.max(
      1,
      Math.round(
        observedH ??
          (opts.viewportEl.clientHeight ||
            document.documentElement.clientHeight ||
            window.innerHeight),
      ),
    )
    const touchVh = readVisibleVh()
    const { nextDesktop, nextTouch } = readLayoutModes(vw, isTouchMode ? touchVh : desktopVh)
    const vh = nextTouch ? touchVh : desktopVh

    // Fast path on touch: Safari toolbar collapse/expand only changes visible height <= maxVh.
    // Viewport, canvas, WebGL FBOs, scroll range, and card layout stay completely untouched (0 layout, 0 drops).
    if (
      surf &&
      nextTouch &&
      nextDesktop === isDesktopLayout &&
      nextTouch === isTouchMode &&
      vw === lastResizeVw &&
      vh <= maxVh
    ) {
      if (vh !== visVh) {
        visVh = vh
        if (schedule) scheduleTick()
      }
      return
    }

    cachedRectW = vw
    visVh = vh
    smoothVisVh = vh
    isDesktopLayout = nextDesktop
    isTouchMode = nextTouch
    syncTouchDataset()

    // Lock touch viewport + canvas height with bounded toolbar headroom so Safari toolbar animations
    // never trigger a relayout/WebGL reallocation without distorting split-screen or Slide Over viewports.
    if (isTouchMode) {
      const lvhPx = Math.ceil(opts.lvhProbeEl.getBoundingClientRect().height)
      const scrW = window.screen?.width || vw
      const scrH = window.screen?.height || vh
      const fullScreenH = vw < vh ? Math.max(scrW, scrH) : Math.min(scrW, scrH)
      anchorVh = Math.max(vh, lvhPx)
      maxVh = Math.max(anchorVh, Math.min(fullScreenH, anchorVh + 160))
      opts.viewportEl.style.height = `${maxVh}px`
      activeCanvas.style.height = '100%'
    } else {
      anchorVh = vh
      maxVh = vh
      opts.viewportEl.style.height = ''
      activeCanvas.style.height = '100%'
    }
    cachedMaxScroll = Math.max(1, opts.scrollDriver.offsetHeight - anchorVh)

    const { logicalW, logicalH } = computeLogicalSize(vw, maxVh)
    lastResizeVw = vw
    pendingLogicalW = logicalW
    pendingLogicalH = logicalH
    sceneTopPx = -1
    sceneBotPx = -1
    sceneClipBotPx = -1

    syncRailScrubGeometry()
    updateTargetFromScroll()
    syncScrollPred(window.scrollY)
    markActive()
    if (schedule) scheduleTick()
  }

  function onResize() {
    if (surf && isTouchMode) {
      const vw = Math.max(1, Math.round(document.documentElement.clientWidth || window.innerWidth))
      const vh = readVisibleVh()
      const { nextDesktop, nextTouch } = readLayoutModes(vw, vh)
      if (
        nextTouch &&
        nextDesktop === isDesktopLayout &&
        nextTouch === isTouchMode &&
        vw === lastResizeVw &&
        vh <= maxVh
      ) {
        if (vh !== visVh) {
          visVh = vh
          scheduleTick()
        }
        return
      }
    }
    resizeSurface(true)
  }

  function onVisualViewportResize() {
    if (!surf || !isTouchMode) return
    const vh = readVisibleVh()
    if (vh <= maxVh && vh !== visVh) {
      visVh = vh
      scheduleTick()
    }
  }

  function setPlaying(on: boolean) {
    state.playing = on
    if (on) state.navTargetIdx = null
    if (!on) state.cruiseRemainder = 0
    opts.onPlayingChange(on)
    if (on) {
      state.lastFrameMs = 0
      scheduleTick()
    }
  }

  function scrollToRightY(ry: number, instant = false) {
    markActive()
    const clampedRy = Math.max(0, Math.min(MAX_RIGHT_Y, ry))
    const useInstant = instant || reducedMotion
    const frac = Math.max(0, Math.min(1, clampedRy / MAX_RIGHT_Y))
    const targetTop = Math.round(frac * cachedMaxScroll)
    window.scrollTo({
      top: targetTop,
      behavior: useInstant ? 'instant' : 'smooth',
    })
    resetTouchTracking()
    if (useInstant) {
      syncScrollPred(targetTop)
      state.targetRightY = clampedRy
      state.camRightY = clampedRy
    }
    scheduleTick()
  }

  function scrollToStation(idx: number, instant = false, fromCard = false) {
    if (fromCard && !isDesktopLayout && idx === state.activeIdx) return
    const clamped = Math.max(0, Math.min(STATIONS.length - 1, idx))
    setPlaying(false)
    state.navTargetIdx = instant || reducedMotion ? null : clamped
    state.navSetMs = performance.now()
    scrollToRightY(STATIONS[clamped].rightY, instant)
  }

  function clientToCanvas(clientX: number, clientY: number) {
    const sw = surf?.w ?? pendingLogicalW
    const sh = surf?.h ?? pendingLogicalH
    return {
      x: (clientX / Math.max(1, cachedRectW)) * sw,
      y: (clientY / Math.max(1, maxVh)) * sh,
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
    const topH = currentTopH()
    const mapY0 = topH + 5
    const mapH = Math.max(20, curActiveH - topH - BOT_H - 10)
    const t = Math.max(0, Math.min(1, (p.y - mapY0) / mapH))
    const targetDay = (1 - t) * (TOTAL_DAYS - 1)
    let bestRy = t * MAX_RIGHT_Y
    if (t <= 0) {
      bestRy = 0
    } else if (t >= 1) {
      bestRy = MAX_RIGHT_Y
    } else {
      for (let i = 0; i < STATIONS.length - 1; i++) {
        const a = STATIONS[i]
        const b = STATIONS[i + 1]
        if (targetDay <= a.day && targetDay >= b.day) {
          const f = a.day > b.day ? (a.day - targetDay) / (a.day - b.day) : 0
          bestRy = a.rightY + f * (b.rightY - a.rightY)
          break
        }
      }
    }
    scrollToRightY(bestRy, true)
  }

  function onRailPointerDown(ev: PointerEvent) {
    if (!surf || !ev.isPrimary || ev.pointerType === 'touch' || ev.button !== 0) return
    setPlaying(false)
    state.draggingRibbon = true
    opts.railScrubEl.setPointerCapture(ev.pointerId)
    scrubRibbon(canvasCoords(ev))
  }

  function onRailPointerMove(ev: PointerEvent) {
    if (ev.pointerType !== 'touch' && state.draggingRibbon && surf) {
      scrubRibbon(canvasCoords(ev))
    }
  }

  function onRailPointerUp(ev: PointerEvent) {
    if (ev.pointerType !== 'touch') state.draggingRibbon = false
  }

  function onPointerDown(ev: PointerEvent) {
    if (!surf || !ev.isPrimary) return
    if (ev.pointerType !== 'touch' && ev.button !== 0) return
    state.pendingTap = null
    const p = canvasCoords(ev)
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
    const tap = state.pendingTap
    state.pendingTap = null
    if (
      tap &&
      ev.pointerId === tap.pointerId &&
      Math.hypot(ev.clientX - tap.clientX, ev.clientY - tap.clientY) < TAP_SLOP_PX
    ) {
      tap.action()
      markActive()
      scheduleTick()
    }
  }

  function cancelPointer() {
    state.draggingRibbon = false
    state.pendingTap = null
  }

  function findActiveTouch(list: TouchList, id: number): Touch | null {
    for (let i = 0; i < list.length; i++) {
      if (list[i].identifier === id) return list[i]
    }
    return null
  }

  function onRailTouchStart(ev: TouchEvent) {
    if (!surf) return
    if (ev.touches.length !== 1) {
      if (state.ribbonTouchId !== -1) {
        state.ribbonTouchId = -1
        state.draggingRibbon = false
        scheduleTick()
      }
      return
    }
    const t = ev.touches[0]
    state.ribbonTouchId = t.identifier
    state.draggingRibbon = true
    state.pendingTap = null
    setPlaying(false)
    if (ev.cancelable) ev.preventDefault()
    scrubRibbon(clientToCanvas(t.clientX, t.clientY))
  }

  function onRailTouchMove(ev: TouchEvent) {
    if (state.ribbonTouchId === -1) return
    const t = findActiveTouch(ev.touches, state.ribbonTouchId)
    if (!t) return
    if (ev.cancelable) ev.preventDefault()
    scrubRibbon(clientToCanvas(t.clientX, t.clientY))
  }

  function onRailTouchEnd(ev: TouchEvent) {
    if (state.ribbonTouchId === -1) return
    if (!findActiveTouch(ev.changedTouches, state.ribbonTouchId)) return
    state.ribbonTouchId = -1
    state.draggingRibbon = false
    if (ev.cancelable) ev.preventDefault()
    scheduleTick()
  }

  function onRailTouchCancel() {
    if (state.ribbonTouchId !== -1) {
      state.ribbonTouchId = -1
      state.draggingRibbon = false
      scheduleTick()
    }
  }

  function onPassiveTouchStart(ev: TouchEvent) {
    if (!isTouchMode || state.ribbonTouchId !== -1) return
    const vv = window.visualViewport
    if (ev.touches.length !== 1 || (vv && vv.scale > 1.01)) {
      resetTouchTracking()
      return
    }
    const targetEl = ev.target instanceof HTMLElement ? ev.target : null
    if (targetEl?.closest('[data-hud="true"]')) return
    const t = ev.touches[0]
    scrollPred.touching = true
    scrollPred.touchId = t.identifier
    scrollPred.lastScreenY = t.screenY
    scrollPred.lastTouchMs = performance.now()
    scrollPred.fingerDelta = 0
    scrollPred.fingerTravel = 0
    scrollPred.fingerVel = 0
    scrollPred.fingerMoved = false
    scrollPred.rawVel = 0
    scrollPred.coasting = false
  }

  function onPassiveTouchMove(ev: TouchEvent) {
    if (state.ribbonTouchId !== -1) return
    if (!isTouchMode || !scrollPred.touching) return
    const vv = window.visualViewport
    if (ev.touches.length !== 1 || (vv && vv.scale > 1.01)) {
      resetTouchTracking()
      return
    }
    const t = findActiveTouch(ev.touches, scrollPred.touchId)
    if (!t) return
    const dy = scrollPred.lastScreenY - t.screenY
    scrollPred.lastScreenY = t.screenY
    if (dy !== 0) {
      const now = performance.now()
      scrollPred.fingerDelta += dy
      scrollPred.fingerTravel += Math.abs(dy)
      scrollPred.fingerMoved = true
      if (scrollPred.fingerTravel >= TAP_SLOP_PX) {
        state.navTargetIdx = null
        if (state.playing) setPlaying(false)
      }
      const dtT = Math.max(0.004, Math.min(0.05, (now - scrollPred.lastTouchMs) / 1000))
      const instVel = Math.max(-4500, Math.min(4500, dy / dtT))
      scrollPred.fingerVel = scrollPred.fingerVel * 0.4 + instVel * 0.6
      scrollPred.lastTouchMs = now
    }
  }

  function onPassiveTouchEnd(ev: TouchEvent) {
    if (!scrollPred.touching) return
    if (ev.touches.length > 0 && findActiveTouch(ev.touches, scrollPred.touchId)) return
    scrollPred.touching = false
    scrollPred.touchId = -1
    const isCancel = ev.type === 'touchcancel'
    if (
      !isCancel &&
      scrollPred.fingerMoved &&
      performance.now() - scrollPred.lastTouchMs <= 70 &&
      Math.abs(scrollPred.fingerVel) > 25
    ) {
      scrollPred.rawVel = scrollPred.fingerVel
      scrollPred.coasting = true
    } else {
      scrollPred.rawVel = 0
      scrollPred.fingerVel = 0
      scrollPred.coasting = false
    }
  }

  function onWheel() {
    state.navTargetIdx = null
    scrollPred.coasting = false
    scrollPred.rawVel = 0
    if (state.playing) setPlaying(false)
  }

  function onScroll() {
    updateTargetFromScroll()
    markActive()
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
    if (destroyed || document.hidden || !presenter) return
    state.lastDrawMs = nowMs
    const needsSwap = !surf || surf.w !== pendingLogicalW || surf.h !== pendingLogicalH
    if (needsSwap) {
      surf = new PixelSurface(pendingLogicalW, pendingLogicalH)
      presenter.resize(pendingLogicalW, pendingLogicalH)
      if (!presenter) return
    }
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
      if (window.scrollY >= cachedMaxScroll - 2) {
        setPlaying(false)
      } else {
        const pxPerSec = Math.max(76, cachedMaxScroll * (CRUISE_PX_PER_SEC / 17600))
        state.cruiseRemainder += pxPerSec * dt
        const step = Math.trunc(state.cruiseRemainder)
        if (step > 0) {
          state.cruiseRemainder -= step
          window.scrollBy({ top: step, behavior: 'instant' })
        }
      }
    }

    // Read fresh native scrollY and visible viewport height at vblank before any DOM writes
    if (isTouchMode) {
      const liveVh = readVisibleVh()
      if (liveVh <= maxVh && liveVh !== visVh) {
        visVh = liveVh
      }
      if (reducedMotion) {
        smoothVisVh = visVh
      } else {
        smoothVisVh += (visVh - smoothVisVh) * (1 - Math.exp(-18 * dt))
        if (Math.abs(visVh - smoothVisVh) < 0.5) smoothVisVh = visVh
      }
    } else {
      smoothVisVh = visVh
    }

    if (!state.draggingRibbon) {
      const curRawY = Math.max(0, Math.min(cachedMaxScroll, window.scrollY))
      if (isTouchMode && !reducedMotion && !state.playing) {
        if (scrollPred.touching) {
          if (curRawY !== scrollPred.prevRawY) {
            scrollPred.prevRawY = curRawY
            scrollPred.prevRawT = nowMs
            scrollPred.staleFrames = 0
            scrollPred.rawPos = curRawY
            scrollPred.fingerDelta = 0
          } else {
            scrollPred.staleFrames++
            if (scrollPred.fingerDelta !== 0) {
              scrollPred.rawPos = Math.max(
                0,
                Math.min(cachedMaxScroll, scrollPred.rawPos + scrollPred.fingerDelta),
              )
              scrollPred.fingerDelta = 0
            }
          }
          scrollPred.smoothY += (scrollPred.rawPos - scrollPred.smoothY) * (1 - Math.exp(-28 * dt))
          if (Math.abs(scrollPred.rawPos - scrollPred.smoothY) < 0.35) {
            scrollPred.smoothY = scrollPred.rawPos
          }
        } else if (scrollPred.coasting && state.navTargetIdx === null) {
          if (curRawY !== scrollPred.prevRawY) {
            const obsDt = Math.max(0.012, Math.min(0.25, (nowMs - scrollPred.prevRawT) / 1000))
            const obsDy = curRawY - scrollPred.prevRawY
            const rawEstVel =
              (obsDy / obsDt) * (scrollPred.staleFrames > 0 ? Math.exp(-0.9 * obsDt) : 1)
            const estVel = Math.max(-4500, Math.min(4500, rawEstVel))
            scrollPred.rawVel =
              scrollPred.staleFrames > 0 ? estVel : scrollPred.rawVel * 0.25 + estVel * 0.75
            scrollPred.rawPos = curRawY
            scrollPred.prevRawY = curRawY
            scrollPred.prevRawT = nowMs
            scrollPred.staleFrames = 0
          } else {
            scrollPred.staleFrames++
            if (nowMs - scrollPred.prevRawT <= 150 && Math.abs(scrollPred.rawVel) > 25) {
              scrollPred.rawVel *= Math.exp(-2.0 * dt)
              scrollPred.rawPos = Math.max(
                0,
                Math.min(cachedMaxScroll, scrollPred.rawPos + scrollPred.rawVel * dt),
              )
            } else {
              scrollPred.rawVel = 0
              scrollPred.coasting = false
              scrollPred.rawPos = curRawY
            }
          }
          scrollPred.smoothY += (scrollPred.rawPos - scrollPred.smoothY) * (1 - Math.exp(-16 * dt))
          if (Math.abs(scrollPred.rawPos - scrollPred.smoothY) < 0.35) {
            scrollPred.smoothY = scrollPred.rawPos
          }
        } else {
          scrollPred.prevRawY = curRawY
          scrollPred.prevRawT = nowMs
          scrollPred.staleFrames = 0
          scrollPred.rawVel = 0
          scrollPred.rawPos = curRawY
          scrollPred.smoothY = curRawY
        }
        state.targetRightY = (scrollPred.smoothY / cachedMaxScroll) * MAX_RIGHT_Y
      } else {
        if (state.playing) syncScrollPred(curRawY)
        const frac = curRawY / cachedMaxScroll
        state.targetRightY = frac * MAX_RIGHT_Y
      }
    }

    // Direct coupling on touch (already C1-smoothed in scrollPred); exponential damp on desktop wheel
    if (reducedMotion || state.draggingRibbon || isTouchMode) {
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
    const isSplitMob = !isWide
    const topH = currentTopH()
    const scaleX = cachedRectW / w
    const scaleY = maxVh / h
    const curVisVh = Math.round(smoothVisVh)
    const activeH = Math.min(h, Math.max(topH + BOT_H + 80, Math.round(curVisVh / scaleY)))
    curActiveH = activeH
    const viewY0 = topH
    const viewY1 = activeH - BOT_H
    const viewH = viewY1 - viewY0
    const anchorH = Math.min(h, Math.max(topH + BOT_H + 80, Math.round(anchorVh / scaleY)))
    const anchorViewH = anchorH - topH - BOT_H
    const anchorViewY1 = viewY0 + anchorViewH

    const uStation = Math.max(0, Math.min(STATIONS.length - 1, state.camRightY / STATION_PITCH))
    const lastIdx = STATIONS.length - 1

    const schH = isWide ? 88 : 84
    const portOffset = isWide ? 24 : 22
    const layoutPitch = isWide ? STATION_PITCH : 296

    const rightMid = isWide
      ? viewY0 + Math.round(anchorViewH * (anchorViewH < 280 ? 0.14 : 0.23))
      : viewY0 + Math.round(anchorViewH * 0.21)
    const rightStart = isWide ? viewY0 + (anchorViewH < 280 ? 10 : 14) : viewY0 + 12
    const rightEnd = isWide
      ? Math.max(rightMid, anchorViewY1 - 216)
      : Math.max(
          rightStart,
          Math.min(Math.min(anchorViewY1, viewY1) - 294, viewY0 + Math.round(anchorViewH * 0.66)),
        )
    const introSpan = 1.8
    const outroSpan = isWide ? 1.8 : 2.5
    const introK = smoothstep(uStation / introSpan)
    const outroK = smoothstep((uStation - (lastIdx - outroSpan)) / outroSpan)
    const rightSchAnchor = Math.round(
      rightStart + introK * (rightMid - rightStart) + outroK * (rightEnd - rightMid),
    )

    const c0 = CAM_LEFT_STOPS[0]
    const cN = CAM_LEFT_STOPS[lastIdx]
    const leftProg = Math.max(0, Math.min(1, (camLeftY - c0) / Math.max(1, cN - c0)))
    const leftAnchorStart = isWide
      ? viewY0 + Math.round(anchorViewH * 0.22)
      : viewY0 + Math.round(anchorViewH * 0.16)
    const leftAnchorEnd = isWide
      ? viewY0 + Math.round(anchorViewH * (anchorViewH < 280 ? 0.56 : 0.6))
      : viewY0 + Math.round(anchorViewH * 0.72)
    const leftAnchor = Math.round(leftAnchorStart + leftProg * (leftAnchorEnd - leftAnchorStart))

    const mapX = isWide ? 6 : 3
    const mapW = isWide ? 12 : 6
    const rulerX = isWide ? 22 : 12
    const lanesX0 = isWide ? 42 : 30
    const extraW = isWide ? Math.max(0, w - 640) : 0
    const lanesX1 = isWide ? 284 + Math.round(extraW * 0.42) : Math.round(w * 0.266)
    const railX = lanesX1 + 3
    const stationX = isWide ? lanesX1 + 48 : railX + 19
    const stationW = isWide ? w - stationX - 10 : w - stationX - 4
    const laneW = (lanesX1 - lanesX0) / TRACKS.length
    const laneCenter = (ti: number) => (lanesX0 + (ti + 0.5) * laneW) | 0

    const camRightScaled = (state.camRightY / STATION_PITCH) * layoutPitch
    const leftToY = (ly: number) => leftAnchor + (ly - camLeftY)
    const rightToSchY = (stIdx: number) => rightSchAnchor + (stIdx * layoutPitch - camRightScaled)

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

    const ui0 = Math.min(STATIONS.length - 2, Math.floor(uStation))
    const uFrac = uStation - ui0
    const smoothDay = STATIONS[ui0].day + uFrac * (STATIONS[ui0 + 1].day - STATIONS[ui0].day)
    const curDayInt = Math.max(0, Math.min(TOTAL_DAYS - 1, Math.round(smoothDay)))
    const liveTokM = interpSeries(timelineData.cumTokM, smoothDay)
    const liveOutM = interpSeries(timelineData.cumOutM, smoothDay)
    const liveModel = timelineData.dailyModel[curDayInt] ?? timelineData.dailyModel[0] ?? 'AI'

    let activeChannels = 0
    for (let ti = 0; ti < TRACKS.length; ti++) {
      const birthY = leftToY(dayToLeftY(TRACKS[ti].birthDay))
      // Keep child lanes at full reveal while birthY is visible; fade out only as birthY exits viewY0
      const rev = ti === 0 ? 1 : Math.max(0, Math.min(1, (birthY - (viewY0 - 30)) / 48))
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
    state.hitRegions.length = 0
    placedLabels.length = 0

    function pushSceneHit(
      x: number,
      y: number,
      bw: number,
      bh: number,
      action: () => void,
      clipY0 = viewY0,
      clipY1 = viewY1,
    ) {
      const cy0 = Math.max(clipY0, y)
      const cy1 = Math.min(clipY1, y + bh)
      if (cy1 <= cy0) return
      state.hitRegions.push({ x, y: cy0, w: bw, h: cy1 - cy0, action })
    }

    function boxFree(x: number, y: number, bw: number, bh: number) {
      for (const b of placedLabels) {
        if (x < b.x + b.w + 3 && x + bw + 3 > b.x && y < b.y + b.h + 2 && y + bh + 2 > b.y)
          return false
      }
      return true
    }

    // A. CLIPPED SCROLLING SCENE
    s.setClip(viewY0, viewY1)

    // 1. Date ruler, months & AI Model-Era handoff hairlines
    for (let d = 0; d < TOTAL_DAYS; d += 7) {
      const y = leftToY(dayToLeftY(d)) | 0
      if (y <= viewY0 + 2 || y >= viewY1 - 2) continue
      s.hline(lanesX0 - 6, lanesX0 - 2, y, 48)
    }
    for (const m of MONTHS) {
      const y = leftToY(dayToLeftY(m.day)) | 0
      if (y <= viewY0 + 5 || y >= viewY1 - 5) continue
      s.hline(lanesX0 - 2, railX, y, 22, 3)
      s.text(rulerX, y - 3, m.label, 108)
    }

    const actNodeYPre = leftToY(bestSt.leftY) | 0
    if (!isSplitMob) {
      for (const era of MODEL_ERAS) {
        const y = leftToY(dayToLeftY(era.day)) | 0
        if (y <= viewY0 + 10 || y >= viewY1 - 8) continue
        s.hline(lanesX0 - 2, railX - 2, y, 32, 4)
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
    }

    // 2. Vertical Breakout Bus Spine
    s.vline(railX, viewY0, viewY1, 62)
    for (let d = 0; d < TOTAL_DAYS; d += 14) {
      const y = leftToY(dayToLeftY(d)) | 0
      if (y > viewY0 + 2 && y < viewY1 - 2) s.hline(railX - 2, railX + 1, y, 88)
    }

    // 3. 6 Separate Vertical Track Lanes (true-time Bayer spectrogram + forks + phase hatches)
    const wfRows = Math.max(0, Math.ceil((viewY1 - viewY0) / 3))
    if (wfRows > rowDayInt.length) {
      rowDayInt = new Int16Array(wfRows + 32)
      rowDayFrac = new Float32Array(wfRows + 32)
    }
    const maxLy = MAX_LEFT_Y
    let dCur = TOTAL_DAYS - 1
    for (let r = 0; r < wfRows; r++) {
      const ly = camLeftY + (viewY0 + r * 3 - leftAnchor)
      const revLy = maxLy - ly
      if (revLy >= maxLy) {
        rowDayInt[r] = TOTAL_DAYS - 1
        rowDayFrac[r] = 0
      } else if (revLy <= 0) {
        rowDayInt[r] = 0
        rowDayFrac[r] = 0
      } else {
        while (dCur > 0 && DAY_LEFT_Y[dCur] > revLy) dCur--
        const span = DAY_LEFT_Y[dCur + 1] - DAY_LEFT_Y[dCur]
        rowDayInt[r] = dCur
        rowDayFrac[r] = span > 0.001 ? (revLy - DAY_LEFT_Y[dCur]) / span : 0
      }
    }

    const rawTopY = leftToY(0)
    const rawBotY = leftToY(maxLy)
    const fullStartY = Math.max(viewY0, rawTopY | 0)
    const introBusY = leftToY(STATIONS[0].leftY) | 0
    const finaleY = leftToY(STATIONS[lastIdx].leftY) | 0
    const tailLen = 12
    const minHw = isSplitMob ? 2 : 4
    const maxHwScale = laneW * 0.4
    if (rawTopY >= viewY0 + 4 && rawTopY <= viewY1 - 4) {
      s.hline(lanesX0 - 2, railX, rawTopY | 0, 32, 3)
    }
    for (let ti = 0; ti < TRACKS.length; ti++) {
      const tr = TRACKS[ti]
      const cx = laneCenter(ti)
      const dimmed = state.focusTrack !== null && state.focusTrack !== tr.id
      const reveal = trackReveal[ti]
      if (reveal <= 0.01) continue

      const birthY = leftToY(dayToLeftY(tr.birthDay))
      if (birthY > viewY0 - 20) {
        const startY = fullStartY
        const endY = Math.min(viewY1, birthY | 0)

        const heatArr = TRACK_HEAT[ti]
        const revMul = reveal * (dimmed ? 0.25 : 1)
        const r0 = Math.max(0, Math.floor((startY - viewY0) / 3))
        const r1 = Math.min(wfRows, Math.ceil((endY - viewY0) / 3))
        for (let r = r0; r < r1; r++) {
          const dInt = rowDayInt[r]
          if (dInt < tr.birthDay) continue
          const frac = rowDayFrac[r]
          const h0 = heatArr[dInt]
          const h1 = dInt + 1 < TOTAL_DAYS ? heatArr[dInt + 1] : h0
          const inten = (h0 + (h1 - h0) * frac) * revMul
          if (inten <= 0.015) continue
          const sy = viewY0 + r * 3
          const sh = Math.min(3, endY - sy)
          if (sh <= 0) continue
          const hw = Math.max(minHw, Math.round(inten * maxHwScale))
          s.heatRect(cx - hw, sy, hw * 2, sh, inten)
        }

        // Tapered decay tail above the latest recorded day into the top live ecosystem bus
        if (reveal > 0.7 && rawTopY > viewY0 - 2) {
          const lastInten = heatArr[TOTAL_DAYS - 1] * revMul
          if (lastInten > 0.015) {
            const baseHw = Math.max(minHw, Math.round(lastInten * maxHwScale))
            const minTopY = Math.max(viewY0, introBusY + 2)
            for (let step = 0; step < 4; step++) {
              const tyBot = (rawTopY | 0) - step * 3
              if (tyBot <= minTopY) break
              const k = 1 - (step + 1) / 4.5
              const thw = Math.max(1, Math.round(baseHw * k))
              const ty0 = Math.max(minTopY, tyBot - 3)
              const tsh = tyBot - ty0
              if (tsh > 0) s.heatRect(cx - thw, ty0, thw * 2, tsh, lastInten * k * 0.85)
            }
          }
        }

        for (const ph of PHASES) {
          if (ph.trackIdx !== ti) continue
          const py0 = Math.max(startY, leftToY(dayToLeftY(ph.d1)) | 0)
          const py1 = Math.min(endY, leftToY(dayToLeftY(ph.d0)) | 0)
          if (py1 - py0 > 4) {
            const phw = isSplitMob ? 3 : 4
            s.hatchedRect(
              cx - phw,
              py0,
              phw * 2 + 1,
              py1 - py0,
              Math.round((dimmed ? 38 : 98) * reveal),
              5,
              2,
            )
          }
        }

        if (endY > startY) {
          s.vline(cx, startY, endY, Math.round((dimmed ? 55 : 150) * reveal))
          const pOff = ((tSec * 52 + ti * 37) % Math.max(24, endY - startY)) | 0
          if (!dimmed && reveal > 0.5)
            s.vline(cx, Math.max(startY, endY - pOff - 5), endY - pOff, 225)
        }

        // Top lead from the latest recorded day into the collective live ecosystem bus
        if (reveal > 0.7 && rawTopY > viewY0 - 4 && introBusY < (rawTopY | 0)) {
          const leadY0 = Math.max(viewY0, introBusY)
          const leadY1 = Math.min(viewY1, rawTopY | 0)
          const leadCol = Math.round((dimmed ? 48 : bestSt.idx === 0 ? 185 : 112) * reveal)
          if (leadY1 > leadY0) {
            s.vline(cx, leadY0, leadY1, leadCol)
            const leadSpan = (rawTopY | 0) - introBusY
            if (!dimmed && leadSpan > tailLen && bestSt.idx === 0) {
              const pu = (tSec * 1.4 + ti * 0.17) % 1
              const pyPulse = Math.round((rawTopY | 0) - pu * leadSpan)
              if (pyPulse >= viewY0 && pyPulse <= viewY1) s.fillRect(cx - 1, pyPulse, 3, 2, 235)
            }
          }
          if (introBusY >= viewY0 + 1 && introBusY <= viewY1 - 1) {
            s.fillRect(cx - 1, introBusY - 1, 3, 3, Math.min(245, leadCol + 35))
          }
        }

        // Root lead connecting Day 1 origin diamond at bottom into VQ-FW lane
        if (ti === 0 && rawBotY < viewY1 + 4 && finaleY > (rawBotY | 0)) {
          const rootY0 = Math.max(viewY0, rawBotY | 0)
          const rootY1 = Math.min(viewY1, finaleY)
          if (rootY1 > rootY0) {
            s.vline(cx, rootY0, rootY1, dimmed ? 48 : bestSt.idx === lastIdx ? 185 : 112, 2)
          }
        }

        if (tr.parent && birthY >= viewY0 - 20 && birthY <= viewY1 + 20) {
          const pTrack = TRACK_BY_ID[tr.parent]
          const px = laneCenter(pTrack.idx)
          const by = birthY | 0
          const py = by + 12
          const bendX = px + Math.min(isSplitMob ? 6 : 12, Math.abs(cx - px))
          const col = Math.round((dimmed ? 60 : 215) * reveal)
          s.line(px, py, bendX, by, col)
          s.hline(bendX, cx, by, col)
          const u = (tSec * 1.15 + ti * 0.23) % 1
          s.circle(Math.round(bendX + (cx - bendX) * u), by, 2, Math.round(255 * reveal), true)
          s.diamond(cx, by, isSplitMob ? 4 : 5, Math.round(255 * reveal), true)
          if (!isSplitMob && reveal > 0.5 && by + 6 < viewY1 - 11) {
            const bw = s.textWidth(tr.code) + 6
            const bx = Math.max(lanesX0, Math.min(railX - bw - 4, cx - (bw >> 1)))
            const pyPill = by + 6
            s.pill(bx, pyPill, tr.code, Math.round(225 * reveal), false)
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
    if (actNodeY >= viewY0 + 3 && actNodeY <= viewY1 - 3) {
      const ptrX = lanesX0 - 7
      s.hline(ptrX + 5, laneCenter(bestSt.trackIdx) - 7, actNodeY, 64, 2)
      s.text(ptrX, actNodeY - 3, '>', 255)
    }

    // 6. Scene-anchored Stations + Articulated Callout Fan-Out
    const nextSceneTop = Math.round(viewY0 * scaleY)
    const nextSceneBot = Math.round(BOT_H * scaleY)
    if (nextSceneTop !== sceneTopPx) {
      sceneTopPx = nextSceneTop
      opts.sceneDom.style.top = `${nextSceneTop}px`
      if (isTouchMode) {
        opts.sceneDom.style.bottom = 'auto'
        opts.sceneDom.style.height = `${Math.max(80, maxVh - nextSceneTop)}px`
      } else {
        opts.sceneDom.style.height = ''
      }
    }
    if (isTouchMode) {
      const nextClipBot = Math.max(0, maxVh - curVisVh + nextSceneBot)
      if (nextClipBot !== sceneClipBotPx) {
        sceneClipBotPx = nextClipBot
        opts.sceneDom.style.clipPath = `inset(0px 0px ${nextClipBot}px 0px)`
      }
    } else if (nextSceneBot !== sceneBotPx) {
      sceneBotPx = nextSceneBot
      opts.sceneDom.style.bottom = `${nextSceneBot}px`
      opts.sceneDom.style.clipPath = ''
    }

    const maxCardHeightPx = Math.max(
      58,
      Math.round((layoutPitch - schH - (isWide ? 8 : 22)) * scaleY),
    )
    const cardLeftPx = Math.round(stationX * scaleX)
    const cardWidthPx = Math.round(stationW * scaleX)

    drawOrder.sort((a, b) => {
      const pa = a.idx === bestSt.idx ? 2 : a.idx === state.hoverIdx ? 1 : 0
      const pb = b.idx === bestSt.idx ? 2 : b.idx === state.hoverIdx ? 1 : 0
      return pa - pb
    })

    for (const st of drawOrder) {
      const rev = trackReveal[st.trackIdx]
      const ny = leftToY(st.leftY) | 0
      const schY = Math.round(rightToSchY(st.idx))
      const portY = schY + portOffset
      const domEl = opts.stationEls[st.idx]
      const cache = domCache[st.idx]

      const isAct = st.idx === bestSt.idx
      const isHov = st.idx === state.hoverIdx
      const stationVisible = schY + schH + 200 > viewY0 && schY - 20 < viewY1
      const nodeVisible = ny >= viewY0 - 6 && ny <= viewY1 + 6 && rev > 0.25

      if (!stationVisible && domEl && cache.vis) {
        cache.vis = false
        domEl.style.visibility = 'hidden'
        domEl.style.pointerEvents = 'none'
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
          if (isAct) s.diamond(nx, ny, isSplitMob ? 5 : 6, 255, true)
          else if (isHov) s.diamond(nx, ny, 5, 220, false)

          pushSceneHit(nx - 12, ny - 7, 24, 14, () => scrollToStation(st.idx))

          if (!isSplitMob) {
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
          }
        } else if (st.key === 'intro') {
          const x0 = laneCenter(0)
          const x1 = laneCenter(TRACKS.length - 1)
          s.hline(x0, x1, ny, Math.round((isAct ? 210 : 145) * focus))
          if (isAct && x1 > x0) {
            const bu = (tSec * 1.1) % 1
            s.fillRect(Math.round(x0 + (x1 - x0) * bu) - 1, ny - 1, 3, 3, 245)
          }
          s.diamond(nx, ny, isAct ? 6 : 4, Math.round(255 * focus), true)
        } else if (st.key === 'finale') {
          s.diamond(nx, ny, isAct ? 6 : 4, Math.round(255 * focus), true)
        }

        s.hline(
          railX - 2,
          railX + 2,
          ny,
          Math.round((isAct ? 255 : stationVisible ? 150 : 75) * rev),
        )
      }

      if (rev > 0.25 && (stationVisible || nodeVisible)) {
        if (stationVisible) {
          const dy = portY - ny
          const stubL = railX + (isSplitMob ? 3 : 5)
          const diagDx = isSplitMob
            ? Math.max(6, Math.min(12, Math.round(Math.abs(dy))))
            : Math.max(12, Math.min(30, Math.round(Math.abs(dy))))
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
        drawStationSchematic(s, stationX, schY, stationW, schH, st, tSec, focus)
        s.chevronJack(stationX, portY, Math.round(255 * focus), isAct || isHov)
        pushSceneHit(stationX, schY, stationW, schH, () => scrollToStation(st.idx), viewY0, viewY1)

        if (domEl) {
          if (!cache.vis) {
            cache.vis = true
            domEl.style.visibility = 'visible'
            domEl.style.pointerEvents = 'auto'
          }
          if (cache.left !== cardLeftPx) {
            cache.left = cardLeftPx
            domEl.style.left = `${cardLeftPx}px`
          }
          if (cache.width !== cardWidthPx) {
            cache.width = cardWidthPx
            domEl.style.width = `${cardWidthPx}px`
          }
          if (cache.maxH !== maxCardHeightPx) {
            cache.maxH = maxCardHeightPx
            domEl.style.maxHeight = `${maxCardHeightPx}px`
          }
          const copyYpx = Math.round((schY + schH + 2 - viewY0) * scaleY)
          if (cache.y !== copyYpx) {
            cache.y = copyYpx
            domEl.style.transform = `translate3d(0, ${copyYpx}px, 0)`
          }
          const opVal = isAct ? 1 : 0.44 + focus * 0.42
          const opStep = Math.round(opVal * 50)
          if (cache.op !== opStep) {
            cache.op = opStep
            domEl.style.opacity = (opStep / 50).toFixed(2)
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
    const ribbonW = mapW - 3
    for (let py = 0; py < mapH; py++) {
      const d = Math.max(0, TOTAL_DAYS - 1 - (((py * TOTAL_DAYS) / mapH) | 0))
      const rh = DAY_RIBBON_HEAT[d]
      if (rh > 0.015) s.heatRect(mapX, mapY0 + py, ribbonW, 1, rh)
      const tv = DAY_RIBBON_TOK[d]
      if (tv > 0) s.hline(mapX + mapW - 2, mapX + mapW - 1, mapY0 + py, tv)
    }
    const dayToMapY = (d: number) =>
      Math.round(mapY0 + ((TOTAL_DAYS - 1 - d) / (TOTAL_DAYS - 1)) * (mapH - 1))
    const visDayTop = Math.min(TOTAL_DAYS - 1, leftYToDay(camLeftY - (leftAnchor - viewY0)))
    const visDayBot = Math.max(0, leftYToDay(camLeftY + (viewY1 - leftAnchor)))
    const brY0 = dayToMapY(visDayTop)
    const brY1 = Math.max(brY0 + 8, dayToMapY(visDayBot))
    s.strokeRect(mapX - 2, brY0, mapW + 4, Math.min(mapY0 + mapH - brY0, brY1 - brY0), 235)
    const rMapY = dayToMapY(smoothDay)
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
    s.text(6, isWide ? 15 : 19, `CH ${activeChannels}/${TRACKS.length}`, 145)
    if (!isWide) s.hline(0, w - 1, 33, 36)

    const chipY = isWide ? 4 : 36
    const meterY = chipY + 14
    const splitSlotW = (w - 16) / TRACKS.length
    for (let ti = 0; ti < TRACKS.length; ti++) {
      const tr = TRACKS[ti]
      const cx = isSplitMob ? Math.round(8 + (ti + 0.5) * splitSlotW) : laneCenter(ti)
      const born = trackReveal[ti] > 0.35
      const isOwner =
        (bestSt.event !== null && bestSt.event.track === tr.id) ||
        (bestSt.key === 'finale' && ti === 0)
      const isFocused = state.focusTrack === tr.id
      const flashAge =
        born && state.spawnFlash[ti] > 0 ? Math.min(1, (nowMs - state.spawnFlash[ti]) / 680) : 1

      const fw = isSplitMob
        ? Math.min(62, Math.max(36, Math.floor(splitSlotW - 4)))
        : Math.min(isWide ? 39 : 46, Math.max(24, (laneW - 2) | 0))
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
        const barW = Math.max(
          2,
          Math.min(fw - 2, Math.round(TRACK_WIN_BAR[ti][curDayInt] * (fw - 2))),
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
            const birthStation = STATIONS.filter(st => st.event?.track === tr.id).pop()
            if (birthStation) scrollToStation(birthStation.idx)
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
      const tokStr = `TOK ${formatTokensB(liveTokM)}/${totalB.toFixed(2)}B`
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
      const totalB = (timelineData.totals.tokensTotal / 1e9).toFixed(2)
      const tokStr = `${formatTokensB(liveTokM)}/${totalB}B`
      const rx = w - s.textWidth(tokStr) - 6
      s.text(rx, viewY1 + 6, tokStr, 245)
      const maxModelChars = Math.max(6, Math.floor((rx - 78) / 6))
      s.text(74, viewY1 + 6, liveModel.slice(0, maxModelChars), 195)
    }

    presenter?.present(s, state.disp, presenter.drawsFx, activeH)

    const needsMotion = state.playing || Math.abs(state.targetRightY - state.camRightY) >= 0.05
    if (presenter && (!reducedMotion || needsMotion)) {
      scheduleTick()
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
      ? new ResizeObserver(entries => {
          if (destroyed) return
          const entry = entries[entries.length - 1]
          const r = entry?.contentRect
          resizeSurface(true, r?.width, r?.height)
        })
      : null
  resizeObserver?.observe(opts.viewportEl)

  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('wheel', onWheel, { passive: true })
  window.addEventListener('touchstart', onPassiveTouchStart, { passive: true })
  window.addEventListener('touchmove', onPassiveTouchMove, { passive: true })
  window.addEventListener('touchend', onPassiveTouchEnd, { passive: true })
  window.addEventListener('touchcancel', onPassiveTouchEnd, { passive: true })
  window.addEventListener('resize', onResize)
  window.visualViewport?.addEventListener('resize', onVisualViewportResize)
  window.addEventListener('keydown', onKeyDown)
  document.addEventListener('visibilitychange', onVisibilityChange)
  desktopQuery?.addEventListener('change', onResize)
  coarseQuery?.addEventListener('change', onResize)
  motionQuery?.addEventListener('change', onMotionChange)
  opts.railScrubEl.addEventListener('touchstart', onRailTouchStart, { passive: false })
  opts.railScrubEl.addEventListener('touchmove', onRailTouchMove, { passive: false })
  opts.railScrubEl.addEventListener('touchend', onRailTouchEnd, { passive: false })
  opts.railScrubEl.addEventListener('touchcancel', onRailTouchCancel)
  function bindCanvasListeners(c: HTMLCanvasElement) {
    c.addEventListener('pointerdown', onPointerDown)
    c.addEventListener('pointermove', onPointerMove)
    c.addEventListener('pointerup', onPointerUp)
    c.addEventListener('pointercancel', cancelPointer)
    c.addEventListener('lostpointercapture', cancelPointer)
  }

  function unbindCanvasListeners(c: HTMLCanvasElement) {
    c.removeEventListener('pointerdown', onPointerDown)
    c.removeEventListener('pointermove', onPointerMove)
    c.removeEventListener('pointerup', onPointerUp)
    c.removeEventListener('pointercancel', cancelPointer)
    c.removeEventListener('lostpointercapture', cancelPointer)
  }

  function teardown() {
    if (destroyed) return
    destroyed = true
    cancelTick()
    resizeObserver?.disconnect()
    unbindCanvasListeners(activeCanvas)
    presenter?.destroy()
    presenter = null
    activeCanvas.remove()
    opts.viewportEl.style.height = ''
    opts.sceneDom.style.top = ''
    opts.sceneDom.style.bottom = ''
    opts.sceneDom.style.height = ''
    opts.sceneDom.style.clipPath = ''
    opts.railScrubEl.style.top = ''
    opts.railScrubEl.style.bottom = ''
    opts.railScrubEl.style.height = ''
    opts.railScrubEl.style.width = ''
    for (const el of opts.stationEls) {
      el.style.visibility = ''
      el.style.pointerEvents = ''
      el.style.left = ''
      el.style.width = ''
      el.style.maxHeight = ''
      el.style.transform = ''
      el.style.opacity = ''
    }
    delete opts.rootEl.dataset.engine
    delete opts.rootEl.dataset.touch
    delete opts.rootEl.dataset.gl
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('wheel', onWheel)
    window.removeEventListener('touchstart', onPassiveTouchStart)
    window.removeEventListener('touchmove', onPassiveTouchMove)
    window.removeEventListener('touchend', onPassiveTouchEnd)
    window.removeEventListener('touchcancel', onPassiveTouchEnd)
    window.removeEventListener('resize', onResize)
    window.visualViewport?.removeEventListener('resize', onVisualViewportResize)
    window.removeEventListener('keydown', onKeyDown)
    document.removeEventListener('visibilitychange', onVisibilityChange)
    desktopQuery?.removeEventListener('change', onResize)
    coarseQuery?.removeEventListener('change', onResize)
    motionQuery?.removeEventListener('change', onMotionChange)
    opts.railScrubEl.removeEventListener('touchstart', onRailTouchStart)
    opts.railScrubEl.removeEventListener('touchmove', onRailTouchMove)
    opts.railScrubEl.removeEventListener('touchend', onRailTouchEnd)
    opts.railScrubEl.removeEventListener('touchcancel', onRailTouchCancel)
    opts.railScrubEl.removeEventListener('pointerdown', onRailPointerDown)
    opts.railScrubEl.removeEventListener('pointermove', onRailPointerMove)
    opts.railScrubEl.removeEventListener('pointerup', onRailPointerUp)
    opts.railScrubEl.removeEventListener('pointercancel', cancelPointer)
    opts.railScrubEl.removeEventListener('lostpointercapture', cancelPointer)
  }

  onFatalPresenterRef = () => {
    if (destroyed || !presenter || presenter.backend === '2d') return
    const fallback = createSurfacePresenter(
      makeCanvas,
      () => {},
      () => {},
      true,
    )
    if (!fallback) {
      teardown()
      delete document.documentElement.dataset.js
      return
    }
    unbindCanvasListeners(activeCanvas)
    presenter.destroy()
    presenter = fallback
    activeCanvas = fallback.canvas
    opts.stageHostEl.replaceChildren(activeCanvas)
    bindCanvasListeners(activeCanvas)
    delete opts.rootEl.dataset.gl
    if (surf) presenter.resize(surf.w, surf.h)
    markActive()
    scheduleTick()
  }

  opts.railScrubEl.addEventListener('pointerdown', onRailPointerDown)
  opts.railScrubEl.addEventListener('pointermove', onRailPointerMove)
  opts.railScrubEl.addEventListener('pointerup', onRailPointerUp)
  opts.railScrubEl.addEventListener('pointercancel', cancelPointer)
  opts.railScrubEl.addEventListener('lostpointercapture', cancelPointer)
  bindCanvasListeners(activeCanvas)

  cancelTick()
  if (!document.hidden) {
    renderFrame(performance.now())
  }
  if (presenter) {
    opts.rootEl.dataset.engine = 'ready'
  }

  return {
    setDisp: d => {
      state.disp = d
      markActive()
      scheduleTick()
    },
    setPlaying: on => {
      markActive()
      setPlaying(on)
    },
    togglePlaying: () => {
      markActive()
      setPlaying(!state.playing)
    },
    scrollToStation,
    focusTrack: trackId => {
      state.focusTrack = trackId
      markActive()
      scheduleTick()
    },
    setHoverIdx: idx => {
      if (isTouchMode) return
      state.hoverIdx = idx
      markActive()
      scheduleTick()
    },
    destroy: teardown,
  }
}
