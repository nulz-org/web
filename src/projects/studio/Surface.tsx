import { useEffect, useRef, useState } from 'react'
import { cols, interpolate, log, rows, speeds } from './replay'
import { useSession } from './sessionContext'

const width = 860,
  height = 630
const tau = Math.PI * 2
const X = cols - 1,
  Y = rows - 1
const n = 6
const nx = X * n + 1,
  ny = Y * n + 1
const pillars = X * 5 + 1
const uGrid = Float32Array.from({ length: nx }, (_, i) => (i / (X * n) - 0.5) * 590)
const vGrid = Float32Array.from({ length: ny }, (_, j) => (j / (Y * n) - 0.5) * 484)
const uFloor = Float32Array.from({ length: cols }, (_, x) => (x / X - 0.5) * 590)
const vFloor = Float32Array.from({ length: rows }, (_, y) => (y / Y - 0.5) * 484)
const uPillar = Float32Array.from({ length: pillars }, (_, i) => (i / (X * 5) - 0.5) * 590)
const vPillar = Float32Array.from({ length: pillars }, (_, i) => (i / (X * 5) - 0.5) * 484)
let prevX = new Float32Array(nx),
  prevY = new Float32Array(nx)
let currX = new Float32Array(nx),
  currY = new Float32Array(nx)
const pBaseX1 = new Float32Array(pillars),
  pBaseY1 = new Float32Array(pillars)
const pTopX1 = new Float32Array(pillars),
  pTopY1 = new Float32Array(pillars)
const pBaseX2 = new Float32Array(pillars),
  pBaseY2 = new Float32Array(pillars)
const pTopX2 = new Float32Array(pillars),
  pTopY2 = new Float32Array(pillars)

interface MapCache {
  surfaceZ: Float32Array
  pillarZ1: Float32Array
  pillarZ2: Float32Array
  rowColors: string[][]
}

const mapCache = new WeakMap<number[], MapCache>()

