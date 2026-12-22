import { useEffect, useRef, useState } from 'react'
import { cols, interpolate, log, rows, speeds } from './replay'
import { useSession } from './Session'

type Point = [number, number]
const width = 860, height = 630
const tau = Math.PI * 2

function render(canvas: HTMLCanvasElement, frame: number, map: number[], angle: number) {
  const c = canvas.getContext('2d')!
  const scale = Math.min(2, devicePixelRatio) * canvas.clientWidth / width
  const pixels = Math.round(width * scale)
  if (!pixels) return
  if (canvas.width !== pixels) {
    canvas.width = pixels
    canvas.height = Math.round(height * scale)
  }
  c.setTransform(scale, 0, 0, scale, 0, 0)
  c.clearRect(0, 0, width, height)

  const point = log[frame]
  const phase = tau * frame / (log.length - 1)
  const tilt = (angle + 5 * Math.sin(phase)) * Math.PI / 180
  const dx = Math.cos(tilt), dy = Math.sin(tilt)
  const X = cols - 1, Y = rows - 1

  function project(x: number, y: number, z = 30): Point {
    const u = (x / X - .5) * 590, v = (y / Y - .5) * 484
    return [430 + u * dx - v * dy, 431 + (u * dy + v * dx) * .41 - (z - 30) * 4.3]
  }
  function surface(x: number, y: number) {
    return project(x, y, interpolate(map, x, y))
  }
  function path(points: Point[], color: string, thickness = 1) {
    c.beginPath()
    points.forEach(([x, y]) => c.lineTo(x, y))
    c.lineWidth = thickness
    c.strokeStyle = color
    c.stroke()
  }

  const hit = surface(point.x, point.y)
  const base = project(point.x, point.y)
  c.font = '13px "Geist Mono Variable", monospace'
  c.textAlign = 'center'
  c.fillStyle = '#90a3d0'
  // Floor and projected operating point.
  for (let x = 0; x <= X; x++) {
    path([project(x, 0), project(x, Y)], '#5880ff42')
    if (x % 2 === 0) {
      const [a, b] = project(x, Y)
      c.fillText(String(speeds[x]), a - 9, b + 24)
    }
  }
  for (let y = 0; y <= Y; y++) {
    path([project(0, y), project(X, y)], '#5880ff42')
    if (y % 2 === 0) {
      const [a, b] = project(X, y)
      c.fillText((100 - y * 10) + '%', a + 27, b + 7)
    }
  }
  c.fillText('RPM', 12 + project(0, Y)[0], project(0, Y)[1] + 52)
  c.fillText('LOAD', project(X, 0)[0] + 23, project(X, 0)[1] - 18)
  c.setLineDash([4, 5])
  path([project(point.x, Y), base, project(X, point.y)], '#aacaffaa')
  path([base, hit], '#f5faffaa')
  c.setLineDash([])

  // Light columns rise from the sample grid to the interpolated surface.
  for (let i = 0; i <= X * 5; i++) {
    for (const [x, y] of [[i / 5, Y], [X, i / 5 * Y / X]]) {
      const a = project(x, y), b = surface(x, y)
      path([a, b], i % 5 ? '#3660ff15' : '#537aff60')
      c.fillStyle = '#95b5ff99'
      c.fillRect(a[0], a[1] - (a[1] - b[1]) * ((i * .678 + frame / 90) % 1), 1.4, 1.4)
    }
  }

  // Subdivide each calibration cell to draw the same bilinear surface as the tracer.
  const n = 6
  let previous: Point[] = []
  for (let j = 0; j <= Y * n; j++) {
    const line = Array.from({ length: X * n + 1 }, (_, i) => surface(i / n, j / n))
    if (j) {
      c.beginPath()
      for (const [x, y] of line) c.lineTo(x, y)
      for (let i = previous.length - 1; i >= 0; i--) c.lineTo(...previous[i])
      const colors = c.createLinearGradient(line[0][0], 0, line[line.length - 1][0], 0)
      for (let x = 0; x <= X; x++) {
        const value = interpolate(map, x, j / n)
        colors.addColorStop(x / X, 'hsl(' + Math.round(126 - (value - 36) * 2.18) + ' 80% 77%)')
      }
      c.fillStyle = colors
      c.fill()
      for (let i = 0; i < line.length; i++) {
        path([previous[i], line[i]], i % n ? '#11152623' : '#192424ad', i % n ? .7 : 1.25)
      }
    }
    path(line, j % n ? '#14191920' : '#101526b3', j % n ? .8 : 1.3)
    c.fillStyle = '#c7e2ff'
    for (let i = 0; i < line.length; i += n) {
      const [x, y] = line[i]
      c.fillRect(x - 1.3, y - 1.3, 2.6, 2.6)
    }
    previous = line
  }
  // Illuminate the active slice and leave a fading trail of measured positions.
  const glow = c.createRadialGradient(...hit, 0, ...hit, 130)
  glow.addColorStop(0, '#155afa50')
  glow.addColorStop(1, '#173bff00')
  c.fillStyle = glow
  c.fillRect(hit[0] - 130, hit[1] - 130, 260, 260)
  path(speeds.map((_, x) => surface(x, point.y)), '#1255d4', 2)
  path(Array.from({ length: rows }, (_, y) => surface(point.x, y)), '#1255d4', 2)
  let next = hit
  for (let i = 1; i <= 65; i++) {
    const s = log[(frame - i + log.length) % log.length]
    const prev = surface(s.x, s.y)
    c.globalAlpha = 1 - i / 66
    path([prev, next], '#1334d3', 5)
    next = prev
  }
  c.globalAlpha = 1
  c.beginPath()
  c.arc(...hit, 10, 0, tau)
  c.fillStyle = '#063ef9'
  c.fill()
  c.beginPath()
  c.arc(...hit, 14 + 3 * Math.sin(phase * 14), 0, tau)
  c.strokeStyle = '#ffffffc9'
  c.lineWidth = 3
  c.stroke()

  const left = Math.min(width - 182, Math.max(12, hit[0] - 82))
  const top = Math.max(8, hit[1] - 110)
  path([hit, [hit[0], top + 39]], '#fff')
  c.fillStyle = '#f3f7ff'
  c.beginPath()
  c.roundRect(left, top, 164, 38, 5)
  c.fill()
  c.fillStyle = '#091437'
  c.font = '600 17px "Geist Mono Variable", monospace'
  c.fillText(`${point.rpm} rpm  ${point.load}%`, left + 82, top + 25)
}

