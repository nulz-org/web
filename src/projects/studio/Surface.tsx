import { memo, useEffect, useRef, useState } from 'react'
import { heatmapColor } from './heatmap'
import { cols, interpolate, loads, log, rows, speeds } from './replay'
import { useSession } from './sessionContext'
import styles from './Showcase.module.css'

const width = 860
const height = 620
const X = cols - 1
const Y = rows - 1
const defaultAngle = 36

interface SurfaceCache {
  vmin: number
  vmax: number
  vspan: number
  quadColors: string[]
}

const surfaceCache = new WeakMap<number[], SurfaceCache>()

function getSurfaceCache(map: number[]): SurfaceCache {
  let cached = surfaceCache.get(map)
  if (cached) return cached
  let vmin = Infinity
  let vmax = -Infinity
  for (const v of map) {
    if (v < vmin) vmin = v
    if (v > vmax) vmax = v
  }
  const vspan = vmax - vmin || 1
  const quadColors: string[] = []
  for (let r = 0; r < Y; r++) {
    for (let c = 0; c < X; c++) {
      const avg =
        0.25 *
        (map[r * cols + c] +
          map[r * cols + c + 1] +
          map[(r + 1) * cols + c] +
          map[(r + 1) * cols + c + 1])
      quadColors.push(heatmapColor((avg - vmin) / vspan, true))
    }
  }
  cached = { vmin, vmax, vspan, quadColors }
  surfaceCache.set(map, cached)
  return cached
}

function project(nx: number, ny: number, nz: number, yawRad: number) {
  const pitchRad = (33 * Math.PI) / 180
  const ux = nx - 0.5
  const uy = ny - 0.5
  const uz = (nz - 0.32) * 0.62
  const rx = ux * Math.cos(yawRad) - uy * Math.sin(yawRad)
  const ry = ux * Math.sin(yawRad) + uy * Math.cos(yawRad)
  const sy = ry * Math.sin(pitchRad) - uz * Math.cos(pitchRad)
  const scale = 350
  return {
    x: width * 0.52 + rx * scale,
    y: height * 0.61 + sy * scale * 0.9,
    depth: ry * Math.cos(pitchRad) + uz * Math.sin(pitchRad),
  }
}

