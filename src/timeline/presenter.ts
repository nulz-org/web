import { buildLutTextureData, presentSurface, type DisplayMode, type PixelSurface } from './surface'

export interface SurfacePresenter {
  readonly backend: 'webgl2' | 'webgl1' | '2d'
  readonly drawsFx: boolean
  readonly canvas: HTMLCanvasElement
  resize: (w: number, h: number) => boolean
  present: (surf: PixelSurface, dispMode: DisplayMode, enableFx: boolean, activeH?: number) => void
  destroy: () => void
}

const VERT_FBO = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`

const VERT_SCREEN = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`

const PRECISION_HEADER = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`

const FRAG_EXTRACT = `${PRECISION_HEADER}
uniform sampler2D uL;
uniform vec2 uSize;
varying vec2 vUv;
void main() {
  vec2 base = floor(gl_FragCoord.xy) * 2.0;
  vec2 maxP = uSize - 1.0;
  vec2 inv = 1.0 / uSize;
  float m0 = texture2D(uL, (min(base, maxP) + 0.5) * inv).r;
  float m1 = texture2D(uL, (min(base + vec2(1.0, 0.0), maxP) + 0.5) * inv).r;
  float m2 = texture2D(uL, (min(base + vec2(0.0, 1.0), maxP) + 0.5) * inv).r;
  float m3 = texture2D(uL, (min(base + vec2(1.0, 1.0), maxP) + 0.5) * inv).r;
  float m = max(max(m0, m1), max(m2, m3));
  float b = clamp((m - 0.6666667) * 3.0, 0.0, 1.0);
  gl_FragColor = vec4(b, 0.0, 0.0, 1.0);
}
`

const FRAG_BLUR_H = `${PRECISION_HEADER}
uniform sampler2D uSrc;
uniform vec2 uInvBloom;
varying vec2 vUv;
void main() {
  float c0 = texture2D(uSrc, vUv).r;
  float cm = texture2D(uSrc, vUv - vec2(1.5 * uInvBloom.x, 0.0)).r;
  float cp = texture2D(uSrc, vUv + vec2(1.5 * uInvBloom.x, 0.0)).r;
  float b = 0.2 * c0 + 0.4 * (cm + cp);
  gl_FragColor = vec4(b, 0.0, 0.0, 1.0);
}
`

const FRAG_COMPOSITE = `${PRECISION_HEADER}
uniform sampler2D uL;
uniform sampler2D uH;
uniform sampler2D uBloom;
uniform sampler2D uLut;
uniform vec2 uSize;
uniform vec2 uInvBloom;
uniform float uActiveH;
uniform int uMode;
uniform float uFx;
varying vec2 vUv;

vec3 sampleLut(float v, float rowV) {
  return texture2D(uLut, vec2((v * 255.0 + 0.5) / 256.0, rowV)).rgb;
}

