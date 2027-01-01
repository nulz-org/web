interface QrVersionSpec {
  version: number
  size: number
  alignment: readonly number[]
  blocks: number
  dataPerBlock: number
  ecPerBlock: number
}

// ISO/IEC 18004 Level M (15% error correction), Versions 1-6 (byte mode up to 106 bytes).
const LEVEL_M_SPECS: readonly QrVersionSpec[] = [
  { version: 1, size: 21, alignment: [], blocks: 1, dataPerBlock: 16, ecPerBlock: 10 },
  { version: 2, size: 25, alignment: [6, 18], blocks: 1, dataPerBlock: 28, ecPerBlock: 16 },
  { version: 3, size: 29, alignment: [6, 22], blocks: 1, dataPerBlock: 44, ecPerBlock: 26 },
  { version: 4, size: 33, alignment: [6, 26], blocks: 2, dataPerBlock: 32, ecPerBlock: 18 },
  { version: 5, size: 37, alignment: [6, 30], blocks: 2, dataPerBlock: 43, ecPerBlock: 24 },
  { version: 6, size: 41, alignment: [6, 34], blocks: 4, dataPerBlock: 27, ecPerBlock: 16 },
]

// Format bits for ECC level M (00) + mask 0..7, pre-masked with 0x5412 per ISO/IEC 18004 Annex C.
const FORMAT_BITS_M: readonly number[] = [
  0x5412, 0x5125, 0x5e7c, 0x5b4b, 0x45f9, 0x40ce, 0x4f97, 0x4aa0,
]

function gfMul(a: number, b: number): number {
  let result = 0
  let x = a
  let y = b
  for (let i = 0; i < 8; i++) {
    if (y & 1) result ^= x
    const hi = x & 0x80
    x = (x << 1) & 0xff
    if (hi) x ^= 0x1d
    y >>= 1
  }
  return result
}

function rsGenerator(degree: number): number[] {
  let poly = [1]
  let root = 1
  for (let i = 0; i < degree; i++) {
    const next = new Array<number>(poly.length + 1).fill(0)
    for (let j = 0; j < poly.length; j++) {
      next[j]! ^= poly[j]!
      next[j + 1]! ^= gfMul(poly[j]!, root)
    }
    poly = next
    root = gfMul(root, 2)
  }
  return poly
}

function rsComputeEc(data: readonly number[], ecCount: number): number[] {
  const gen = rsGenerator(ecCount)
  const rem = new Array<number>(ecCount).fill(0)
  for (const byte of data) {
    const factor = byte ^ rem[0]!
    rem.shift()
    rem.push(0)
    if (factor !== 0) {
      for (let i = 0; i < ecCount; i++) {
        rem[i]! ^= gfMul(gen[i + 1]!, factor)
      }
    }
  }
  return rem
}

function encodeCodewords(payload: Uint8Array, spec: QrVersionSpec): number[] {
  const totalData = spec.blocks * spec.dataPerBlock
  const bits: number[] = []
  const pushBits = (value: number, width: number) => {
    for (let i = width - 1; i >= 0; i--) bits.push((value >> i) & 1)
  }

  // Byte mode (0100) + 8-bit character count (valid for versions 1-9).
  pushBits(0b0100, 4)
  pushBits(payload.length, 8)
  for (const byte of payload) pushBits(byte, 8)

  const maxBits = totalData * 8
  const terminator = Math.min(4, maxBits - bits.length)
  for (let i = 0; i < terminator; i++) bits.push(0)
  while (bits.length % 8 !== 0) bits.push(0)

  const dataBytes: number[] = []
  for (let i = 0; i < bits.length; i += 8) {
    let byte = 0
    for (let j = 0; j < 8; j++) byte = (byte << 1) | bits[i + j]!
    dataBytes.push(byte)
  }

  const pads = [0xec, 0x11]
  let padIdx = 0
  while (dataBytes.length < totalData) {
    dataBytes.push(pads[padIdx % 2]!)
    padIdx++
  }

  const dataBlocks: number[][] = []
  const ecBlocks: number[][] = []
  for (let b = 0; b < spec.blocks; b++) {
    const slice = dataBytes.slice(b * spec.dataPerBlock, (b + 1) * spec.dataPerBlock)
    dataBlocks.push(slice)
    ecBlocks.push(rsComputeEc(slice, spec.ecPerBlock))
  }

  const interleaved: number[] = []
  for (let i = 0; i < spec.dataPerBlock; i++) {
    for (let b = 0; b < spec.blocks; b++) interleaved.push(dataBlocks[b]![i]!)
  }
  for (let i = 0; i < spec.ecPerBlock; i++) {
    for (let b = 0; b < spec.blocks; b++) interleaved.push(ecBlocks[b]![i]!)
  }
  return interleaved
}

