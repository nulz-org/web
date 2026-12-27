export type DisplayMode = 'therm' | 'cvbs' | 'na589'

const FONT_5X7: Record<string, readonly string[]> = {
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11100', '10010', '10001', '10001', '10001', '10010', '11100'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '01010', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  ',': ['00000', '00000', '00000', '00000', '00100', '00100', '01000'],
  '·': ['00000', '00000', '00100', '00100', '00000', '00000', '00000'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ':': ['00000', '00100', '00100', '00000', '00100', '00100', '00000'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '[': ['01110', '01000', '01000', '01000', '01000', '01000', '01110'],
  ']': ['01110', '00010', '00010', '00010', '00010', '00010', '01110'],
  '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
  '<': ['00010', '00100', '01000', '10000', '01000', '00100', '00010'],
  '>': ['01000', '00100', '00010', '00001', '00010', '00100', '01000'],
  '^': ['00100', '01010', '10001', '00000', '00000', '00000', '00000'],
  '|': ['00100', '00100', '00100', '00100', '00100', '00100', '00100'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
  '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
  _: ['00000', '00000', '00000', '00000', '00000', '00000', '11111'],
  '#': ['01010', '11111', '01010', '01010', '11111', '01010', '00000'],
  '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'],
}

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const

export class PixelSurface {
  readonly w: number
  readonly h: number
  readonly L: Uint8Array
  readonly H: Uint8Array
  readonly bw: number
  readonly bh: number
  readonly b1: Float32Array
  readonly b2: Float32Array
  clipY0 = 0
  clipY1: number

  constructor(w: number, h: number) {
    this.w = w
    this.h = h
    this.L = new Uint8Array(w * h)
    this.H = new Uint8Array(w * h)
    this.bw = (w + 1) >> 1
    this.bh = (h + 1) >> 1
    this.b1 = new Float32Array(this.bw * this.bh)
    this.b2 = new Float32Array(this.bw * this.bh)
    this.clipY1 = h
  }

  clear() {
    this.L.fill(0)
    this.H.fill(0)
    this.clipY0 = 0
    this.clipY1 = this.h
  }

  setClip(y0: number, y1: number) {
    this.clipY0 = Math.max(0, y0 | 0)
    this.clipY1 = Math.min(this.h, y1 | 0)
  }

  resetClip() {
    this.clipY0 = 0
    this.clipY1 = this.h
  }

  set(x: number, y: number, v: number) {
    x |= 0
    y |= 0
    if (x < 0 || x >= this.w || y < this.clipY0 || y >= this.clipY1) return
    const i = y * this.w + x
    if (v > this.L[i]) this.L[i] = v
  }

  put(x: number, y: number, v: number) {
    x |= 0
    y |= 0
    if (x < 0 || x >= this.w || y < this.clipY0 || y >= this.clipY1) return
    this.L[y * this.w + x] = v
  }

  heatRect(x0: number, y0: number, w: number, h: number, intensity: number) {
    if (intensity <= 0.015) return
    const ix0 = Math.max(0, x0 | 0)
    const iy0 = Math.max(this.clipY0, y0 | 0)
    const ix1 = Math.min(this.w, (x0 + w) | 0)
    const iy1 = Math.min(this.clipY1, (y0 + h) | 0)
    const level = Math.min(1, intensity)
    const val = Math.round(48 + level * 207)
    for (let y = iy0; y < iy1; y++) {
      const by = (y & 3) << 2
      const row = y * this.w
      for (let x = ix0; x < ix1; x++) {
        if (level > (BAYER4[by | (x & 3)] + 0.5) / 16) {
          const i = row + x
          if (val > this.H[i]) this.H[i] = val
        }
      }
    }
  }

  clearRect(x0: number, y0: number, w: number, h: number, clearHeat = true) {
    const ix0 = Math.max(0, x0 | 0)
    const iy0 = Math.max(this.clipY0, y0 | 0)
    const ix1 = Math.min(this.w, (x0 + w) | 0)
    const iy1 = Math.min(this.clipY1, (y0 + h) | 0)
    for (let y = iy0; y < iy1; y++) {
      const row = y * this.w
      for (let x = ix0; x < ix1; x++) {
        this.L[row + x] = 0
        if (clearHeat) this.H[row + x] = 0
      }
    }
  }

  fillRect(x0: number, y0: number, w: number, h: number, v: number, overwrite = false) {
    const ix0 = Math.max(0, x0 | 0)
    const iy0 = Math.max(this.clipY0, y0 | 0)
    const ix1 = Math.min(this.w, (x0 + w) | 0)
    const iy1 = Math.min(this.clipY1, (y0 + h) | 0)
    for (let y = iy0; y < iy1; y++) {
      const row = y * this.w
      for (let x = ix0; x < ix1; x++) {
        if (overwrite) this.L[row + x] = v
        else if (v > this.L[row + x]) this.L[row + x] = v
      }
    }
  }

  strokeRect(x0: number, y0: number, w: number, h: number, v: number) {
    this.hline(x0, x0 + w - 1, y0, v)
    this.hline(x0, x0 + w - 1, y0 + h - 1, v)
    this.vline(x0, y0, y0 + h - 1, v)
    this.vline(x0 + w - 1, y0, y0 + h - 1, v)
  }

  brackets(x0: number, y0: number, w: number, h: number, arm: number, v: number) {
    const x1 = (x0 + w - 1) | 0
    const y1 = (y0 + h - 1) | 0
    x0 |= 0
    y0 |= 0
    this.hline(x0, x0 + arm, y0, v)
    this.vline(x0, y0, y0 + arm, v)
    this.hline(x1 - arm, x1, y0, v)
    this.vline(x1, y0, y0 + arm, v)
    this.hline(x0, x0 + arm, y1, v)
    this.vline(x0, y1 - arm, y1, v)
    this.hline(x1 - arm, x1, y1, v)
    this.vline(x1, y1 - arm, y1, v)
  }

  hatchedRect(x0: number, y0: number, w: number, h: number, v: number, period = 5, thickness = 2) {
    const ix0 = Math.max(0, x0 | 0)
    const iy0 = Math.max(this.clipY0, y0 | 0)
    const ix1 = Math.min(this.w, (x0 + w) | 0)
    const iy1 = Math.min(this.clipY1, (y0 + h) | 0)
    for (let y = iy0; y < iy1; y++) {
      const row = y * this.w
      for (let x = ix0; x < ix1; x++) {
        if ((x + y) % period < thickness && v > this.L[row + x]) this.L[row + x] = v
      }
    }
    this.strokeRect(x0, y0, w, h, Math.round(v * 0.85))
  }

  hline(x0: number, x1: number, y: number, v: number, dashed = 0) {
    y |= 0
    if (y < this.clipY0 || y >= this.clipY1) return
    const a = Math.max(0, Math.min(x0, x1) | 0)
    const b = Math.min(this.w - 1, Math.max(x0, x1) | 0)
    const row = y * this.w
    for (let x = a; x <= b; x++) {
      if (dashed && x % (dashed * 2) >= dashed) continue
      if (v > this.L[row + x]) this.L[row + x] = v
    }
  }

  vline(x: number, y0: number, y1: number, v: number, dashed = 0) {
    x |= 0
    if (x < 0 || x >= this.w) return
    const a = Math.max(this.clipY0, Math.min(y0, y1) | 0)
    const b = Math.min(this.clipY1 - 1, Math.max(y0, y1) | 0)
    for (let y = a; y <= b; y++) {
      if (dashed && y % (dashed * 2) >= dashed) continue
      const i = y * this.w + x
      if (v > this.L[i]) this.L[i] = v
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, v: number, dashed = 0) {
    x0 |= 0
    y0 |= 0
    x1 |= 0
    y1 |= 0
    const dx = Math.abs(x1 - x0)
    const sx = x0 < x1 ? 1 : -1
    const dy = -Math.abs(y1 - y0)
    const sy = y0 < y1 ? 1 : -1
    let err = dx + dy
    let step = 0
    while (true) {
      if (!dashed || step % (dashed * 2) < dashed) this.set(x0, y0, v)
      if (x0 === x1 && y0 === y1) break
      const e2 = 2 * err
      if (e2 >= dy) {
        err += dy
        x0 += sx
      }
      if (e2 <= dx) {
        err += dx
        y0 += sy
      }
      step++
    }
  }

  circle(cx: number, cy: number, r: number, v: number, filled = false) {
    cx |= 0
    cy |= 0
    r |= 0
    if (filled) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (dx * dx + dy * dy <= r * r) this.set(cx + dx, cy + dy, v)
        }
      }
      return
    }
    let x = r
    let y = 0
    let err = 1 - r
    while (x >= y) {
      this.set(cx + x, cy + y, v)
      this.set(cx + y, cy + x, v)
      this.set(cx - y, cy + x, v)
      this.set(cx - x, cy + y, v)
      this.set(cx - x, cy - y, v)
      this.set(cx - y, cy - x, v)
      this.set(cx + y, cy - x, v)
      this.set(cx + x, cy - y, v)
      y++
      if (err < 0) err += 2 * y + 1
      else {
        x--
        err += 2 * (y - x) + 1
      }
    }
  }

  arc(cx: number, cy: number, r: number, a0: number, a1: number, v: number) {
    const steps = Math.max(12, Math.round(Math.abs(a1 - a0) * r))
    for (let i = 0; i <= steps; i++) {
      const a = a0 + (a1 - a0) * (i / steps)
      this.set(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), v)
    }
  }

  diamond(cx: number, cy: number, r: number, v: number, clearInside = true) {
    cx |= 0
    cy |= 0
    r |= 0
    if (clearInside) {
      for (let dy = -r + 1; dy <= r - 1; dy++) {
        const span = r - 1 - Math.abs(dy)
        for (let dx = -span; dx <= span; dx++) {
          const px = cx + dx
          const py = cy + dy
          if (px >= 0 && px < this.w && py >= this.clipY0 && py < this.clipY1) {
            this.L[py * this.w + px] = 0
            this.H[py * this.w + px] = 0
          }
        }
      }
    }
    this.line(cx, cy - r, cx + r, cy, v)
    this.line(cx + r, cy, cx, cy + r, v)
    this.line(cx, cy + r, cx - r, cy, v)
    this.line(cx - r, cy, cx, cy - r, v)
  }

  chevronJack(x: number, y: number, v: number, hot = true) {
    x |= 0
    y |= 0
    if (hot) {
      this.line(x - 5, y, x - 1, y - 4, v)
      this.line(x - 5, y, x - 1, y + 4, v)
      this.fillRect(x - 2, y - 3, 4, 7, v)
      this.set(x - 3, y - 1, v)
      this.set(x - 3, y, v)
      this.set(x - 3, y + 1, v)
      this.set(x - 4, y, v)
    } else {
      this.line(x - 4, y, x - 1, y - 3, v)
      this.line(x - 4, y, x - 1, y + 3, v)
      this.vline(x - 1, y - 3, y + 3, v)
      this.fillRect(x - 1, y - 1, 3, 3, v)
    }
  }

  textWidth(str: string) {
    return str.length ? str.length * 6 - 1 : 0
  }

  text(x: number, y: number, str: string, v: number, overwrite = false) {
    x |= 0
    y |= 0
    let cx = x
    for (let i = 0; i < str.length; i++) {
      const ch = str[i] ?? ' '
      const glyph = FONT_5X7[ch] ?? FONT_5X7[ch.toUpperCase()] ?? FONT_5X7[' ']
      for (let gy = 0; gy < 7; gy++) {
        const row = glyph[gy] ?? '00000'
        for (let gx = 0; gx < 5; gx++) {
          if (row[gx] === '1') {
            if (overwrite) this.put(cx + gx, y + gy, v)
            else this.set(cx + gx, y + gy, v)
          }
        }
      }
      cx += 6
    }
  }

  pill(x: number, y: number, str: string, fg = 245, inverted = true) {
    const w = this.textWidth(str) + 6
    const h = 11
    this.clearRect(x, y, w, h, true)
    if (inverted) {
      this.fillRect(x, y, w, h, fg, true)
      this.text(x + 3, y + 2, str, 0, true)
    } else {
      this.strokeRect(x, y, w, h, fg)
      this.text(x + 3, y + 2, str, fg)
    }
    return { x, y, w, h }
  }
}