function render(
  canvas: HTMLCanvasElement,
  c: CanvasRenderingContext2D,
  clientWidth: number,
  frame: number,
  map: number[],
  angle: number,
) {
  const scale = (Math.min(2, devicePixelRatio) * clientWidth) / width
  const pixels = Math.round(width * scale)
  if (!pixels) return
  if (canvas.width !== pixels) {
    canvas.width = pixels
    canvas.height = Math.round(height * scale)
  }
  c.setTransform(scale, 0, 0, scale, 0, 0)
  c.fillStyle = '#000000'
  c.fillRect(0, 0, width, height)

  const yawRad = ((angle - 68) * Math.PI) / 180
  const { vmin, vmax, vspan, quadColors } = getSurfaceCache(map)
  const point = log[frame]
  const hitZ = interpolate(map, point.x, point.y)

  // Subtle 4x4 stage floor grid (#252525, matching card_3d_surface_paint.py).
  c.beginPath()
  for (let i = 0; i <= 4; i++) {
    const f = i / 4
    const a = project(f, 0, 0, yawRad)
    const b = project(f, 1, 0, yawRad)
    c.moveTo(a.x, a.y)
    c.lineTo(b.x, b.y)
    const d = project(0, f, 0, yawRad)
    const e = project(1, f, 0, yawRad)
    c.moveTo(d.x, d.y)
    c.lineTo(e.x, e.y)
  }
  c.lineWidth = 1.1
  c.strokeStyle = '#252525'
  c.stroke()

  const z0 = project(0, 0, 0, yawRad)
  const zMid = project(0, 0, 0.5, yawRad)
  const z1 = project(0, 0, 1, yawRad)
  const y1 = project(0, 1, 0, yawRad)
  const x1 = project(1, 1, 0, yawRad)

  // Z-axis vertical rule + 3 ticks.
  c.beginPath()
  c.moveTo(z0.x, z0.y)
  c.lineTo(z1.x, z1.y)
  c.lineWidth = 1.4
  c.strokeStyle = '#969696'
  c.stroke()

  c.font = '14px "Geist Mono Variable", monospace'
  c.textAlign = 'right'
  c.textBaseline = 'middle'
  for (const [pt, label, dy] of [
    [z1, `${Math.round(vmax)} %`, 0],
    [zMid, String(Math.round((vmin + vmax) / 2)), 0],
    [z0, String(Math.round(vmin)), -5],
  ] as const) {
    c.beginPath()
    c.moveTo(pt.x - 6, pt.y)
    c.lineTo(pt.x, pt.y)
    c.strokeStyle = '#969696'
    c.stroke()
    c.fillStyle = '#bdbdbd'
    c.fillText(label, pt.x - 10, pt.y + dy)
  }

  // Orange Y axis (Engine Load %).
  c.beginPath()
  c.moveTo(z0.x, z0.y)
  c.lineTo(y1.x, y1.y)
  c.lineWidth = 2.1
  c.strokeStyle = '#f39c29'
  c.stroke()

  const yMid = project(0, 0.5, 0, yawRad)
  c.fillStyle = '#bdbdbd'
  c.textAlign = 'right'
  for (const [idx, pt, dx, dy] of [
    [0, z0, -10, 14],
    [4, yMid, -10, 9],
    [Y, y1, -12, 6],
  ] as const) {
    c.fillText(String(loads[idx]), pt.x + dx, pt.y + dy)
  }
  c.font = '600 15px "Geist Mono Variable", monospace'
  c.fillStyle = '#f39c29'
  c.fillText('Engine Load (%)', yMid.x - 18, yMid.y + 32)

  // Cyan X axis (Engine Speed RPM).
  c.beginPath()
  c.moveTo(y1.x, y1.y)
  c.lineTo(x1.x, x1.y)
  c.lineWidth = 2.1
  c.strokeStyle = '#69a9ed'
  c.stroke()

  const xMid = project(0.5, 1, 0, yawRad)
  c.font = '14px "Geist Mono Variable", monospace'
  c.fillStyle = '#bdbdbd'
  c.textAlign = 'left'
  for (const [idx, pt, dx, dy] of [
    [0, y1, 10, 12],
    [5, xMid, 8, 10],
    [X, x1, 8, 8],
  ] as const) {
    c.fillText(String(speeds[idx]), pt.x + dx, pt.y + dy)
  }
  c.font = '600 15px "Geist Mono Variable", monospace'
  c.fillStyle = '#69a9ed'
  c.fillText('Engine Speed (RPM)', xMid.x + 14, xMid.y + 30)

  // Project mesh vertices and painter-sort quads back-to-front by camera depth.
  const pts: { x: number; y: number; depth: number }[][] = []
  for (let r = 0; r < rows; r++) {
    const ny = r / Y
    const rowPts: { x: number; y: number; depth: number }[] = []
    for (let col = 0; col < cols; col++) {
      const nx = col / X
      const nz = (map[r * cols + col] - vmin) / vspan
      rowPts.push(project(nx, ny, nz, yawRad))
    }
    pts.push(rowPts)
  }

  const quads: {
    depth: number
    color: string
    p0: { x: number; y: number }
    p1: { x: number; y: number }
    p2: { x: number; y: number }
    p3: { x: number; y: number }
  }[] = []
  let qi = 0
  for (let r = 0; r < Y; r++) {
    for (let col = 0; col < X; col++) {
      const p0 = pts[r][col]
      const p1 = pts[r][col + 1]
      const p2 = pts[r + 1][col + 1]
      const p3 = pts[r + 1][col]
      quads.push({
        depth: 0.25 * (p0.depth + p1.depth + p2.depth + p3.depth),
        color: quadColors[qi++],
        p0,
        p1,
        p2,
        p3,
      })
    }
  }
  quads.sort((a, b) => a.depth - b.depth)

  c.lineWidth = 1.05
  c.strokeStyle = '#181b20'
  for (const q of quads) {
    c.beginPath()
    c.moveTo(q.p0.x, q.p0.y)
    c.lineTo(q.p1.x, q.p1.y)
    c.lineTo(q.p2.x, q.p2.y)
    c.lineTo(q.p3.x, q.p3.y)
    c.closePath()
    c.globalAlpha = 0.89
    c.fillStyle = q.color
    c.fill()
    c.globalAlpha = 1
    c.stroke()
  }

  // Pink surface trail (#f46b92) + cyan live operating point (#38cccc).
  c.beginPath()
  for (let i = 34; i >= 0; i--) {
    const s = log[(frame - i + log.length) % log.length]
    const z = interpolate(map, s.x, s.y)
    const p = project(s.x / X, s.y / Y, (z - vmin) / vspan, yawRad)
    if (i === 34) c.moveTo(p.x, p.y)
    else c.lineTo(p.x, p.y)
  }
  c.lineWidth = 2.6
  c.strokeStyle = '#f46b92'
  c.stroke()

  const livePt = project(point.x / X, point.y / Y, (hitZ - vmin) / vspan, yawRad)
  c.beginPath()
  c.arc(livePt.x, livePt.y, 6.2, 0, Math.PI * 2)
  c.fillStyle = '#38cccc'
  c.fill()
  c.lineWidth = 2.2
  c.strokeStyle = '#101216'
  c.stroke()

  // Top-left mono HUD info box (matching card_3d_surface_paint.py).
  const nearestRow = Math.max(0, Math.min(Y, Math.round(point.y)))
  const nearestCol = Math.max(0, Math.min(X, Math.round(point.x)))
  const hudRows = [
    ['#f39c29', `Engine Load (%): ${loads[nearestRow]}`],
    ['#69a9ed', `Engine Speed (RPM): ${speeds[nearestCol]}`],
    ['#e4e4e4', `Value (VE %): ${map[nearestRow * cols + nearestCol]}`],
    ['#38cccc', `Live: ${point.rpm} rpm · ${point.load}% -> ${Math.round(hitZ)}`],
  ] as const

  c.font = '600 15px "Geist Mono Variable", monospace'
  c.textAlign = 'left'
  c.textBaseline = 'middle'
  const hudW = 340
  const hudH = hudRows.length * 24 + 14
  c.fillStyle = 'rgba(0, 0, 0, 0.86)'
  c.strokeStyle = '#383838'
  c.lineWidth = 1.2
  c.beginPath()
  c.roundRect(14, 14, hudW, hudH, 3)
  c.fill()
  c.stroke()
  hudRows.forEach(([col, text], idx) => {
    c.fillStyle = col
    c.fillText(text, 25, 29 + idx * 24)
  })

  // Bottom-left subtle shortcut hint strip.
  const hint = 'Drag: orbit · Arrow keys: rotate'
  c.font = '13px "Geist Mono Variable", monospace'
  const hintW = Math.min(width - 28, c.measureText(hint).width + 22)
  c.fillStyle = 'rgba(0, 0, 0, 0.86)'
  c.strokeStyle = '#383838'
  c.beginPath()
  c.roundRect(14, height - 38, hintW, 25, 3)
  c.fill()
  c.stroke()
  c.fillStyle = '#969696'
  c.fillText(hint, 25, height - 25.5)
}