function getMapCache(map: number[]): MapCache {
  let cached = mapCache.get(map)
  if (cached) return cached
  const surfaceZ = new Float32Array(ny * nx)
  const rowColors: string[][] = new Array(ny)
  for (let j = 0; j < ny; j++) {
    const y = j / n
    const rowOffset = j * nx
    for (let i = 0; i < nx; i++) {
      surfaceZ[rowOffset + i] = interpolate(map, i / n, y)
    }
    const colors = new Array<string>(cols)
    for (let x = 0; x <= X; x++) {
      const value = surfaceZ[rowOffset + x * n]
      colors[x] = 'hsl(' + Math.round(126 - (value - 36) * 2.18) + ' 80% 77%)'
    }
    rowColors[j] = colors
  }
  const pillarZ1 = new Float32Array(pillars)
  const pillarZ2 = new Float32Array(pillars)
  for (let i = 0; i < pillars; i++) {
    pillarZ1[i] = interpolate(map, i / 5, Y)
    pillarZ2[i] = interpolate(map, X, ((i / 5) * Y) / X)
  }
  cached = { surfaceZ, pillarZ1, pillarZ2, rowColors }
  mapCache.set(map, cached)
  return cached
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
  c.clearRect(0, 0, width, height)

  const point = log[frame]
  const phase = (tau * frame) / (log.length - 1)
  const tilt = ((angle + 5 * Math.sin(phase)) * Math.PI) / 180
  const dx = Math.cos(tilt),
    dy = Math.sin(tilt)
  const dx41 = dx * 0.41,
    dy41 = dy * 0.41
  const { surfaceZ, pillarZ1, pillarZ2, rowColors } = getMapCache(map)

  const projX = (x: number, y: number) => 430 + (x / X - 0.5) * 590 * dx - (y / Y - 0.5) * 484 * dy
  const projY = (x: number, y: number, z = 30) =>
    431 + (x / X - 0.5) * 590 * dy41 + (y / Y - 0.5) * 484 * dx41 - (z - 30) * 4.3

  const hitZ = interpolate(map, point.x, point.y)
  const hitX = projX(point.x, point.y)
  const hitY = projY(point.x, point.y, hitZ)
  const baseX = hitX
  const baseY = projY(point.x, point.y)

  c.font = '13px "Geist Mono Variable", monospace'
  c.textAlign = 'center'
  c.fillStyle = '#90a3d0'

  // Floor grid in a single batched path.
  const v0 = vFloor[0],
    vMax = vFloor[Y]
  const u0 = uFloor[0],
    uMax = uFloor[X]
  c.beginPath()
  for (let x = 0; x <= X; x++) {
    const u = uFloor[x]
    c.moveTo(430 + u * dx - v0 * dy, 431 + u * dy41 + v0 * dx41)
    c.lineTo(430 + u * dx - vMax * dy, 431 + u * dy41 + vMax * dx41)
  }
  for (let y = 0; y <= Y; y++) {
    const v = vFloor[y]
    c.moveTo(430 + u0 * dx - v * dy, 431 + u0 * dy41 + v * dx41)
    c.lineTo(430 + uMax * dx - v * dy, 431 + uMax * dy41 + v * dx41)
  }
  c.lineWidth = 1
  c.strokeStyle = '#5880ff42'
  c.stroke()

  for (let x = 0; x <= X; x += 2) {
    const u = uFloor[x]
    c.fillText(String(speeds[x]), 430 + u * dx - vMax * dy - 9, 431 + u * dy41 + vMax * dx41 + 24)
  }
  for (let y = 0; y <= Y; y += 2) {
    const v = vFloor[y]
    c.fillText(100 - y * 10 + '%', 430 + uMax * dx - v * dy + 27, 431 + uMax * dy41 + v * dx41 + 7)
  }
  c.fillText('RPM', 12 + 430 + u0 * dx - vMax * dy, 431 + u0 * dy41 + vMax * dx41 + 52)
  c.fillText('LOAD', 430 + uMax * dx - v0 * dy + 23, 431 + uMax * dy41 + v0 * dx41 - 18)

  // Projected operating point lines.
  c.setLineDash([4, 5])
  c.beginPath()
  c.moveTo(projX(point.x, Y), projY(point.x, Y))
  c.lineTo(baseX, baseY)
  c.lineTo(projX(X, point.y), projY(X, point.y))
  c.strokeStyle = '#aacaffaa'
  c.stroke()
  c.beginPath()
  c.moveTo(baseX, baseY)
  c.lineTo(hitX, hitY)
  c.strokeStyle = '#f5faffaa'
  c.stroke()
  c.setLineDash([])

  // Light columns rise from the sample grid to the interpolated surface.
  for (let i = 0; i < pillars; i++) {
    const u = uPillar[i]
    const bx1 = 430 + u * dx - vMax * dy
    const by1 = 431 + u * dy41 + vMax * dx41
    pBaseX1[i] = bx1
    pBaseY1[i] = by1
    pTopX1[i] = bx1
    pTopY1[i] = by1 - (pillarZ1[i] - 30) * 4.3

    const v = vPillar[i]
    const bx2 = 430 + uMax * dx - v * dy
    const by2 = 431 + uMax * dy41 + v * dx41
    pBaseX2[i] = bx2
    pBaseY2[i] = by2
    pTopX2[i] = bx2
    pTopY2[i] = by2 - (pillarZ2[i] - 30) * 4.3
  }
  c.beginPath()
  for (let i = 0; i < pillars; i++) {
    if (i % 5 === 0) continue
    c.moveTo(pBaseX1[i], pBaseY1[i])
    c.lineTo(pTopX1[i], pTopY1[i])
    c.moveTo(pBaseX2[i], pBaseY2[i])
    c.lineTo(pTopX2[i], pTopY2[i])
  }
  c.strokeStyle = '#3660ff15'
  c.stroke()

  c.beginPath()
  for (let i = 0; i < pillars; i += 5) {
    c.moveTo(pBaseX1[i], pBaseY1[i])
    c.lineTo(pTopX1[i], pTopY1[i])
    c.moveTo(pBaseX2[i], pBaseY2[i])
    c.lineTo(pTopX2[i], pTopY2[i])
  }
  c.strokeStyle = '#537aff60'
  c.stroke()

  c.fillStyle = '#95b5ff99'
  const frameStep = frame / 90
  for (let i = 0; i < pillars; i++) {
    const t = (i * 0.678 + frameStep) % 1
    c.fillRect(pBaseX1[i], pBaseY1[i] - (pBaseY1[i] - pTopY1[i]) * t, 1.4, 1.4)
    c.fillRect(pBaseX2[i], pBaseY2[i] - (pBaseY2[i] - pTopY2[i]) * t, 1.4, 1.4)
  }

  // Subdivide each calibration cell to draw the same bilinear surface as the tracer.
  for (let j = 0; j < ny; j++) {
    const v = vGrid[j]
    const rowBaseX = 430 - v * dy
    const rowBaseY = 431 + v * dx41
    const rowOffset = j * nx
    for (let i = 0; i < nx; i++) {
      const u = uGrid[i]
      currX[i] = rowBaseX + u * dx
      currY[i] = rowBaseY + u * dy41 - (surfaceZ[rowOffset + i] - 30) * 4.3
    }
    if (j) {
      c.beginPath()
      c.moveTo(currX[0], currY[0])
      for (let i = 1; i < nx; i++) c.lineTo(currX[i], currY[i])
      for (let i = nx - 1; i >= 0; i--) c.lineTo(prevX[i], prevY[i])
      const colors = c.createLinearGradient(currX[0], 0, currX[nx - 1], 0)
      const stops = rowColors[j]
      for (let x = 0; x <= X; x++) colors.addColorStop(x / X, stops[x])
      c.fillStyle = colors
      c.fill()

      // Batch thin and major cross-edges separately while preserving per-strip z-order.
      c.beginPath()
      for (let i = 0; i < nx; i++) {
        if (i % n === 0) continue
        c.moveTo(prevX[i], prevY[i])
        c.lineTo(currX[i], currY[i])
      }
      c.lineWidth = 0.7
      c.strokeStyle = '#11152623'
      c.stroke()

      c.beginPath()
      for (let i = 0; i < nx; i += n) {
        c.moveTo(prevX[i], prevY[i])
        c.lineTo(currX[i], currY[i])
      }
      c.lineWidth = 1.25
      c.strokeStyle = '#192424ad'
      c.stroke()
    }
    c.beginPath()
    c.moveTo(currX[0], currY[0])
    for (let i = 1; i < nx; i++) c.lineTo(currX[i], currY[i])
    c.lineWidth = j % n ? 0.8 : 1.3
    c.strokeStyle = j % n ? '#14191920' : '#101526b3'
    c.stroke()

    c.fillStyle = '#c7e2ff'
    for (let i = 0; i < nx; i += n) {
      c.fillRect(currX[i] - 1.3, currY[i] - 1.3, 2.6, 2.6)
    }
    const tx = prevX
    prevX = currX
    currX = tx
    const ty = prevY
    prevY = currY
    currY = ty
  }

  // Illuminate the active slice and leave a fading trail of measured positions.
  const glow = c.createRadialGradient(hitX, hitY, 0, hitX, hitY, 130)
  glow.addColorStop(0, '#1647db55')
  glow.addColorStop(1, '#1647db00')
  c.fillStyle = glow
  c.fillRect(hitX - 130, hitY - 130, 260, 260)

  c.beginPath()
  for (let x = 0; x < cols; x++) {
    const sx = projX(x, point.y),
      sy = projY(x, point.y, interpolate(map, x, point.y))
    if (x === 0) c.moveTo(sx, sy)
    else c.lineTo(sx, sy)
  }
  for (let y = 0; y < rows; y++) {
    const sx = projX(point.x, y),
      sy = projY(point.x, y, interpolate(map, point.x, y))
    if (y === 0) c.moveTo(sx, sy)
    else c.lineTo(sx, sy)
  }
  c.lineWidth = 2
  c.strokeStyle = '#1647db'
  c.stroke()

  c.lineWidth = 5
  c.strokeStyle = '#1d54e8'
  let nextX = hitX,
    nextY = hitY
  for (let i = 1; i <= 65; i++) {
    const s = log[(frame - i + log.length) % log.length]
    const px = projX(s.x, s.y)
    const py = projY(s.x, s.y, interpolate(map, s.x, s.y))
    c.globalAlpha = 1 - i / 66
    c.beginPath()
    c.moveTo(px, py)
    c.lineTo(nextX, nextY)
    c.stroke()
    nextX = px
    nextY = py
  }
  c.globalAlpha = 1

  c.beginPath()
  c.arc(hitX, hitY, 10, 0, tau)
  c.fillStyle = '#1647db'
  c.fill()
  c.beginPath()
  c.arc(hitX, hitY, 14 + 3 * Math.sin(phase * 14), 0, tau)
  c.strokeStyle = '#ffffffc9'
  c.lineWidth = 3
  c.stroke()

  const left = Math.min(width - 182, Math.max(12, hitX - 82))
  const top = Math.max(8, hitY - 110)
  c.beginPath()
  c.moveTo(hitX, hitY)
  c.lineTo(hitX, top + 39)
  c.lineWidth = 1
  c.strokeStyle = '#fff'
  c.stroke()
  c.fillStyle = '#f3f7ff'
  c.beginPath()
  c.roundRect(left, top, 164, 38, 5)
  c.fill()
  c.fillStyle = '#091437'
  c.font = '600 17px "Geist Mono Variable", monospace'
  c.fillText(`${point.rpm} rpm  ${point.load}%`, left + 82, top + 25)
}

export function Surface() {
  const { map, getFrame, subscribe } = useSession()
  const ref = useRef<HTMLCanvasElement>(null)
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null)
  const drag = useRef<number | null>(null)
  const [angle, setAngle] = useState(32)
  const state = useRef({ visible: false, size: 0, angle: 32, map })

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

  const rotate = (value: number) => setAngle(Math.max(12, Math.min(65, value)))
  return (
    <canvas
      ref={ref}
      width={width}
      height={height}
      role="slider"
      tabIndex={0}
      aria-label="Rotate the VE map"
      aria-valuemin={12}
      aria-valuemax={65}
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
  )
}