const LUT_NA = new Uint8Array(256 * 3)
const LUT_CVBS = new Uint8Array(256 * 3)
const LUT_IRON = new Uint8Array(256 * 3)
const LUT_THERM_INK = new Uint8Array(256 * 3)

function lerpRGB(stops: readonly (readonly [number, number, number])[], t: number) {
  const u = Math.max(0, Math.min(1, t)) * (stops.length - 1)
  const i = Math.min(stops.length - 2, u | 0)
  const f = u - i
  const a = stops[i]
  const b = stops[i + 1]
  return [
    (a[0] + (b[0] - a[0]) * f) | 0,
    (a[1] + (b[1] - a[1]) * f) | 0,
    (a[2] + (b[2] - a[2]) * f) | 0,
  ] as const
}

const NA_STOPS = [
  [5, 3, 1],
  [38, 18, 2],
  [106, 53, 4],
  [214, 120, 10],
  [255, 184, 28],
  [255, 242, 176],
] as const
const CVBS_STOPS = [
  [5, 6, 9],
  [30, 35, 49],
  [94, 103, 132],
  [184, 196, 226],
  [244, 248, 255],
] as const
const IRON_STOPS = [
  [7, 6, 10],
  [28, 12, 58],
  [104, 20, 82],
  [194, 56, 28],
  [248, 150, 22],
  [255, 238, 142],
] as const
const THERM_INK_STOPS = [
  [7, 6, 10],
  [74, 70, 78],
  [168, 160, 150],
  [230, 184, 118],
  [255, 164, 42],
  [255, 240, 168],
] as const