void main() {
  vec2 px = min(uSize - 1.0, floor(vUv * uSize));
  vec2 inv = 1.0 / uSize;
  vec2 uv = (px + 0.5) * inv;

  float lv = texture2D(uL, uv).r;
  float hv = texture2D(uH, uv).r;

  // Separable 5-tap vertical blur via 3 bilinear taps on half-res horizontal blur buffer
  vec2 buv = (floor(px * 0.5) + 0.5) * uInvBloom;
  float bv = 0.2 * texture2D(uBloom, buv).r
           + 0.4 * (texture2D(uBloom, buv - vec2(0.0, 1.5 * uInvBloom.y)).r
                  + texture2D(uBloom, buv + vec2(0.0, 1.5 * uInvBloom.y)).r);

  vec3 col;
  if (uMode == 0) {
    col = vec3(7.0 / 255.0, 6.0 / 255.0, 10.0 / 255.0);
    if (hv > 0.0) {
      col = sampleLut(hv, 0.625);
    }
    if (lv > 0.0) {
      vec3 ink = sampleLut(lv, 0.875);
      float a = min(1.0, 0.45 + lv * 0.55);
      col = mix(col, ink, a);
    }
    if (bv > 0.02) {
      col = min(vec3(1.0), col + vec3(bv * 0.25, bv * 0.171875, bv * 0.0625));
    }
  } else if (uMode == 1) {
    float hScaled = hv * 0.55859375;
    float comb = min(1.0, max(lv, hScaled) + bv * 0.359375);
    col = sampleLut(comb, 0.125);
  } else {
    float lPrev = px.x > 0.5 ? texture2D(uL, vec2((px.x - 1.0 + 0.5) * inv.x, uv.y)).r : 0.0;
    float lNext = px.x < uSize.x - 1.5 ? texture2D(uL, vec2((px.x + 1.0 + 0.5) * inv.x, uv.y)).r : 0.0;
    float comb = min(1.0, max(lv, hv * 0.5) + bv * 0.3125);
    col = sampleLut(comb, 0.375);
    float edge = (lv - lPrev) * 0.65 + (lv - lNext) * 0.35;
    float absEdge = abs(edge);
    if (absEdge > 0.1411765) {
      float yShift = mod(px.y, 2.0) * 2.0;
      float phase = mod(px.x + yShift, 4.0);
      float amt = min(1.0, absEdge * 1.1590909) * 0.172549;
      if (phase < 1.5) {
        col += vec3(amt * 0.42, -amt * 0.36, amt * 1.15);
      } else {
        col += vec3(-amt * 0.30, amt * 0.55, amt * 0.85);
      }
    }
    if (bv > 0.027451) {
      col += vec3(bv * 0.0546875, 0.0, bv * 0.1640625);
    }
    col = clamp(col, 0.0, 1.0);
  }

  if (uFx > 0.5) {
    float visY = clamp(px.y / max(1.0, uActiveH), 0.0, 1.0);
    vec2 d = vec2(vUv.x, visY) * 2.0 - 1.0;
    float rad = length(d) * 0.70710678;
    float vigStart = uMode == 2 ? 0.54 : (uMode == 1 ? 0.58 : 0.56);
    float vigAmt = uMode == 2 ? 0.56 : 0.48;
    float vig = 1.0 - smoothstep(vigStart, 1.0, rad) * vigAmt;
    float scanY = mod(px.y, 2.0);
    float scan = 1.0;
    if (uMode == 0) {
      scan = scanY < 0.5 ? 0.88 : 1.0;
    } else if (uMode == 2) {
      scan = scanY < 0.5 ? 0.79 : 1.0;
    } else {
      float scanX = mod(px.x, 2.0);
      scan = (scanY < 0.5 ? 0.87 : 1.0) * (scanX < 0.5 ? 0.93 : 1.0);
    }
    col *= vig * scan;
  }

  gl_FragColor = vec4(col, 1.0);
}
`

type GL = WebGL2RenderingContext | WebGLRenderingContext

function compileShader(gl: GL, type: number, src: string): WebGLShader | null {
  const sh = gl.createShader(type)
  if (!sh) return null
  gl.shaderSource(sh, src)
  gl.compileShader(sh)
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    gl.deleteShader(sh)
    return null
  }
  return sh
}

function linkProgram(gl: GL, vsSrc: string, fsSrc: string): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc)
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc)
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs)
    if (fs) gl.deleteShader(fs)
    return null
  }
  const prog = gl.createProgram()
  if (!prog) {
    gl.deleteShader(vs)
    gl.deleteShader(fs)
    return null
  }
  gl.attachShader(prog, vs)
  gl.attachShader(prog, fs)
  gl.bindAttribLocation(prog, 0, 'aPos')
  gl.linkProgram(prog)
  gl.deleteShader(vs)
  gl.deleteShader(fs)
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog)
    return null
  }
  return prog
}

function createTex(gl: GL, filter: number): WebGLTexture | null {
  const tex = gl.createTexture()
  if (!tex) return null
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  return tex
}

function createWebGLPresenter(
  canvas: HTMLCanvasElement,
  gl: GL,
  isGL2: boolean,
  onRestore: () => void,
  onFatalError: () => void,
): SurfacePresenter | null {
  const internalFmt = isGL2 ? (gl as WebGL2RenderingContext).R8 : gl.LUMINANCE
  const pixelFmt = isGL2 ? (gl as WebGL2RenderingContext).RED : gl.LUMINANCE

  let progExtract: WebGLProgram | null = null
  let progBlurH: WebGLProgram | null = null
  let progComp: WebGLProgram | null = null
  let vbo: WebGLBuffer | null = null
  let texL: WebGLTexture | null = null
  let texH: WebGLTexture | null = null
  let texLut: WebGLTexture | null = null
  let texB1: WebGLTexture | null = null
  let texB2: WebGLTexture | null = null
  let fb1: WebGLFramebuffer | null = null
  let fb2: WebGLFramebuffer | null = null

  let uExtractL: WebGLUniformLocation | null = null
  let uExtractSize: WebGLUniformLocation | null = null
  let uBlurSrc: WebGLUniformLocation | null = null
  let uBlurInvBloom: WebGLUniformLocation | null = null
  let uCompL: WebGLUniformLocation | null = null
  let uCompH: WebGLUniformLocation | null = null
  let uCompBloom: WebGLUniformLocation | null = null
  let uCompLut: WebGLUniformLocation | null = null
  let uCompSize: WebGLUniformLocation | null = null
  let uCompInvBloom: WebGLUniformLocation | null = null
  let uCompActiveH: WebGLUniformLocation | null = null
  let uCompMode: WebGLUniformLocation | null = null
  let uCompFx: WebGLUniformLocation | null = null

  let curW = 0
  let curH = 0
  let curBw = 0
  let curBh = 0
  let lost = false

  function allocResources(): boolean {
    progExtract = linkProgram(gl, VERT_FBO, FRAG_EXTRACT)
    progBlurH = linkProgram(gl, VERT_FBO, FRAG_BLUR_H)
    progComp = linkProgram(gl, VERT_SCREEN, FRAG_COMPOSITE)
    if (!progExtract || !progBlurH || !progComp) return false

    uExtractL = gl.getUniformLocation(progExtract, 'uL')
    uExtractSize = gl.getUniformLocation(progExtract, 'uSize')
    uBlurSrc = gl.getUniformLocation(progBlurH, 'uSrc')
    uBlurInvBloom = gl.getUniformLocation(progBlurH, 'uInvBloom')
    uCompL = gl.getUniformLocation(progComp, 'uL')
    uCompH = gl.getUniformLocation(progComp, 'uH')
    uCompBloom = gl.getUniformLocation(progComp, 'uBloom')
    uCompLut = gl.getUniformLocation(progComp, 'uLut')
    uCompSize = gl.getUniformLocation(progComp, 'uSize')
    uCompInvBloom = gl.getUniformLocation(progComp, 'uInvBloom')
    uCompActiveH = gl.getUniformLocation(progComp, 'uActiveH')
    uCompMode = gl.getUniformLocation(progComp, 'uMode')
    uCompFx = gl.getUniformLocation(progComp, 'uFx')

    vbo = gl.createBuffer()
    if (!vbo) return false
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)

    texL = createTex(gl, gl.NEAREST)
    texH = createTex(gl, gl.NEAREST)
    texLut = createTex(gl, gl.NEAREST)
    texB1 = createTex(gl, gl.LINEAR)
    texB2 = createTex(gl, gl.LINEAR)
    fb1 = gl.createFramebuffer()
    fb2 = gl.createFramebuffer()
    if (!texL || !texH || !texLut || !texB1 || !texB2 || !fb1 || !fb2) return false

    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    gl.bindTexture(gl.TEXTURE_2D, texLut)
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      256,
      4,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      buildLutTextureData(),
    )

    gl.disable(gl.DEPTH_TEST)
    gl.disable(gl.BLEND)
    gl.disable(gl.CULL_FACE)
    return true
  }

  function releaseResources() {
    if (progExtract) gl.deleteProgram(progExtract)
    if (progBlurH) gl.deleteProgram(progBlurH)
    if (progComp) gl.deleteProgram(progComp)
    if (vbo) gl.deleteBuffer(vbo)
    if (texL) gl.deleteTexture(texL)
    if (texH) gl.deleteTexture(texH)
    if (texLut) gl.deleteTexture(texLut)
    if (texB1) gl.deleteTexture(texB1)
    if (texB2) gl.deleteTexture(texB2)
    if (fb1) gl.deleteFramebuffer(fb1)
    if (fb2) gl.deleteFramebuffer(fb2)
    progExtract = progBlurH = progComp = null
    vbo = null
    texL = texH = texLut = texB1 = texB2 = null
    fb1 = fb2 = null
    curW = curH = curBw = curBh = 0
  }

  function ensureSize(w: number, h: number, probing = false): boolean {
    if (lost) return false
    if (w === curW && h === curH) return true
    if (!texL || !texH || !texB1 || !texB2 || !fb1 || !fb2) return false
    curW = w
    curH = h
    curBw = (w + 1) >> 1
    curBh = (h + 1) >> 1
    canvas.width = w
    canvas.height = h

    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
    gl.bindTexture(gl.TEXTURE_2D, texL)
    gl.texImage2D(gl.TEXTURE_2D, 0, internalFmt, w, h, 0, pixelFmt, gl.UNSIGNED_BYTE, null)
    gl.bindTexture(gl.TEXTURE_2D, texH)
    gl.texImage2D(gl.TEXTURE_2D, 0, internalFmt, w, h, 0, pixelFmt, gl.UNSIGNED_BYTE, null)

    gl.bindTexture(gl.TEXTURE_2D, texB1)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, curBw, curBh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb1)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texB1, 0)
    const st1 = gl.checkFramebufferStatus(gl.FRAMEBUFFER)

    gl.bindTexture(gl.TEXTURE_2D, texB2)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, curBw, curBh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb2)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texB2, 0)
    const st2 = gl.checkFramebufferStatus(gl.FRAMEBUFFER)

    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    if (st1 !== gl.FRAMEBUFFER_COMPLETE || st2 !== gl.FRAMEBUFFER_COMPLETE) {
      releaseResources()
      lost = true
      if (!probing) onFatalError()
      return false
    }
    return true
  }

  if (!allocResources() || !ensureSize(64, 64, true)) {
    releaseResources()
    return null
  }

  function onContextLost(ev: Event) {
    ev.preventDefault()
    lost = true
  }

  function onContextRestored() {
    lost = false
    curW = curH = 0
    if (allocResources()) {
      onRestore()
    } else {
      releaseResources()
      lost = true
      onFatalError()
    }
  }

  canvas.addEventListener('webglcontextlost', onContextLost)
  canvas.addEventListener('webglcontextrestored', onContextRestored)

  return {
    backend: isGL2 ? 'webgl2' : 'webgl1',
    drawsFx: true,
    canvas,
    resize: (w, h) => ensureSize(w, h),
    present: (surf, dispMode, enableFx, activeH) => {
      if (lost || !progExtract || !progBlurH || !progComp) return
      if (!ensureSize(surf.w, surf.h)) return

      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, texL)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, surf.w, surf.h, pixelFmt, gl.UNSIGNED_BYTE, surf.L)

      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, texH)
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, surf.w, surf.h, pixelFmt, gl.UNSIGNED_BYTE, surf.H)

      gl.bindBuffer(gl.ARRAY_BUFFER, vbo)
      gl.enableVertexAttribArray(0)
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

      // Pass 1: half-res threshold extract from L -> fb1
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb1)
      gl.viewport(0, 0, curBw, curBh)
      gl.useProgram(progExtract)
      gl.uniform1i(uExtractL, 0)
      gl.uniform2f(uExtractSize, surf.w, surf.h)
      gl.drawArrays(gl.TRIANGLES, 0, 3)

      // Pass 2: half-res 5-tap horizontal blur (3 bilinear taps) fb1 -> fb2
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb2)
      gl.activeTexture(gl.TEXTURE2)
      gl.bindTexture(gl.TEXTURE_2D, texB1)
      gl.useProgram(progBlurH)
      gl.uniform1i(uBlurSrc, 2)
      gl.uniform2f(uBlurInvBloom, 1 / curBw, 1 / curBh)
      gl.drawArrays(gl.TRIANGLES, 0, 3)

      // Pass 3: full-res vertical blur + LUT + CVBS chroma fringe + optional scanlines/vignette -> screen
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, surf.w, surf.h)
      gl.activeTexture(gl.TEXTURE2)
      gl.bindTexture(gl.TEXTURE_2D, texB2)
      gl.activeTexture(gl.TEXTURE3)
      gl.bindTexture(gl.TEXTURE_2D, texLut)
      gl.useProgram(progComp)
      gl.uniform1i(uCompL, 0)
      gl.uniform1i(uCompH, 1)
      gl.uniform1i(uCompBloom, 2)
      gl.uniform1i(uCompLut, 3)
      gl.uniform2f(uCompSize, surf.w, surf.h)
      gl.uniform2f(uCompInvBloom, 1 / curBw, 1 / curBh)
      gl.uniform1f(uCompActiveH, activeH ?? surf.h)
      gl.uniform1i(uCompMode, dispMode === 'therm' ? 0 : dispMode === 'na589' ? 1 : 2)
      gl.uniform1f(uCompFx, enableFx ? 1 : 0)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    destroy: () => {
      canvas.removeEventListener('webglcontextlost', onContextLost)
      canvas.removeEventListener('webglcontextrestored', onContextRestored)
      releaseResources()
    },
  }
}

export function createSurfacePresenter(
  makeCanvas: () => HTMLCanvasElement,
  onRestore: () => void,
  onFatalError: () => void,
  force2D = false,
): SurfacePresenter | null {
  if (!force2D) {
    const attrs: WebGLContextAttributes = {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    }
    const c2 = makeCanvas()
    const gl2 = c2.getContext('webgl2', attrs)
    if (gl2) {
      const p = createWebGLPresenter(c2, gl2, true, onRestore, onFatalError)
      if (p) return p
    }
    const c1 = makeCanvas()
    const gl1 = c1.getContext('webgl', attrs)
    if (gl1) {
      const p = createWebGLPresenter(c1, gl1, false, onRestore, onFatalError)
      if (p) return p
    }
  }

  const canvas = makeCanvas()
  const ctx = canvas.getContext('2d', { alpha: false })
  if (!ctx) return null
  let imgData: ImageData | null = null
  let curW = 0
  let curH = 0

  return {
    backend: '2d',
    drawsFx: false,
    canvas,
    resize: (w, h) => {
      if (w === curW && h === curH && imgData) return true
      curW = w
      curH = h
      canvas.width = w
      canvas.height = h
      imgData = ctx.createImageData(w, h)
      return true
    },
    present: (surf, dispMode) => {
      if (!imgData || curW !== surf.w || curH !== surf.h) {
        curW = surf.w
        curH = surf.h
        canvas.width = surf.w
        canvas.height = surf.h
        imgData = ctx.createImageData(surf.w, surf.h)
      }
      presentSurface(surf, ctx, imgData, dispMode)
    },
    destroy: () => {
      imgData = null
    },
  }
}