export const Surface = memo(function Surface() {
  const { map, getFrame, subscribe } = useSession()
  const ref = useRef<HTMLCanvasElement>(null)
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null)
  const drag = useRef<number | null>(null)
  const [angle, setAngle] = useState(defaultAngle)
  const state = useRef({ visible: false, size: 0, angle: defaultAngle, map })

  useEffect(() => {
    const node = ref.current!
    const ctx = node.getContext('2d')!
    ctxRef.current = ctx
    const draw = (frame: number) => {
      const { visible, size, angle: currentAngle, map: currentMap } = state.current
      if (visible && size) render(node, ctx, size, frame, currentMap, currentAngle)
    }
    const resize = new ResizeObserver(() => {
      state.current.size = node.clientWidth
      draw(getFrame())
    })
    const view = new IntersectionObserver(([e]) => {
      state.current.visible = e.isIntersecting
      if (e.isIntersecting) draw(getFrame())
    })
    view.observe(node)
    resize.observe(node)
    const unsubscribe = subscribe(draw)
    return () => {
      unsubscribe()
      view.disconnect()
      resize.disconnect()
    }
  }, [getFrame, subscribe])

  useEffect(() => {
    state.current.angle = angle
    state.current.map = map
    const node = ref.current
    const ctx = ctxRef.current
    if (node && ctx && state.current.visible && state.current.size) {
      render(node, ctx, state.current.size, getFrame(), map, angle)
    }
  }, [angle, map, getFrame])

  const rotate = (value: number) => setAngle(Math.max(10, Math.min(72, value)))
  return (
    <div className={styles.surfaceWrap}>
      <div className={styles.camOverlay} aria-hidden="true">
        <div className={styles.camSeg}>
          <b data-active="true">Orbit</b>
          <span>Edit</span>
        </div>
        <div className={styles.camSeg}>
          <span>Persp</span>
          <b data-active="true">Iso</b>
        </div>
        <button
          type="button"
          className={styles.camReset}
          tabIndex={-1}
          onClick={() => setAngle(defaultAngle)}
        >
          Reset
        </button>
      </div>
      <canvas
        ref={ref}
        width={width}
        height={height}
        role="slider"
        tabIndex={0}
        aria-label="Rotate the VE map"
        aria-valuemin={10}
        aria-valuemax={72}
        aria-valuenow={angle}
        aria-valuetext={`${Math.round(angle)} degrees`}
        onKeyDown={e => {
          if (e.key === 'ArrowLeft') rotate(angle - 3)
          if (e.key === 'ArrowRight') rotate(angle + 3)
        }}
        onPointerDown={e => {
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = e.clientX - angle * 5
        }}
        onPointerMove={e => {
          if (drag.current !== null) rotate((e.clientX - drag.current) / 5)
        }}
        onLostPointerCapture={() => {
          drag.current = null
        }}
      />
    </div>
  )
})