for (let i = 0; i < 256; i++) {
  const t = i / 255
  const [nr, ng, nb] = lerpRGB(NA_STOPS, t)
  LUT_NA[i * 3] = nr
  LUT_NA[i * 3 + 1] = ng
  LUT_NA[i * 3 + 2] = nb
  const [cr, cg, cb] = lerpRGB(CVBS_STOPS, t)
  LUT_CVBS[i * 3] = cr
  LUT_CVBS[i * 3 + 1] = cg
  LUT_CVBS[i * 3 + 2] = cb
  const [ir, ig, ib] = lerpRGB(IRON_STOPS, t)
  LUT_IRON[i * 3] = ir
  LUT_IRON[i * 3 + 1] = ig
  LUT_IRON[i * 3 + 2] = ib
  const [tr, tg, tb] = lerpRGB(THERM_INK_STOPS, t)
  LUT_THERM_INK[i * 3] = tr
  LUT_THERM_INK[i * 3 + 1] = tg
  LUT_THERM_INK[i * 3 + 2] = tb
}

export function presentSurface(
  surf: PixelSurface,
  ctx: CanvasRenderingContext2D,
  imgData: ImageData,
  dispMode: DisplayMode,
) {
  const { w, h, L, H, bw, bh, b1, b2 } = surf
  const out = imgData.data

  for (let by = 0; by < bh; by++) {
    const sy = Math.min(h - 1, by << 1)
    const row0 = sy * w
    const row1 = Math.min(h - 1, sy + 1) * w
    const brow = by * bw
    for (let bx = 0; bx < bw; bx++) {
      const sx = Math.min(w - 1, bx << 1)
      const sx1 = Math.min(w - 1, sx + 1)
      const m = Math.max(L[row0 + sx], L[row0 + sx1], L[row1 + sx], L[row1 + sx1])
      b1[brow + bx] = m > 170 ? (m - 170) / 85 : 0
    }
  }
  for (let by = 0; by < bh; by++) {
    const brow = by * bw
    for (let bx = 0; bx < bw; bx++) {
      let s = 0
      for (let k = -2; k <= 2; k++) {
        const xx = bx + k
        if (xx >= 0 && xx < bw) s += b1[brow + xx]
      }
      b2[brow + bx] = s * 0.2
    }
  }
  for (let by = 0; by < bh; by++) {
    const brow = by * bw
    for (let bx = 0; bx < bw; bx++) {
      let s = 0
      for (let k = -2; k <= 2; k++) {
        const yy = by + k
        if (yy >= 0 && yy < bh) s += b2[yy * bw + bx]
      }
      b1[brow + bx] = s * 0.2
    }
  }

  for (let y = 0; y < h; y++) {
    const row = y * w
    const brow = (y >> 1) * bw
    for (let x = 0; x < w; x++) {
      const i = row + x
      const lv = L[i]
      const hv = H[i]
      const b = b1[brow + (x >> 1)]
      const p = i << 2

      if (dispMode === 'na589') {
        const comb = Math.min(255, Math.max(lv, (hv * 0.56) | 0) + ((b * 92) | 0))
        const li = comb * 3
        out[p] = LUT_NA[li]
        out[p + 1] = LUT_NA[li + 1]
        out[p + 2] = LUT_NA[li + 2]
        out[p + 3] = 255
      } else if (dispMode === 'cvbs') {
        const comb = Math.min(255, Math.max(lv, (hv * 0.5) | 0) + ((b * 80) | 0))
        const li = comb * 3
        let r = LUT_CVBS[li]
        let g = LUT_CVBS[li + 1]
        let bl = LUT_CVBS[li + 2]
        const lPrev = x > 0 ? L[i - 1] : 0
        const lNext = x + 1 < w ? L[i + 1] : 0
        const edge = (lv - lPrev) * 0.65 + (lv - lNext) * 0.35
        if (Math.abs(edge) > 36) {
          const phase = (x + ((y & 1) << 1)) & 3
          const amt = Math.min(1, Math.abs(edge) / 220) * 44
          if (phase === 0 || phase === 1) {
            r = Math.min(255, r + amt * 0.42)
            g = Math.max(0, g - amt * 0.36)
            bl = Math.min(255, bl + amt * 1.15)
          } else {
            r = Math.max(0, r - amt * 0.3)
            g = Math.min(255, g + amt * 0.55)
            bl = Math.min(255, bl + amt * 0.85)
          }
        }
        if (b > 0.03) {
          bl = Math.min(255, bl + b * 42)
          r = Math.min(255, r + b * 14)
        }
        out[p] = r
        out[p + 1] = g
        out[p + 2] = bl
        out[p + 3] = 255
      } else {
        let r = 7
        let g = 6
        let bl = 10
        if (hv > 0) {
          const hi = hv * 3
          r = LUT_IRON[hi]
          g = LUT_IRON[hi + 1]
          bl = LUT_IRON[hi + 2]
        }
        if (lv > 0) {
          const li = Math.min(255, lv) * 3
          const a = Math.min(1, 0.45 + (lv / 255) * 0.55)
          r = (r * (1 - a) + LUT_THERM_INK[li] * a) | 0
          g = (g * (1 - a) + LUT_THERM_INK[li + 1] * a) | 0
          bl = (bl * (1 - a) + LUT_THERM_INK[li + 2] * a) | 0
        }
        if (b > 0.02) {
          r = Math.min(255, r + b * 64)
          g = Math.min(255, g + b * 44)
          bl = Math.min(255, bl + b * 16)
        }
        out[p] = r
        out[p + 1] = g
        out[p + 2] = bl
        out[p + 3] = 255
      }
    }
  }
  ctx.putImageData(imgData, 0, 0)
}

export function normHeat(count: number, trackMax: number) {
  if (!count) return 0
  return Math.min(1, Math.log1p(count) / Math.log1p(Math.max(6, trackMax * 0.55)))
}

export function samplePolyline(pts: readonly (readonly [number, number])[], u: number) {
  const segLens: number[] = []
  let total = 0
  for (let i = 0; i < pts.length - 1; i++) {
    const len = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])
    segLens.push(len)
    total += len
  }
  if (total <= 0.001) return pts[0]
  let dist = Math.max(0, Math.min(1, u)) * total
  for (let i = 0; i < segLens.length; i++) {
    if (dist <= segLens[i] || i === segLens.length - 1) {
      const f = segLens[i] > 0 ? dist / segLens[i] : 0
      return [
        pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f,
        pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f,
      ] as const
    }
    dist -= segLens[i]
  }
  return pts[pts.length - 1]
}