function maskBit(mask: number, row: number, col: number): boolean {
  switch (mask) {
    case 0:
      return (row + col) % 2 === 0
    case 1:
      return row % 2 === 0
    case 2:
      return col % 3 === 0
    case 3:
      return (row + col) % 3 === 0
    case 4:
      return (Math.floor(row / 2) + Math.floor(col / 3)) % 2 === 0
    case 5:
      return ((row * col) % 2) + ((row * col) % 3) === 0
    case 6:
      return (((row * col) % 2) + ((row * col) % 3)) % 2 === 0
    default:
      return (((row + col) % 2) + ((row * col) % 3)) % 2 === 0
  }
}

function penaltyScore(modules: boolean[][]): number {
  const n = modules.length
  let score = 0

  // Rule 1: adjacent modules in row/column with same color.
  for (let y = 0; y < n; y++) {
    let runColor = modules[y]![0]!
    let runLen = 1
    for (let x = 1; x < n; x++) {
      if (modules[y]![x]! === runColor) {
        runLen++
      } else {
        if (runLen >= 5) score += 3 + (runLen - 5)
        runColor = modules[y]![x]!
        runLen = 1
      }
    }
    if (runLen >= 5) score += 3 + (runLen - 5)
  }
  for (let x = 0; x < n; x++) {
    let runColor = modules[0]![x]!
    let runLen = 1
    for (let y = 1; y < n; y++) {
      if (modules[y]![x]! === runColor) {
        runLen++
      } else {
        if (runLen >= 5) score += 3 + (runLen - 5)
        runColor = modules[y]![x]!
        runLen = 1
      }
    }
    if (runLen >= 5) score += 3 + (runLen - 5)
  }

  // Rule 2: 2x2 blocks of same color.
  for (let y = 0; y < n - 1; y++) {
    for (let x = 0; x < n - 1; x++) {
      const c = modules[y]![x]!
      if (c === modules[y]![x + 1]! && c === modules[y + 1]![x]! && c === modules[y + 1]![x + 1]!) {
        score += 3
      }
    }
  }

  // Rule 4: balance of dark vs light modules.
  let dark = 0
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (modules[y]![x]!) dark++
    }
  }
  const ratio = (dark * 100) / (n * n)
  score += Math.floor(Math.abs(ratio - 50) / 5) * 10
  return score
}

export interface QrMatrix {
  size: number
  modules: boolean[][]
}

