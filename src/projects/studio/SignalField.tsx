import { useEffect, useRef } from 'react'
import { cols, last, log, rows } from './replay'
import { useSession } from './sessionContext'
import { vertex } from './landscape'
import styles from './SignalField.module.css'

const fragment = `#version 300 es
precision mediump float;
in vec3 light;
out vec4 color;
void main() {
  color = vec4(light, 1.);
}`

function renderer(node: HTMLCanvasElement) {
  const gl = node.getContext('webgl2', {
    antialias: false,
    alpha: false,
    depth: false,
    stencil: false,
  })
  if (!gl) return
  const program = gl.createProgram()!
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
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
  gl.clearColor(0.003, 0.005, 0.013, 1)
  const texture = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, texture)
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)

  const uniform = (name: string) => gl.getUniformLocation(program, name)
  const gridX = uniform('gridX'),
    invGrid = uniform('invGrid')
  const texScale = uniform('texScale'),
    texOffset = uniform('texOffset')
  const scale = uniform('scale'),
    portrait = uniform('portrait')
  const reading = uniform('reading'),
    phase = uniform('phase')
  gl.uniform2f(texScale, (cols - 1) / cols, (rows - 1) / rows)
  gl.uniform2f(texOffset, 0.5 / cols, 0.5 / rows)

  let values: number[] | undefined
  let count = 0
  return {
    resize(w: number, h: number) {
      if (!w || !h) {
        count = 0
        return
      }
      const ratio = Math.min(2, devicePixelRatio, 3200 / w, 2400 / h)
      const pw = Math.round(w * ratio),
        ph = Math.round(h * ratio)
      if (node.width !== pw || node.height !== ph) {
        node.width = pw
        node.height = ph
        gl.viewport(0, 0, pw, ph)
      }
      const x = Math.min(1500, Math.round(w * 0.92)),
        y = Math.min(430, Math.round(h * 0.48))
      count = x * y
      gl.uniform1i(gridX, x)
      gl.uniform2f(invGrid, 1 / x, 1 / y)
      gl.uniform1f(scale, ratio * Math.max(1, w / 1700))
      gl.uniform1f(portrait, Math.max(0, Math.min(1, (1.35 - w / h) * 1.15)))
    },
    draw(frame: number, map: number[]) {
      if (!count) return
      if (map !== values) {
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.R8,
          cols,
          rows,
          0,
          gl.RED,
          gl.UNSIGNED_BYTE,
          new Uint8Array(map),
        )
        values = map
      }
      const point = log[frame]
      gl.uniform1f(phase, (Math.PI * 2 * frame) / last)
      gl.uniform2f(reading, point.x / (cols - 1), point.y / (rows - 1))
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.POINTS, 0, count)
    },
    dispose() {
      gl.deleteTexture(texture)
      gl.deleteProgram(program)
    },
  }
}

export function SignalField() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const { map, getFrame, subscribe } = useSession()
  const mapRef = useRef(map)
  useEffect(() => {
    mapRef.current = map
  }, [map])

  useEffect(() => {
    const node = canvas.current!
    let field: ReturnType<typeof renderer>
    let visible = false
    function draw(frame: number) {
      if (visible) field?.draw(frame, mapRef.current)
    }
    function syncSize() {
      field?.resize(node.clientWidth, node.clientHeight)
      draw(getFrame())
    }
    function init() {
      field?.dispose()
      field = renderer(node)
      node.hidden = !field
      syncSize()
    }
    const observer = new ResizeObserver(syncSize)
    const view = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible) draw(getFrame())
    })
    const lost = (e: Event) => e.preventDefault()
    node.addEventListener('webglcontextlost', lost)
    node.addEventListener('webglcontextrestored', init)
    observer.observe(node)
    view.observe(node)
    init()
    const unsubscribe = subscribe(draw)
    return () => {
      unsubscribe()
      observer.disconnect()
      view.disconnect()
      node.removeEventListener('webglcontextlost', lost)
      node.removeEventListener('webglcontextrestored', init)
      field?.dispose()
    }
  }, [getFrame, subscribe])
  return (
    <div className={styles.landscape} aria-hidden="true">
      <canvas ref={canvas} />
      <i className={styles.scrim} data-scrim />
    </div>
  )
}