export function Surface() {
  const { frame, map } = useSession()
  const ref = useRef<HTMLCanvasElement>(null)
  const drag = useRef<number | null>(null)
  const [angle, setAngle] = useState(32)
  const [visible, setVisible] = useState(false)
  const [size, setSize] = useState(0)
  useEffect(() => {
    const node = ref.current!
    const resize = new ResizeObserver(() => setSize(node.clientWidth))
    const view = new IntersectionObserver(([e]) => setVisible(e.isIntersecting))
    view.observe(node)
    resize.observe(node)
    return () => { view.disconnect(); resize.disconnect() }
  }, [])
  useEffect(() => {
    if (visible && size) render(ref.current!, frame, map, angle)
  }, [frame, map, angle, visible, size])

  const rotate = (value: number) => setAngle(Math.max(12, Math.min(65, value)))
  return <canvas ref={ref} width={width} height={height}
    role="slider" tabIndex={0} aria-label="Rotate the VE map" aria-valuemin={12} aria-valuemax={65}
    aria-valuenow={angle} aria-valuetext={`${Math.round(angle)} degrees`}
    onKeyDown={e => {
      if (e.key === 'ArrowLeft') rotate(angle - 3)
      if (e.key === 'ArrowRight') rotate(angle + 3)
    }}
    onPointerDown={e => {
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current = e.clientX - angle * 5
    }}
    onPointerMove={e => { if (drag.current !== null) rotate((e.clientX - drag.current) / 5) }}
    onLostPointerCapture={() => { drag.current = null }}
  />
}