export function encodeQr(text: string): QrMatrix {
  const payload = new TextEncoder().encode(text)
  const spec = LEVEL_M_SPECS.find(s => payload.length <= s.blocks * s.dataPerBlock - 2)
  if (!spec) throw new Error(`QR payload too long: ${payload.length} bytes`)

  const n = spec.size
  const isFunction = Array.from({ length: n }, () => new Array<boolean>(n).fill(false))
  const base = Array.from({ length: n }, () => new Array<boolean>(n).fill(false))

  const setFn = (y: number, x: number, dark: boolean) => {
    if (y < 0 || y >= n || x < 0 || x >= n) return
    base[y]![x] = dark
    isFunction[y]![x] = true
  }

  const drawFinder = (cy: number, cx: number) => {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const dist = Math.max(Math.abs(dx), Math.abs(dy))
        const dark = dist !== 2 && dist !== 4
        setFn(cy + dy, cx + dx, dark)
      }
    }
  }

  drawFinder(3, 3)
  drawFinder(3, n - 4)
  drawFinder(n - 4, 3)

  for (let i = 0; i < n; i++) {
    if (!isFunction[6]![i]) setFn(6, i, i % 2 === 0)
    if (!isFunction[i]![6]) setFn(i, 6, i % 2 === 0)
  }

  for (const cy of spec.alignment) {
    for (const cx of spec.alignment) {
      if ((cy === 6 && cx === 6) || (cy === 6 && cx === n - 7) || (cy === n - 7 && cx === 6)) {
        continue
      }
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const dist = Math.max(Math.abs(dx), Math.abs(dy))
          setFn(cy + dy, cx + dx, dist !== 1)
        }
      }
    }
  }

  // Reserve format info cells and set dark module.
  for (let i = 0; i <= 8; i++) {
    if (!isFunction[8]![i]) setFn(8, i, false)
    if (!isFunction[i]![8]) setFn(i, 8, false)
  }
  for (let i = 0; i < 8; i++) {
    setFn(8, n - 1 - i, false)
    setFn(n - 1 - i, 8, false)
  }
  setFn(n - 8, 8, true)

  const codewords = encodeCodewords(payload, spec)
  const bitStream: boolean[] = []
  for (const cw of codewords) {
    for (let i = 7; i >= 0; i--) bitStream.push(((cw >> i) & 1) === 1)
  }

  // Place data bits in upward/downward 2-column zig-zag.
  let bitIdx = 0
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    const upward = ((right + 1) & 2) === 0
    for (let step = 0; step < n; step++) {
      const y = upward ? n - 1 - step : step
      for (let colOffset = 0; colOffset < 2; colOffset++) {
        const x = right - colOffset
        if (!isFunction[y]![x]) {
          base[y]![x] = bitIdx < bitStream.length ? bitStream[bitIdx++]! : false
        }
      }
    }
  }

  const applyFormat = (grid: boolean[][], mask: number) => {
    const bits = FORMAT_BITS_M[mask]!
    // First copy around top-left finder.
    for (let i = 0; i <= 5; i++) grid[8]![i] = ((bits >> (14 - i)) & 1) === 1
    grid[8]![7] = ((bits >> 8) & 1) === 1
    grid[8]![8] = ((bits >> 7) & 1) === 1
    grid[7]![8] = ((bits >> 6) & 1) === 1
    for (let i = 0; i <= 5; i++) grid[5 - i]![8] = ((bits >> (5 - i)) & 1) === 1
    // Second copy along bottom-left and top-right.
    for (let i = 0; i < 7; i++) grid[n - 1 - i]![8] = ((bits >> (14 - i)) & 1) === 1
    for (let i = 0; i < 8; i++) grid[8]![n - 8 + i] = ((bits >> (7 - i)) & 1) === 1
  }

  let bestGrid = base
  let bestPenalty = Number.POSITIVE_INFINITY
  for (let mask = 0; mask < 8; mask++) {
    const candidate = base.map((row, y) =>
      row.map((val, x) => (isFunction[y]![x] ? val : val !== maskBit(mask, y, x))),
    )
    applyFormat(candidate, mask)
    const p = penaltyScore(candidate)
    if (p < bestPenalty) {
      bestPenalty = p
      bestGrid = candidate
    }
  }

  return { size: n, modules: bestGrid }
}

export function qrSvgPath(text: string): { size: number; path: string } {
  const { size, modules } = encodeQr(text)
  const commands: string[] = []
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (modules[y]![x]) commands.push(`M${x} ${y}h1v1h-1z`)
    }
  }
  return { size, path: commands.join('') }
}
