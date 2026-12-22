import { useEffect, useRef, useState } from 'react'
import { cols, last, log, rows } from './replay'
import { useSession } from './Session'
import { vertex } from './landscape'

const fragment = `#version 300 es
precision mediump float;
in vec3 light;
out vec4 color;
void main() {
  color = vec4(light, 1.);
}`

function renderer(node: HTMLCanvasElement) {
  const gl = node.getContext('webgl2', { antialias: false, alpha: false, depth: false })
  if (!gl) return
  const program = gl.createProgram()!
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn(gl.getProgramInfoLog(program))
    gl.deleteProgram(program)
    return
  }

  gl.useProgram(program)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE)
  gl.clearColor(.003, .005, .013, 1)
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  const uniform = (name: string) => gl.getUniformLocation(program, name)
  const grid = uniform('grid'), scale = uniform('scale'), portrait = uniform('portrait')
  const reading = uniform('reading'), phase = uniform('phase')
  let values: number[] | undefined
  return {
    draw(frame: number, map: number[]) {
      const w = node.clientWidth, h = node.clientHeight
      if (!w || !h) return
      const ratio = Math.min(2, devicePixelRatio, 3200 / w, 2400 / h)
      if (node.width !== Math.round(w * ratio) || node.height !== Math.round(h * ratio)) {
        node.width = Math.round(w * ratio)
        node.height = Math.round(h * ratio)
        gl.viewport(0, 0, node.width, node.height)
      }
      if (map !== values) {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, cols, rows, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(map))
        values = map
      }
      const x = Math.min(1500, Math.round(w * .92)), y = Math.min(430, Math.round(h * .48))
      const point = log[frame]
      gl.uniform2f(grid, x, y)
      gl.uniform1f(scale, ratio * Math.max(1, w / 1700))
      gl.uniform1f(portrait, Math.max(0, Math.min(1, (1.35 - w / h) * 1.15)))
      gl.uniform1f(phase, Math.PI * 2 * frame / last)
      gl.uniform2f(reading, point.x / (cols - 1), point.y / (rows - 1))
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.POINTS, 0, x * y)
    },
    dispose() {
      gl.deleteTexture(texture)
      gl.deleteProgram(program)
    },
  }
}

export function SignalField() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const field = useRef<ReturnType<typeof renderer>>(undefined)
  const { frame, map } = useSession()
  const [visible, setVisible] = useState(false)
  const [size, resize] = useState(0)
  useEffect(() => {
    const node = canvas.current!
    function init() {
      field.current = renderer(node)
      node.hidden = !field.current
      resize(n => n + 1)
    }
    const observer = new ResizeObserver(() => resize(n => n + 1))
    const view = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    const lost = (e: Event) => e.preventDefault()
    node.addEventListener('webglcontextlost', lost)
    node.addEventListener('webglcontextrestored', init)
    observer.observe(node)
    view.observe(node)
    init()
    return () => {
      observer.disconnect()
      view.disconnect()
      node.removeEventListener('webglcontextlost', lost)
      node.removeEventListener('webglcontextrestored', init)
      field.current?.dispose()
    }
  }, [])
  useEffect(() => {
    if (visible) field.current?.draw(frame, map)
  }, [visible, frame, map, size])
  return <div className="landscape" aria-hidden="true"><canvas ref={canvas} /></div>
}
