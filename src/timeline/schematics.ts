import type { MilestoneDef, TrackDef, TrackId } from './data'
import { timelineData } from './data'
import type { PixelSurface } from './surface'

export interface StationMeta {
  idx: number
  key: string
  leftY: number
  rightY: number
  day: number
  event: MilestoneDef | null
  viz: string
  trackIdx: number
}

const TRACK_MAP: Record<TrackId, TrackDef> = Object.fromEntries(
  timelineData.tracks.map(t => [t.id, t]),
) as Record<TrackId, TrackDef>

export function drawStationSchematic(
  s: PixelSurface,
  x0: number,
  y0: number,
  w: number,
  h: number,
  st: StationMeta,
  tSec: number,
  focus: number,
) {
  const viz = st.viz
  const e = st.event
  const sc = (v: number) => Math.max(14, Math.round(v * focus))
  const hot = focus > 0.78

  s.clearRect(x0, y0, w, h, true)
  s.brackets(x0, y0, w, h, 7, sc(235))
  s.hline(x0 + 2, x0 + w - 3, y0 + 13, sc(68))

  const ix = x0 + 6
  const iy = y0 + 16
  const iw = w - 12
  const ih = h - 20

  const totalTokensB = (timelineData.totals.tokensTotal / 1e9).toFixed(1)
  const peakTokM = Math.max(1, timelineData.totals.peakDayTokensB * 1000)
  const wideHdrL = e
    ? `SIG ${String(st.idx).padStart(2, '0')} // ${TRACK_MAP[e.track].code}`
    : st.key === 'intro'
      ? 'SIG 00 // CARRIER BOOT'
      : `SIG ${String(st.idx).padStart(2, '0')} // LIVE ECOSYSTEM`
  const shortHdrL = e
    ? wideHdrL
    : st.key === 'intro'
      ? 'SIG 00 // BOOT'
      : `SIG ${String(st.idx).padStart(2, '0')} // ECOSYSTEM`
  const hdrR = e
    ? `${e.date} ${e.kind}`
    : st.key === 'intro'
      ? `${timelineData.days}D · ${totalTokensB}B TOK`
      : `${timelineData.end} ALL`
  const hdrL = s.textWidth(wideHdrL) + s.textWidth(hdrR) + 8 <= iw ? wideHdrL : shortHdrL
  s.text(x0 + 6, y0 + 4, hdrL, sc(245))
  s.text(x0 + w - s.textWidth(hdrR) - 6, y0 + 4, hdrR, sc(170))

  const fitText = (wide: string, narrow: string, maxW = iw - 4) =>
    s.textWidth(wide) <= maxW ? wide : narrow
  const footText = (wide: string, narrow: string, v: number) =>
    s.text(ix + 2, iy + ih - 8, fitText(wide, narrow), sc(v))

  if (viz === 'intro-boot') {
    for (let g = 1; g < 4; g++) s.hline(ix, ix + iw - 1, iy + (((ih * g) / 4) | 0), sc(24), 3)
    for (let g = 1; g < 8; g++) s.vline(ix + (((iw * g) / 8) | 0), iy, iy + ih - 1, sc(24), 3)
    const midY = iy + (ih >> 1)
    let prevY = midY
    for (let px = 0; px < iw; px++) {
      const u = px / iw
      const env = Math.sin(u * Math.PI)
      const y1 = Math.sin(u * 22 - tSec * 3.0) * 15 * env + Math.sin(u * 56 + tSec * 4.8) * 5 * env
      const py = (midY + y1) | 0
      if (Math.abs(y1) > 4) {
        s.heatRect(
          ix + px,
          Math.min(py, midY),
          2,
          Math.abs(py - midY),
          Math.min(1, Math.abs(y1) / 18) * focus,
        )
      }
      if (px > 0) s.line(ix + px - 1, prevY, ix + px, py, sc(245))
      prevY = py
    }
    const scanX = ix + (((tSec * 64) % iw) | 0)
    s.vline(scanX, iy + 2, iy + ih - 3, sc(175), 2)
    s.diamond(scanX, midY, 4, sc(255), true)
    s.pill(ix + 3, iy + 1, 'CARRIER LOCK · SH7058', sc(235), false)
    s.text(
      ix + 3,
      iy + ih - 8,
      `${timelineData.totals.commits.toLocaleString('en-US')} COMMITS · ${totalTokensB}B TOK · ${timelineData.tracks.length} CH`,
      sc(165),
    )
  } else if (viz === 'boot-root') {
    const cols = 16
    const rows = 4
    const mapW = Math.floor(iw * 0.63)
    const cw = Math.floor(mapW / cols)
    const ch = 11
    const total = cols * rows
    const curCell = Math.floor((tSec * 14) % total)
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c
        const bx = ix + c * cw
        const by = iy + 3 + r * (ch + 3)
        if (idx < curCell) {
          s.heatRect(bx + 1, by + 1, cw - 3, ch - 2, (0.5 + ((idx * 7) % 5) * 0.09) * focus)
          s.strokeRect(bx, by, cw - 1, ch, sc(130))
        } else if (idx === curCell) {
          s.fillRect(bx, by, cw - 1, ch, sc(255))
        } else if (idx === (curCell + 1) % total) {
          s.hatchedRect(bx, by, cw - 1, ch, sc(175), 4, 2)
        } else {
          s.strokeRect(bx, by, cw - 1, ch, sc(44))
        }
      }
    }
    const rx = ix + mapW + 8
    const rw = iw - mapW - 8
    const addr = (curCell * 0x4000).toString(16).toUpperCase().padStart(6, '0')
    const pct = Math.round(((curCell + 1) / total) * 100)
    s.text(rx, iy + 2, 'SH7058 1MB', sc(245))
    s.text(rx, iy + 13, `0X${addr}`, sc(195))
    s.text(rx, iy + 24, 'RAW IMAGE', sc(165))
    s.text(rx, iy + 35, 'HEX PARSE', sc(185))
    s.strokeRect(rx, iy + 47, rw - 2, 7, sc(105))
    s.fillRect(rx + 2, iy + 49, Math.round(((rw - 6) * pct) / 100), 3, sc(245))
    s.text(rx, iy + ih - 8, `VERIFY ${String(pct).padStart(3, ' ')}%`, sc(190))
  } else if (viz === 'boot-flash') {
    // Single-bit developer immobilizer: ROM[0x8725].bit0 -> 0 -> POPCR -> 6-cyl ignition fire
    const bitCellW = Math.min(18, Math.floor((iw - 80) / 8))
    const regW = bitCellW * 8
    const flipped = Math.floor(tSec * 1.1) % 2 === 1
    s.text(ix, iy, 'ROM[0X8725]', sc(240))
    s.text(ix + regW - 53, iy, flipped ? 'BIT0 = 0' : 'BIT0 = 1', sc(flipped ? 255 : 175))
    const bits = [0, 1, 0, 0, 1, 0, 1, flipped ? 0 : 1]
    const regY = iy + 10
    for (let b = 0; b < 8; b++) {
      const bx = ix + b * bitCellW
      const isB0 = b === 7
      s.strokeRect(bx, regY, bitCellW - 1, 14, sc(isB0 ? 255 : 105))
      if (isB0) s.heatRect(bx + 1, regY + 1, bitCellW - 3, 12, (flipped ? 0.85 : 0.35) * focus)
      const val = String(bits[b])
      s.text(bx + ((bitCellW - 6) >> 1), regY + 4, val, sc(isB0 ? 255 : 175))
    }
    // Data-flow wire from bit 0 down and right to POPCR -> IGN driver
    const b0Cx = ix + 7 * bitCellW + (bitCellW >> 1)
    const rx = ix + regW + 8
    const rw = iw - regW - 8
    const wireY = iy + 36
    s.vline(b0Cx, regY + 14, wireY, sc(flipped ? 245 : 120))
    s.hline(b0Cx, rx - 1, wireY, sc(flipped ? 245 : 120))
    if (flipped) {
      const pu = (tSec * 3.4) % 1
      const segA = wireY - (regY + 14)
      const segB = rx - 1 - b0Cx
      const d = pu * (segA + segB)
      const px = d < segA ? b0Cx : Math.round(b0Cx + (d - segA))
      const py = d < segA ? Math.round(regY + 14 + d) : wireY
      s.fillRect(px - 1, py - 1, 3, 3, sc(255))
    }
    // Lower left: 6-cyl ignition spark trace waking up when bit0 === 0
    const spW = Math.max(54, b0Cx - ix - 8)
    s.strokeRect(ix, iy + 29, spW, 21, sc(flipped ? 195 : 85))
    s.text(ix + 3, iy + 32, flipped ? 'IGN FIRE OK' : 'NATS HOLD', sc(flipped ? 255 : 140))
    const baseY = iy + 46
    for (let px = 3; px < spW - 3; px++) {
      const ph = (px + Math.floor(tSec * 40)) % 18
      const spike = flipped && ph < 3 ? (ph === 1 ? 6 : 3) : 0
      s.vline(ix + px, baseY - spike, baseY, sc(spike ? 255 : 95))
    }
    // Right: POPCR gate + crank status box
    s.strokeRect(rx, iy + 2, rw - 1, 22, sc(flipped ? 245 : 125))
    if (flipped) s.heatRect(rx + 1, iy + 3, rw - 3, 20, 0.42 * focus)
    s.text(rx + 4, iy + 5, 'POPCR GATE', sc(250))
    s.text(rx + 4, iy + 14, flipped ? 'UNLOCKED' : 'BLOCKED', sc(flipped ? 255 : 155))
    s.strokeRect(rx, iy + 28, rw - 1, 22, sc(flipped ? 255 : 110))
    if (flipped) s.heatRect(rx + 1, iy + 29, rw - 3, 20, 0.44 * focus)
    s.text(rx + 4, iy + 31, 'JK08A BENCH', sc(215))
    s.text(rx + 4, iy + 40, flipped ? 'CRANK FIRE' : '5-SITE FAIL', sc(flipped ? 255 : 150))
    footText(
      'JK08A BENCH FLASH · 1-BIT DEV IMMO -> CRANK',
      'JK08A FLASH · 1-BIT IMMO -> CRANK',
      170,
    )
  } else if (viz === 'boot-recover') {
    // SH-2E BRA delay-slot MOV.L @(PC) trap (AFAC D304) + 3 bricked ECUs (skulls) + 250 Hz Arduino WDT rig
    const lw = Math.floor((iw - 6) * 0.54)
    const rx = ix + lw + 6
    const rw = iw - lw - 6
    const cycle = tSec % 5.0
    const recIdx = cycle < 2.2 ? 0 : cycle < 3.1 ? 1 : cycle < 4.0 ? 2 : 3
    const trapFlash = recIdx === 0 && Math.floor(tSec * 4.0) % 2 === 0

    // Left top: SH-2E pipeline trap
    s.strokeRect(ix, iy, lw, 25, sc(165))
    s.text(ix + 4, iy + 2, 'BRA +N', sc(200))
    s.text(ix + lw - 27, iy + 2, 'AFAC', sc(160))
    s.strokeRect(ix + 3, iy + 11, lw - 6, 11, sc(trapFlash ? 255 : 175))
    s.heatRect(ix + 4, iy + 12, lw - 8, 9, (trapFlash ? 0.48 : 0.28) * focus)
    s.text(ix + 6, iy + 13, fitText('MOV.L (PC) D304', 'MOV.L D304', lw - 12), sc(255))

    // Left bottom: 3 ECU slots (skull & crossbones while bricked -> checkmark + OK when WDT recovers)
    const SKULL_19X11 = [
      '22.....11111.....22',
      '222..111111111..222',
      '..2.11111111111.2..',
      '....11___1___11....',
      '....11___1___11....',
      '....11111_11111....',
      '.....111111111.....',
      '...2..1111111..2...',
      '..2...1_1_1_1...2..',
      '222...1_1_1_1...222',
      '22...............22',
    ]
    const ecuW = Math.floor((lw - 4) / 3)
    for (let i = 0; i < 3; i++) {
      const ex = ix + i * (ecuW + 2)
      const ok = i < recIdx
      const cx = ex + (ecuW >> 1)
      // Fault tap from MOV.L trap into each ECU
      s.vline(cx, iy + 25, iy + 26, sc(ok ? 90 : trapFlash ? 255 : 165))
      s.strokeRect(ex, iy + 27, ecuW, 25, sc(ok ? 245 : trapFlash ? 235 : 155))
      if (!ok) {
        s.heatRect(ex + 1, iy + 28, ecuW - 2, 23, (trapFlash ? 0.44 : 0.34) * focus)
      }
      const lbl = `ECU${i + 1}`
      s.text(ex + Math.floor((ecuW - s.textWidth(lbl)) / 2), iy + 29, lbl, sc(ok ? 250 : 230))
      if (ok) {
        // Pixel checkmark (7x7) + OK
        const gx = ex + Math.floor((ecuW - 21) / 2)
        const gy = iy + 40
        s.line(gx, gy + 3, gx + 2, gy + 5, sc(255))
        s.line(gx + 2, gy + 5, gx + 6, gy + 1, sc(255))
        s.text(gx + 9, gy, 'OK', sc(255))
      } else {
        const sx = ex + Math.floor((ecuW - 19) / 2)
        const sy = iy + 38
        for (let r = 0; r < SKULL_19X11.length; r++) {
          const row = SKULL_19X11[r]
          for (let c = 0; c < row.length; c++) {
            const ch = row[c]
            if (ch === '1') s.set(sx + c, sy + r, sc(255))
            else if (ch === '2') s.set(sx + c, sy + r, sc(175))
            else if (ch === '_') s.clearRect(sx + c, sy + r, 1, 1, true)
          }
        }
      }
    }

    // Right top: 250 Hz Arduino WDT square wave
    s.strokeRect(rx, iy, rw - 1, 27, sc(175))
    s.text(rx + 4, iy + 3, fitText('ARDUINO WDT 250HZ', 'WDT 250HZ', rw - 8), sc(245))
    const wYHi = iy + 13
    const wYLo = iy + 23
    const waveW = rw - 7
    let prevHi = false
    for (let px = 0; px < waveW; px++) {
      const hi = (px + Math.floor(tSec * 36)) % 14 < 7
      s.set(rx + 3 + px, hi ? wYHi : wYLo, sc(hi ? 255 : 145))
      if (px > 0 && hi !== prevHi) s.vline(rx + 3 + px, wYHi, wYLo, sc(220))
      prevHi = hi
    }
    // WDT recovery link bridge toward ECU row during recovery phase
    if (recIdx > 0) {
      s.hline(ix + lw, rx - 1, iy + 39, sc(240))
      s.set(ix + lw + 2, iy + 38, sc(220))
      s.set(ix + lw + 2, iy + 40, sc(220))
    }

    // Right bottom: GDB 16.3 + 5 patches
    s.strokeRect(rx, iy + 30, rw - 1, 22, sc(200))
    s.text(rx + 4, iy + 33, 'GDB 16.3 +5P', sc(250))
    s.text(rx + 4, iy + 43, 'SH-ELF-RUN', sc(195))
    footText(
      '3 BRICKS SAVED · ARDUINO 250HZ WDT · GDB16 +5P',
      '3 BRICKS · 250HZ WDT · GDB16 +5P',
      170,
    )
  } else if (viz === 'boot-jk00d') {
    // Clean-room NERS Feistel flasher + intentional SH7059 brick abort at 0x008400 -> 12,028-block recovery
    const lw = Math.min(106, Math.floor((iw - 6) * 0.43))
    const rx = ix + lw + 6
    const rw = iw - lw - 6

    // Left: NERS Feistel cipher round schematic
    s.strokeRect(ix, iy, lw, 50, sc(175))
    s.text(ix + 4, iy + 3, fitText('NERS FEISTEL', 'FEISTEL', lw - 8), sc(245))
    const lx0 = ix + 10
    const rx0 = ix + lw - 24
    const fX = ix + (lw >> 1) - 10
    s.strokeRect(lx0, iy + 13, 14, 9, sc(215))
    s.text(lx0 + 2, iy + 14, 'L0', sc(235))
    s.strokeRect(rx0, iy + 13, 14, 9, sc(215))
    s.text(rx0 + 2, iy + 14, 'R0', sc(235))
    s.strokeRect(fX, iy + 25, 22, 9, sc(250))
    s.heatRect(fX + 1, iy + 26, 20, 7, 0.38 * focus)
    s.text(fX + 3, iy + 26, 'F()', sc(255))
    // Feistel crossover lines
    s.line(lx0 + 7, iy + 22, rx0 + 7, iy + 38, sc(165))
    s.line(rx0 + 7, iy + 22, lx0 + 7, iy + 38, sc(235))
    const fp = (tSec * 2.2) % 1
    s.circle(
      Math.round(rx0 + 7 + (lx0 - rx0) * fp),
      Math.round(iy + 22 + 16 * fp),
      2,
      sc(255),
      true,
    )
    s.strokeRect(lx0, iy + 38, 14, 9, sc(235))
    s.text(lx0 + 2, iy + 39, 'L1', sc(250))
    s.strokeRect(rx0, iy + 38, 14, 9, sc(235))
    s.text(rx0 + 2, iy + 39, 'R1', sc(250))

    // Right top: Intentional mid-write abort at 0x008400 (fail-closed)
    s.text(rx, iy + 1, 'ABORT 0X008400', sc(245))
    const barW = rw - 2
    const abortX = rx + Math.floor(barW * 0.34)
    s.strokeRect(rx, iy + 11, barW, 9, sc(115))
    s.fillRect(rx + 2, iy + 13, Math.max(4, abortX - rx - 3), 5, sc(195))
    s.vline(abortX, iy + 10, iy + 20, sc(255))
    s.hatchedRect(abortX + 2, iy + 13, rx + barW - abortX - 4, 5, sc(95), 4, 1)
    s.text(rx, iy + 23, fitText('NORM WRITE: REFUSED', 'NORM: REFUSED', rw), sc(165))

    // Right bottom: Clean recovery across 12,028 blocks
    const prog = (tSec * 0.38) % 1
    const blks = Math.min(12028, Math.round(prog * 12028))
    s.text(rx, iy + 33, `REC ${String(blks).padStart(5, ' ')}/12028`, sc(255))
    s.strokeRect(rx, iy + 42, barW, 8, sc(140))
    const fw = Math.round((barW - 4) * prog)
    if (fw > 0) {
      s.heatRect(rx + 2, iy + 44, fw, 4, 0.82 * focus)
      s.fillRect(rx + 2, iy + 44, fw, 4, sc(250))
    }
    footText(
      'SH7059 BRICK TEST · ABORT 0X8400 -> 12,028 BLK OK',
      'SH7059 · ABORT 0X8400 -> 12028 BLK',
      170,
    )
  } else if (viz === 'mfd-unlock') {
    // 16-bit x86 MBR step-tracer + ATA Security sector unlock!
    const traceW = Math.floor(iw * 0.58)
    s.strokeRect(ix, iy, traceW, ih - 12, sc(90))
    const rows = ['T0050 0070:1299', 'T0051 0070:129C', 'T0052 0070:129F', 'T0053 0070:12A2']
    const actR = Math.floor(tSec * 2.4) % rows.length
    for (let r = 0; r < rows.length; r++) {
      const ry = iy + 4 + r * 12
      if (r === actR) {
        s.fillRect(ix + 2, ry - 1, traceW - 4, 10, sc(235))
        s.text(ix + 5, ry, rows[r], 0, true)
      } else {
        s.text(ix + 5, ry, rows[r], sc(r === 3 ? 225 : 135))
      }
    }
    const rx = ix + traceW + 8
    const rw = iw - traceW - 8
    s.text(rx, iy + 2, 'X86 MBR 446B', sc(245))
    s.text(rx, iy + 14, 'PATA 44-PIN', sc(175))
    s.text(rx, iy + 26, 'ATA UNLOCK', sc(215))
    const unlocked = Math.floor(tSec * 1.2) % 2 === 0
    s.strokeRect(rx, iy + 38, rw - 2, 13, sc(unlocked ? 255 : 120))
    if (unlocked) s.heatRect(rx + 1, iy + 39, rw - 4, 11, 0.72 * focus)
    s.text(rx + 4, iy + 41, unlocked ? 'HDD UNLOCK' : 'STEP #0083', sc(250))
    s.text(ix + 2, iy + ih - 8, 'THINKPAD 365ED -> 08IT APP.BIN DUMP', sc(165))
  } else if (viz === 'sh4-qemu') {
    // Dual-CPU Renesas SH7770 <-> NEC V850ES + 31-slot AFCAN0 meter!
    const b1W = Math.min(82, Math.floor(iw * 0.31))
    const gap1 = Math.max(12, Math.min(32, Math.floor(iw * 0.1)))
    const b2W = Math.min(74, Math.floor(iw * 0.28))
    const compactCpu = b1W < 76
    s.strokeRect(ix, iy + 2, b1W, 42, sc(215))
    s.text(ix + 5, iy + 7, compactCpu ? 'SH7770' : 'SH7770 SH4', sc(250))
    s.text(ix + 5, iy + 19, 'VXWORKS', sc(170))
    s.text(ix + 5, iy + 31, compactCpu ? '57.9K FN' : '57,892 FNS', sc(200))

    const mx = ix + b1W + gap1
    s.strokeRect(mx, iy + 2, b2W, 42, sc(175))
    s.text(mx + 4, iy + 7, compactCpu ? 'V850ES' : 'NEC V850ES', sc(240))
    s.text(mx + 4, iy + 19, compactCpu ? '32MHZ SUB' : '32 MHZ SUB', sc(165))
    s.text(mx + 4, iy + 31, fitText('31 RX SLOTS', '31 SLOTS', b2W - 6), sc(195))

    // UART 230.4k bridge
    s.hline(ix + b1W, mx, iy + 18, sc(175))
    s.hline(ix + b1W, mx, iy + 28, sc(110), 2)
    const ux = ix + b1W + 2 + (((tSec * 28) % Math.max(4, gap1 - 5)) | 0)
    s.fillRect(ux, iy + 16, 3, 4, sc(255))

    // Right: 31-slot AFCAN0 matrix
    const rx = mx + b2W + 6
    const rw = Math.max(48, iw - (rx - ix))
    s.text(rx, iy + 2, fitText('AFCAN0 31', 'AFCAN 31', rw), sc(235))
    const cellStep = Math.max(6, Math.min(9, Math.floor(rw / 8)))
    const cellW = Math.max(4, cellStep - 2)
    for (let i = 0; i < 32; i++) {
      const cx = rx + (i % 8) * cellStep
      const cy = iy + 13 + Math.floor(i / 8) * 8
      const occ = i < 21
      const custom = i >= 21 && i < 31 && i - 21 <= Math.floor((tSec * 4) % 10)
      if (i === 31) s.fillRect(cx, cy, cellW, 6, sc(255))
      else if (custom) s.heatRect(cx, cy, cellW, 6, 0.85 * focus)
      else if (occ) s.fillRect(cx, cy, cellW, 6, sc(125))
      else s.strokeRect(cx, cy, cellW, 6, sc(55))
    }
    footText('QEMU SH7751R · 1.37M XREFS · XANAVI>', 'QEMU SH4 · 1.37M XREFS · XANAVI>', 165)
  } else if (viz === 'ai-factory') {
    // Real agentsview daily token histogram + 3-family model mix bars!
    const histW = Math.floor(iw * 0.62)
    const histH = ih - 14
    s.strokeRect(ix, iy, histW, histH, sc(78))
    const bins = 42
    const bw = Math.max(2, Math.floor((histW - 6) / bins))
    const sweep = Math.floor((tSec * 12) % bins)
    for (let b = 0; b < bins; b++) {
      const d0 = Math.floor((b / bins) * timelineData.days)
      const d1 = Math.min(timelineData.days, Math.floor(((b + 1) / bins) * timelineData.days) + 1)
      let peakM = 0
      for (let d = d0; d < d1; d++) peakM = Math.max(peakM, timelineData.dailyTokM[d] ?? 0)
      const bh = Math.max(1, Math.min(histH - 4, Math.round((peakM / peakTokM) * (histH - 4))))
      const bx = ix + 3 + b * bw
      const by = iy + histH - 2 - bh
      if (b === sweep) {
        s.fillRect(bx, by, bw - 1, bh, sc(255))
      } else {
        s.heatRect(bx, by, bw - 1, bh, Math.min(1, peakM / (peakTokM * 0.72)) * focus)
        s.vline(bx, by, iy + histH - 2, sc(90 + Math.min(155, (peakM / (peakTokM * 0.75)) * 155)))
      }
    }
    const rx = ix + histW + 7
    const rw = iw - histW - 7
    s.text(rx, iy + 1, `${totalTokensB}B TOK MIX`, sc(245))
    const bars = timelineData.modelMix.map(
      m => [m.short.slice(0, 3), m.sharePct / 100, `${Math.round(m.sharePct)}%`] as const,
    )
    for (let i = 0; i < bars.length; i++) {
      const by = iy + 14 + i * 13
      s.text(rx, by, bars[i][0], sc(180))
      const bw2 = rw - 42
      s.strokeRect(rx + 21, by, bw2, 7, sc(85))
      s.fillRect(rx + 22, by + 2, Math.round((bw2 - 2) * bars[i][1]), 3, sc(i === 0 ? 250 : 195))
      s.text(rx + rw - 17, by, bars[i][2], sc(160))
    }
    const daysOver1B = timelineData.dailyTokM.filter(m => m >= 1000).length
    footText(
      `5 WORKERS · 40.5K MSGS · ${daysOver1B} DAYS > 1B TOK`,
      `5 WORKERS · 40.5K MSG · ${daysOver1B}D > 1B TOK`,
      170,
    )
  } else if (viz === 'oss-catalyst') {
    // Public nulz-org open-source release + Verify CI + 1,800+ semantic symbols
    const leftW = Math.min(86, Math.floor(iw * 0.3))
    const gap1 = Math.max(10, Math.min(18, Math.floor(iw * 0.06)))
    const midW = Math.min(82, Math.floor(iw * 0.3))
    const compactOss = leftW < 74
    s.strokeRect(ix, iy + 2, leftW, 44, sc(135))
    s.heatRect(ix + 1, iy + 3, leftW - 2, 12, 0.45 * focus)
    s.text(ix + 4, iy + 6, fitText('PRIVATE REPO', 'PRIVATE', leftW - 6), sc(255))
    s.text(ix + 4, iy + 20, compactOss ? 'SH-2E' : 'SH-2E RE', sc(175))
    s.text(ix + 4, iy + 32, 'OPEN SRC', sc(215))

    const mx = ix + leftW + gap1
    s.hline(ix + leftW, mx, iy + 24, sc(220))
    const pu = (tSec * 1.9) % 1
    s.circle(Math.round(ix + leftW + gap1 * pu), iy + 24, 2, sc(255), true)

    s.strokeRect(mx, iy + 2, midW, 44, sc(235))
    s.heatRect(mx + 1, iy + 3, midW - 2, 12, 0.48 * focus)
    s.text(mx + 5, iy + 6, 'NULZ-ORG', sc(255))
    s.text(mx + 5, iy + 20, compactOss ? 'PUBLIC' : 'PUBLIC GIT', sc(210))
    s.text(mx + 5, iy + 32, compactOss ? 'OPEN CI' : 'VERIFY CI', sc(175))

    const rx = mx + midW + 6
    const rw = iw - (rx - ix)
    const renamed = 1520 + Math.floor((Math.sin(tSec * 1.2) + 1) * 0.5 * 310)
    s.text(rx, iy + 3, 'SYMBOLS', sc(235))
    s.text(rx, iy + 15, `${renamed}+ SYM`, sc(250))
    s.strokeRect(rx, iy + 27, rw - 2, 8, sc(110))
    s.fillRect(rx + 2, iy + 29, Math.round(((rw - 6) * renamed) / 1850), 4, sc(245))
    s.text(rx, iy + 39, 'SEMANTIC', sc(175))
    footText('PUBLIC NULZ-ORG · OPEN CI · 1,800+ SYMBOLS', 'NULZ-ORG · OPEN CI · 1,800+ SYM', 170)
  } else if (viz === 'plugin-host') {
    // Neutral zero-plugin core host + LIFO _ScopedOwnership atomic plugin slots
    const coreW = Math.min(94, Math.floor(iw * 0.34))
    const gap = Math.max(10, Math.min(22, Math.floor(iw * 0.06)))
    const compactCore = coreW < 86
    s.strokeRect(ix, iy + 4, coreW, 44, sc(235))
    s.heatRect(ix + 1, iy + 5, coreW - 2, 12, 0.45 * focus)
    s.text(ix + 5, iy + 8, compactCore ? 'CORE HOST' : 'NEUTRAL CORE', sc(255))
    s.text(ix + 5, iy + 22, compactCore ? '0 VENDORS' : '0 VENDOR DEPS', sc(190))
    s.text(ix + 5, iy + 34, compactCore ? 'ZIP GUARD' : 'ZIPBOMB GUARD', sc(165))

    const slots = ['CORE', 'DBC', 'UDS', 'SUB', 'VQ']
    const actP = Math.floor(tSec * 2.1) % slots.length
    const sx0 = ix + coreW + gap
    const sw = Math.floor((iw - (sx0 - ix)) / slots.length)
    s.hline(ix + coreW, sx0, iy + 26, sc(195))
    const pu = (tSec * 2.1) % 1
    s.circle(Math.round(ix + coreW + gap * pu), iy + 26, 2, sc(255), true)
    for (let i = 0; i < slots.length; i++) {
      const px = sx0 + i * sw
      const isH = i === actP
      const boxW = Math.max(18, sw - 2)
      s.strokeRect(px, iy + 6, boxW, 40, sc(isH ? 255 : 135))
      if (isH) s.heatRect(px + 1, iy + 7, boxW - 2, 38, 0.48 * focus)
      const lbl = s.textWidth(slots[i]) + 4 <= boxW ? slots[i] : slots[i].slice(0, 3)
      s.text(px + Math.max(2, (boxW - s.textWidth(lbl)) >> 1), iy + 13, lbl, sc(isH ? 255 : 200))
      const tag = isH ? 'REG' : 'OK'
      s.text(px + Math.max(2, (boxW - s.textWidth(tag)) >> 1), iy + 27, tag, sc(isH ? 250 : 140))
    }
    footText(
      'REGISTER_CORE / UI · LIFO ATOMIC ROLLBACK',
      'REG_CORE / UI · LIFO ATOMIC ROLLBACK',
      170,
    )
  } else if (viz === 'mfd-cp08') {
    // 800x480 Plane 3 CarPlay USB HS scan + 8,815 JDM->EN translation counter
    const scrW = Math.min(112, Math.floor(iw * 0.38))
    const scrH = ih - 12
    s.strokeRect(ix, iy, scrW, scrH, sc(195))
    const scanY = iy + 2 + (((tSec * 36) % (scrH - 6)) | 0)
    s.heatRect(ix + 2, iy + 2, scrW - 4, Math.max(2, scanY - iy - 2), 0.45 * focus)
    s.hline(ix + 2, ix + scrW - 3, scanY, sc(255))
    s.text(ix + 6, iy + 5, 'PLANE 3', sc(245))
    s.text(ix + 6, iy + 17, '800X480', sc(190))
    s.text(ix + 6, iy + 29, 'RGB565 HS', sc(170))
    s.text(ix + 6, iy + 41, '48KHZ PCM', sc(170))

    const rx = ix + scrW + 8
    const rw = iw - scrW - 8
    const count = 8400 + Math.floor((Math.sin(tSec * 0.9) + 1) * 0.5 * 415)
    s.text(rx, iy + 2, 'JDM -> EN ASCII', sc(245))
    s.text(rx, iy + 15, `${count} / 8815 SLOTS`, sc(215))
    s.strokeRect(rx, iy + 27, rw - 2, 8, sc(110))
    s.fillRect(rx + 2, iy + 29, Math.round(((rw - 6) * count) / 8815), 4, sc(250))
    s.text(rx, iy + 42, 'CDC 35S · LDR 1.6S', sc(185))
    footText(
      `PEAK DAY: ${timelineData.totals.peakDayTokensB.toFixed(2)}B TOK · XANAVI> CDC · 7 TARGETS`,
      `PEAK ${timelineData.totals.peakDayTokensB.toFixed(2)}B · XANAVI> CDC · 7 TARGETS`,
      170,
    )
  } else if (viz === 'ram-kernel') {
    // 10 FA Zero-FCCS RAM-kernel speed comparison + 5-layer Live Tuning RAM pool
    s.text(ix + 2, iy + 1, '10 FA ZERO-FCCS RAM KERNEL', sc(245))
    const bars: readonly [string, number, string][] = [
      ['1MB ROM ', 0.96, '29X · 59S'],
      ['4K EEP  ', 0.72, '5.4X · 8.5S'],
      ['LT POOL ', 0.85, iw < 240 ? '16K · 0 P0605' : '16KB · 0 P0605'],
    ]
    const pulse = (Math.sin(tSec * 2.6) + 1) * 0.5
    const bx = ix + 52
    const bw = Math.max(36, iw - 144)
    for (let i = 0; i < bars.length; i++) {
      const by = iy + 14 + i * 14
      s.text(ix + 2, by + 1, bars[i][0], sc(185))
      s.strokeRect(bx, by, bw, 9, sc(95))
      const fill = Math.round((bw - 4) * bars[i][1] * (0.86 + 0.14 * pulse))
      s.heatRect(bx + 2, by + 2, fill, 5, 0.8 * focus)
      s.fillRect(bx + 2, by + 3, fill, 3, sc(i === 0 ? 255 : 215))
      s.text(bx + bw + 5, by + 1, bars[i][2], sc(230))
    }
    footText('4 SH-2E SILICON FIXES · SH7059 RUNTIME B', '4 SH-2E FIXES · SH7059 RT-B', 165)
  } else if (viz === 'live-road') {
    // In-vehicle JK08A 0x6FE live tuning writes + 4 KiB NATS EEPROM clone onto JK00D
    const lw = Math.floor(iw * 0.56)
    s.strokeRect(ix, iy, lw, ih - 12, sc(175))
    s.text(ix + 4, iy + 3, fitText('0X6FE LIVE 1064/1064', '0X6FE 1064/1064 OK', lw - 8), sc(250))
    const chs = ['FUEL', 'IGN', 'KVAL', 'REV']
    const actC = Math.floor(tSec * 3.0) % chs.length
    const cw = Math.floor((lw - 12) / 2)
    for (let i = 0; i < chs.length; i++) {
      const col = i % 2
      const row = (i / 2) | 0
      const cx = ix + 4 + col * (cw + 4)
      const cy = iy + 15 + row * 14
      const isH = i === actC
      s.strokeRect(cx, cy, cw, 11, sc(isH ? 255 : 105))
      if (isH) s.heatRect(cx + 1, cy + 1, cw - 2, 9, 0.55 * focus)
      s.text(cx + 4, cy + 2, `${chs[i]} OK`, sc(isH ? 255 : 190))
    }

    const rx = ix + lw + 6
    const rw = iw - lw - 6
    s.strokeRect(rx, iy, rw, ih - 12, sc(165))
    s.text(rx + 4, iy + 3, 'NATS 4K CLONE', sc(240))
    const boxY = iy + 16
    const bw = Math.min(40, Math.floor((rw - 16) / 2))
    s.strokeRect(rx + 3, boxY, bw, 13, sc(190))
    s.text(rx + 5, boxY + 3, 'JK08A', sc(225))
    const dstX = rx + rw - bw - 3
    s.strokeRect(dstX, boxY, bw, 13, sc(245))
    s.heatRect(dstX + 1, boxY + 1, bw - 2, 11, 0.35 * focus)
    s.text(dstX + 2, boxY + 3, 'JK00D', sc(255))
    const wireX1 = rx + 3 + bw
    const wireX2 = dstX
    s.hline(wireX1, wireX2, boxY + 6, sc(160))
    const px = wireX1 + (((tSec * 24) % Math.max(4, wireX2 - wireX1 - 2)) | 0)
    s.fillRect(px, boxY + 4, 3, 4, sc(255))
    s.text(rx + 4, iy + 34, '0X8725=01 OK', sc(190))
    footText('JK08A CAR · 1064/1064 · 72B TEL V3 · 176K', 'JK08A · 1064/1064 · TEL V3 · 176K', 170)
  } else if (viz === 'tcm-mpc555') {
    // RE5R05A 5AT longitudinal cutaway + internal Bosch GS19 TCM under live MPC555 RE probe
    const rxW = iw < 252 ? 84 : iw < 284 ? 94 : 102
    const rx = ix + iw - rxW
    const gx0 = ix + 1
    const gbW = Math.min(186, rx - gx0 - 9)
    const midY = iy + 21
    const panY1 = iy + 48

    const gears: readonly {
      readonly lbl: string
      readonly ratio: number
      readonly addr: string
      readonly stages: readonly [boolean, boolean, boolean]
      readonly tcc: boolean
      readonly sols: readonly [number, number, number, number, number, number]
    }[] = [
      {
        lbl: 'G1 3.84',
        ratio: 3.84,
        addr: '0X049910 HYDR',
        stages: [true, false, true],
        tcc: false,
        sols: [0.88, 0.18, 0.92, 0.85, 0.22, 0.3],
      },
      {
        lbl: 'G2 2.35',
        ratio: 2.35,
        addr: '0X042E4C SHFT',
        stages: [true, true, false],
        tcc: false,
        sols: [0.8, 0.25, 0.84, 0.78, 0.88, 0.24],
      },
      {
        lbl: 'G3 1.53',
        ratio: 1.53,
        addr: '0X029474 PWM ',
        stages: [false, true, true],
        tcc: false,
        sols: [0.74, 0.4, 0.26, 0.82, 0.9, 0.86],
      },
      {
        lbl: 'G4 1.00',
        ratio: 1.0,
        addr: '0X0354F4 TCC ',
        stages: [true, true, true],
        tcc: true,
        sols: [0.72, 0.96, 0.3, 0.92, 0.88, 0.84],
      },
      {
        lbl: 'G5 0.84',
        ratio: 0.84,
        addr: '0X02DB08 TRQC',
        stages: [false, true, true],
        tcc: true,
        sols: [0.68, 0.94, 0.86, 0.28, 0.92, 0.9],
      },
    ]
    const gIdx = Math.floor(tSec * 0.78) % gears.length
    const curG = gears[gIdx]

    const bx0 = gx0
    const bx1 = gx0 + Math.round(gbW * 0.27)
    const mx0 = bx1
    const mx1 = gx0 + Math.round(gbW * 0.77)
    const tx0 = mx1
    const tx1 = gx0 + gbW - 1

    // Bellhousing flange & tapered contour
    s.vline(bx0, midY - 19, midY + 19, sc(205))
    s.vline(bx0 + 1, midY - 19, midY + 19, sc(125))
    s.hline(bx0, bx0 + 4, midY - 19, sc(185))
    s.hline(bx0, bx0 + 4, midY + 19, sc(185))
    s.line(bx0 + 4, midY - 19, bx1, midY - 13, sc(185))
    s.line(bx0 + 4, midY + 19, bx1, midY + 13, sc(185))

    // Torque converter (TCC) inside bellhousing
    const tcX0 = bx0 + 6
    const tcX1 = bx1 - 4
    const tcY0 = midY - 12
    const tcY1 = midY + 12
    const tcMidX = (tcX0 + tcX1) >> 1
    if (curG.tcc) {
      s.heatRect(tcX0 + 2, tcY0 + 3, Math.max(3, tcMidX - tcX0 - 2), tcY1 - tcY0 - 5, 0.68 * focus)
    }
    const tcC = sc(curG.tcc ? 250 : 165)
    s.hline(tcX0 + 3, tcX1 - 3, tcY0, tcC)
    s.hline(tcX0 + 3, tcX1 - 3, tcY1, tcC)
    s.vline(tcX0, tcY0 + 3, tcY1 - 3, tcC)
    s.vline(tcX1, tcY0 + 3, tcY1 - 3, tcC)
    s.line(tcX0, tcY0 + 3, tcX0 + 3, tcY0, tcC)
    s.line(tcX1 - 3, tcY0, tcX1, tcY0 + 3, tcC)
    s.line(tcX0, tcY1 - 3, tcX0 + 3, tcY1, tcC)
    s.line(tcX1 - 3, tcY1, tcX1, tcY1 - 3, tcC)
    s.vline(tcMidX, tcY0 + 2, tcY1 - 2, sc(curG.tcc ? 245 : 105), 2)
    if (curG.tcc) s.vline(tcX0 + 2, tcY0 + 4, tcY1 - 4, sc(255))
    const impPhase = Math.floor(tSec * 14) % 4
    for (let v = 0; v < 4; v++) {
      const vy = tcY0 + 3 + ((v * 5 + impPhase) % (tcY1 - tcY0 - 5))
      s.hline(tcMidX + 2, tcX1 - 2, vy, sc(155))
    }

    // Main gearbox housing + top cooling ribs + oil pan sump
    s.hline(mx0, mx1, midY - 13, sc(185))
    for (let ribX = mx0 + 5; ribX <= mx1 - 6; ribX += 7) {
      s.set(ribX, midY - 14, sc(115))
    }
    s.hline(mx0, mx0 + 4, midY + 13, sc(175))
    s.hline(mx1 - 4, mx1, midY + 13, sc(175))
    s.vline(mx0, midY - 13, midY - 6, sc(115))
    s.vline(mx0, midY + 6, midY + 13, sc(115))
    s.vline(mx1, midY - 12, midY - 5, sc(115))
    s.vline(mx1, midY + 5, midY + 12, sc(115))
    // Oil pan walls
    s.vline(mx0 + 4, midY + 13, panY1 - 2, sc(170))
    s.line(mx0 + 4, panY1 - 2, mx0 + 6, panY1, sc(170))
    s.hline(mx0 + 6, mx1 - 6, panY1, sc(170))
    s.line(mx1 - 6, panY1, mx1 - 4, panY1 - 2, sc(170))
    s.vline(mx1 - 4, midY + 13, panY1 - 2, sc(170))

    // Tailhousing cone + output shaft + 20T OSS reluctor
    s.line(tx0, midY - 12, tx1 - 7, midY - 5, sc(180))
    s.line(tx0, midY + 12, tx1 - 7, midY + 5, sc(180))
    s.strokeRect(tx1 - 7, midY - 5, 4, 11, sc(195))

    // Central mainshaft & live torque flow pulses
    s.hline(tcMidX, tx1, midY - 1, sc(135))
    s.hline(tcMidX, tx1, midY + 1, sc(135))
    const shaftLen = Math.max(8, tx1 - tcMidX - 4)
    for (let p = 0; p < 3; p++) {
      const px = tcMidX + 2 + (((tSec * 42 + p * (shaftLen / 3)) % shaftLen) | 0)
      s.hline(px, Math.min(tx1 - 1, px + 3), midY, sc(255))
    }

    // 3 planetary gearsets + multi-plate clutch packs inside main case
    const innerW = mx1 - mx0 - 8
    const slotGap = 3
    const slotW = Math.floor((innerW - slotGap * 2) / 3)
    const gwP = Math.max(9, Math.floor(slotW * 0.56))
    const toothStep = Math.floor(tSec * 12) % 3
    const stageCenters: number[] = []
    for (let k = 0; k < 3; k++) {
      const sx0 = mx0 + 4 + k * (slotW + slotGap)
      const active = curG.stages[k]
      stageCenters.push(sx0 + (slotW >> 1))
      if (active) {
        s.heatRect(sx0 + 1, midY - 10, slotW - 2, 21, 0.72 * focus)
      }
      const cGear = sc(active ? 255 : 120)
      const cTooth = sc(active ? 245 : 92)
      // Upper & lower planet gears
      s.strokeRect(sx0, midY - 11, gwP, 8, cGear)
      s.strokeRect(sx0, midY + 4, gwP, 8, cGear)
      // Animated planet gear teeth & sun collar on mainshaft
      for (let tx = sx0 + 2 + ((toothStep + k) % 2); tx < sx0 + gwP - 1; tx += 2) {
        s.set(tx, midY - 3, cTooth)
        s.set(tx, midY + 3, cTooth)
        s.vline(tx, midY - 9, midY - 5, sc(active ? 195 : 75))
        s.vline(tx, midY + 6, midY + 10, sc(active ? 195 : 75))
      }
      s.fillRect(sx0 + 2, midY - 2, Math.max(3, gwP - 4), 5, sc(active ? 245 : 130))
      // Multi-plate clutch discs beside planet carrier
      const clX0 = sx0 + gwP + 1
      const clX1 = sx0 + slotW - 1
      const clStep = Math.max(2, Math.floor((clX1 - clX0) / 2))
      for (let cx = clX0; cx <= clX1; cx += clStep) {
        s.vline(cx, midY - 10, midY - 3, sc(active ? 255 : 105))
        s.vline(cx, midY + 4, midY + 11, sc(active ? 255 : 105))
      }
    }

    // 20T OSS reluctor wheel rotating at outputSpeed = input / ratio
    const ossX = tx0 + Math.max(6, Math.round((tx1 - tx0) * 0.34))
    const ossPhase = Math.floor((tSec * 20) / curG.ratio) % 3
    s.strokeRect(ossX - 2, midY - 6, 5, 13, sc(215))
    for (let ty = midY - 5 + ossPhase; ty <= midY + 5; ty += 3) {
      s.hline(ossX - 1, ossX + 1, ty, sc(255))
    }
    // OSS magnetic pickup sensor
    s.vline(ossX, midY - 10, midY - 7, sc(ossPhase === 0 ? 255 : 155))

    // Integrated Bosch GS19 TCM + 6x 800Hz PWM solenoids in the oil pan
    const tcmX0 = mx0 + 6
    const tcmX1 = mx1 - 6
    const tcmY0 = iy + 36
    const tcmH = 11
    const tcmW = tcmX1 - tcmX0
    s.strokeRect(tcmX0, tcmY0, tcmW, tcmH, sc(240))
    s.heatRect(tcmX0 + 1, tcmY0 + 1, tcmW - 2, tcmH - 2, 0.36 * focus)
    s.text(tcmX0 + 3, tcmY0 + 2, 'GS19', sc(255))
    const solX0 = tcmX0 + 28
    const solAvail = Math.max(12, tcmX1 - 3 - solX0)
    const solStep = Math.max(3, Math.floor(solAvail / 6))
    const solW = solStep >= 5 ? 3 : 2
    for (let i = 0; i < 6; i++) {
      const sx = solX0 + i * solStep
      if (sx + solW > tcmX1 - 1) break
      const duty = curG.sols[i] * (0.84 + 0.16 * Math.sin(tSec * 11 + i * 1.4))
      const bh = Math.max(2, Math.min(7, Math.round(duty * 7)))
      s.fillRect(sx, tcmY0 + 9 - bh, solW, bh, sc(duty > 0.65 ? 255 : 155))
    }
    // Hydraulic feed pulses from GS19 valve body up into engaged clutches
    const hydU = (tSec * 3.6) % 1
    for (let k = 0; k < 3; k++) {
      if (!curG.stages[k]) continue
      const hx = stageCenters[k]
      s.vline(hx, midY + 12, tcmY0 - 1, sc(125), 1)
      const py = Math.round(tcmY0 - 1 - hydU * (tcmY0 - midY - 13))
      s.fillRect(hx - 1, py, 2, 2, sc(255))
    }

    // Active gear ratio badge in the open pocket above tailhousing
    s.text(gx0 + gbW - s.textWidth(curG.lbl), iy, curG.lbl, sc(255))

    // Live X-ray reverse-engineering scanline sweeping across bellhousing, planetaries & GS19
    const scanMaxX = Math.max(bx0 + 12, mx1 - 2)
    const scanSpan = Math.max(8, scanMaxX - (bx0 + 4))
    const scanX = bx0 + 4 + (((tSec * 22) % scanSpan) | 0)
    s.vline(scanX, iy + 2, panY1, sc(105), 2)
    s.hline(scanX - 1, scanX + 1, iy + 1, sc(230))
    s.hline(scanX - 1, scanX + 1, panY1 + 1, sc(230))
    s.heatRect(scanX - 1, midY - 11, 3, 24, 0.22 * focus)

    // Probe leader wire from internal GS19 TCM to MPC555 RE inspector panel
    const wireStartX = mx1 - 4
    const wireY0 = tcmY0 + 5
    const wireMidX = rx - 5
    const wireEndX = rx - 3
    const wireY1 = iy + 17
    s.hline(wireStartX, wireMidX, wireY0, sc(185))
    s.vline(wireMidX, wireY1, wireY0, sc(185))
    s.hline(wireMidX, wireEndX, wireY1, sc(220))
    const seg1 = wireMidX - wireStartX
    const seg2 = wireY0 - wireY1
    const seg3 = wireEndX - wireMidX
    const totalLen = Math.max(1, seg1 + seg2 + seg3)
    const dist = (tSec * 52) % totalLen
    let pxDot: number
    let pyDot = wireY0
    if (dist < seg1) {
      pxDot = Math.round(wireStartX + dist)
    } else if (dist < seg1 + seg2) {
      pxDot = wireMidX
      pyDot = Math.round(wireY0 - (dist - seg1))
    } else {
      pxDot = Math.round(wireMidX + (dist - seg1 - seg2))
      pyDot = wireY1
    }
    s.fillRect(pxDot - 1, pyDot - 1, 3, 3, sc(255))

    // Right RE inspector panel: MPC555 PPC disassembly lock & 100% RE coverage
    s.strokeRect(rx, iy, rxW, 11, sc(230))
    s.heatRect(rx + 1, iy + 1, rxW - 2, 9, 0.45 * focus)
    const hdrTxt = 'MPC555 PPC'
    s.text(rx + ((rxW - s.textWidth(hdrTxt)) >> 1), iy + 2, hdrTxt, sc(255))

    const addrTxt = rxW >= 94 ? `> ${curG.addr.trim()}` : curG.addr.trim()
    s.text(rx, iy + 14, addrTxt, sc(250))

    const pulse = (Math.sin(tSec * 2.4) + 1) * 0.5
    const barW = rxW
    const fillW = Math.round((barW - 2) * (0.94 + 0.06 * pulse))

    s.text(rx, iy + 25, 'CODE 1850', sc(200))
    s.text(rx + rxW - 23, iy + 25, '100%', sc(255))
    s.strokeRect(rx, iy + 33, barW, 4, sc(110))
    s.heatRect(rx + 1, iy + 34, fillW, 2, 0.8 * focus)
    s.fillRect(rx + 1, iy + 34, fillW, 2, sc(255))

    s.text(rx, iy + 39, 'CAL  389', sc(200))
    s.text(rx + rxW - 23, iy + 39, '100%', sc(255))
    s.strokeRect(rx, iy + 47, barW, 4, sc(110))
    s.heatRect(rx + 1, iy + 48, fillW, 2, 0.78 * focus)
    s.fillRect(rx + 1, iy + 48, fillW, 2, sc(235))

    footText('RE5R05A 5AT · 35TH LAYOUT · K-LINE 406S', 'RE5R05A · 35TH · K-LINE 406S', 170)
  } else if (viz === 'rolling-speed') {
    const scopeW = Math.floor(iw * 0.71)
    const topH = ih - 16
    s.strokeRect(ix, iy, scopeW, topH, sc(75))
    const bandY = iy + Math.floor(topH * 0.28)
    const bandH = 8
    s.hatchedRect(ix + 1, bandY, scopeW - 2, bandH, sc(78), 6, 1)
    let prevY = bandY + (bandH >> 1)
    for (let px = 2; px < scopeW - 2; px++) {
      const ph = px * 0.14 - tSec * 5.2
      const saw = (((ph / 3.14) % 1) + 1) % 1
      const val = Math.sin(ph * 0.7) * 2.0 + Math.sin(ph * 2.3) * 0.9
      const py = (bandY + (bandH >> 1) + val) | 0
      if (px > 2) s.line(ix + px - 1, prevY, ix + px, py, sc(250))
      prevY = py
      const cutY = iy + topH + 4
      const cutting = saw > 0.72
      s.set(ix + px, cutting ? cutY : cutY + 7, sc(cutting ? 255 : 88))
      if (cutting) s.heatRect(ix + px, cutY, 1, 7, 0.72 * focus)
    }
    const rx = ix + scopeW + 7
    s.text(rx, iy + 2, 'SPEED HOLD', sc(245))
    s.text(rx, iy + 15, '6X BRESENH', sc(210))
    s.text(rx, iy + 28, '+0.3 KPH', sc(175))
    s.text(rx, iy + 41, '0 FUEL CUT', sc(190))
    s.text(rx, iy + topH + 5, 'DWELL CUT', sc(150))
  } else if (viz === 'call-graph') {
    const nodes = [
      { x: 0.12, y: 0.25, lbl: '0X26000' },
      { x: 0.48, y: 0.2, lbl: '0X26358' },
      { x: 0.84, y: 0.25, lbl: '0X266A0' },
      { x: 0.22, y: 0.74, lbl: '0X26944' },
      { x: 0.58, y: 0.76, lbl: '0X26B10' },
      { x: 0.88, y: 0.76, lbl: '0X26E00' },
    ]
    const edges: readonly (readonly [number, number])[] = [
      [0, 1],
      [1, 2],
      [0, 3],
      [1, 3],
      [1, 4],
      [2, 4],
      [3, 4],
      [4, 5],
    ]
    const actEdge = Math.floor(tSec * 2.2) % edges.length
    const pulseT = (tSec * 2.2) % 1
    const gh = ih - 11
    for (let i = 0; i < edges.length; i++) {
      const a = nodes[edges[i][0]]
      const b = nodes[edges[i][1]]
      const ax = ix + ((a.x * iw) | 0)
      const ay = iy + ((a.y * gh) | 0)
      const bx = ix + ((b.x * iw) | 0)
      const by = iy + ((b.y * gh) | 0)
      s.line(ax, ay, bx, by, sc(i === actEdge ? 225 : 70))
      if (i === actEdge)
        s.circle(
          Math.round(ax + (bx - ax) * pulseT),
          Math.round(ay + (by - ay) * pulseT),
          2,
          sc(255),
          true,
        )
    }
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i]
      const nx = ix + ((n.x * iw) | 0)
      const ny = iy + ((n.y * gh) | 0)
      const isH = edges[actEdge][0] === i || edges[actEdge][1] === i
      s.clearRect(nx - 22, ny - 6, 44, 11, true)
      s.strokeRect(nx - 22, ny - 6, 44, 11, sc(isH ? 255 : 120))
      s.text(nx - 20, ny - 4, n.lbl, sc(isH ? 255 : 175))
    }
    s.text(ix + 2, iy + ih - 8, '39 TABLE KERNELS -> 8 TO 439 MAPS', sc(170))
  } else if (viz === 'can-pcan') {
    const ids = ['0X1F9', '0X215', '0X284', '0X6F0', '0X6F1']
    const matW = 148
    for (let r = 0; r < ids.length; r++) {
      const ry = iy + 1 + r * 11
      const activeRow = r === Math.floor(tSec * 5) % ids.length
      s.text(ix + 2, ry + 1, ids[r], sc(activeRow ? 255 : 150))
      for (let b = 0; b < 5; b++) {
        const bx = ix + 38 + b * 21
        const val = Math.floor(tSec * (6 + r * 2) + b * 17 + r * 31) & 255
        const hx = val.toString(16).toUpperCase().padStart(2, '0')
        const hit = hot && ((val ^ (b * 19)) & 7) === 0
        if (hit) {
          s.fillRect(bx - 1, ry, 15, 9, sc(235))
          s.text(bx + 1, ry + 1, hx, 0, true)
        } else {
          s.text(bx + 1, ry + 1, hx, sc(activeRow ? 195 : 92))
        }
      }
    }
    const wx = ix + matW + 6
    const ww = iw - matW - 6
    const wh = ih - 12
    s.strokeRect(wx, iy + 1, ww, wh, sc(72))
    let p1 = iy + wh
    let p2 = iy + wh
    for (let px = 2; px < ww - 2; px++) {
      const u = px * 0.08 - tSec * 3.0
      const y1 = (iy + 3 + (0.5 - 0.4 * Math.sin(u) * Math.cos(u * 0.4)) * (wh - 6)) | 0
      const y2 = (iy + 3 + (0.5 - 0.36 * Math.sin(u * 1.45 + 1.1)) * (wh - 6)) | 0
      if (px > 2) {
        s.line(wx + px - 1, p1, wx + px, y1, sc(248))
        s.line(wx + px - 1, p2, wx + px, y2, sc(125))
      }
      p1 = y1
      p2 = y2
    }
    footText(
      '97.66 HZ MB26 · 1,000,000 FRAMES · 0 DROPS',
      '97.66HZ MB26 · 1M FRAMES · 0 DROPS',
      175,
    )
  } else if (viz === 'kb-graph') {
    const gw = Math.floor(iw * 0.64)
    const gh = ih - 11
    const nodes = [
      { x: 0.14, y: 0.26, l: 'KNK' },
      { x: 0.48, y: 0.2, l: 'IGN' },
      { x: 0.84, y: 0.26, l: 'MBT' },
      { x: 0.18, y: 0.78, l: 'AFR' },
      { x: 0.5, y: 0.72, l: 'VE' },
      { x: 0.84, y: 0.78, l: 'EGT' },
    ]
    const edges: readonly (readonly [number, number])[] = [
      [0, 1],
      [1, 2],
      [0, 4],
      [4, 1],
      [3, 4],
      [4, 5],
      [2, 5],
    ]
    const hop = Math.floor(tSec * 2.4) % edges.length
    const u = (tSec * 2.4) % 1
    for (let i = 0; i < edges.length; i++) {
      const a = nodes[edges[i][0]]
      const b = nodes[edges[i][1]]
      const ax = ix + ((a.x * gw) | 0)
      const ay = iy + ((a.y * gh) | 0)
      const bx = ix + ((b.x * gw) | 0)
      const by = iy + ((b.y * gh) | 0)
      s.line(ax, ay, bx, by, sc(i === hop ? 235 : 70))
      if (i === hop)
        s.circle(Math.round(ax + (bx - ax) * u), Math.round(ay + (by - ay) * u), 2, sc(255), true)
    }
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i]
      const nx = ix + ((n.x * gw) | 0)
      const ny = iy + ((n.y * gh) | 0)
      const isH = edges[hop][0] === i || edges[hop][1] === i
      s.clearRect(nx - 11, ny - 8, 23, 17, true)
      s.circle(nx, ny, 8, sc(isH ? 255 : 135), false)
      s.text(nx - (s.textWidth(n.l) >> 1), ny - 3, n.l, sc(isH ? 255 : 190))
    }
    const rx = ix + gw + 8
    const rw = iw - gw - 8
    s.text(rx, iy + 2, 'FTS5 + PPR', sc(240))
    const ranks: readonly [string, number][] = [
      ['TOP-1', 1.0],
      ['DIAG ', 1.0],
      ['PATH ', 1.0],
      ['DEPS ', 0.05],
    ]
    for (let i = 0; i < ranks.length; i++) {
      const ry = iy + 14 + i * 11
      s.text(rx, ry, ranks[i][0], sc(165))
      s.fillRect(rx + 34, ry + 1, Math.round((rw - 38) * ranks[i][1]), 5, sc(i === 0 ? 245 : 165))
    }
    footText(
      `${timelineData.stats.kbCards} CARDS · ${timelineData.stats.kbEdges} EDGES · 0 CYCLES · 10 MCP`,
      `${timelineData.stats.kbCards} CARDS · ${timelineData.stats.kbEdges} EDGES · 10 MCP`,
      165,
    )
  } else if (viz === 'mfd-08it') {
    const g1x = ix + 26
    const g1y = iy + 22
    const gr = 17
    const g2x = ix + 78
    const g2y = iy + 22
    const boost = 0.64 + 0.34 * Math.sin(tSec * 1.9)
    const oil = 0.56 + 0.14 * Math.sin(tSec * 0.7 + 1)
    const gauges: readonly [number, number, number, string, string][] = [
      [g1x, g1y, boost, 'BST', `+${(boost * 1.35).toFixed(2)}`],
      [g2x, g2y, oil, 'OIL', `${Math.round(82 + oil * 22)}C`],
    ]
    for (const [gx, gy, val, lbl, read] of gauges) {
      s.arc(gx, gy, gr, Math.PI * 0.75, Math.PI * 2.25, sc(95))
      s.arc(gx, gy, gr - 1, Math.PI * 0.75, Math.PI * (0.75 + val * 1.5), sc(250))
      const a = Math.PI * (0.75 + val * 1.5)
      s.line(
        gx,
        gy,
        Math.round(gx + Math.cos(a) * (gr - 4)),
        Math.round(gy + Math.sin(a) * (gr - 4)),
        sc(255),
      )
      s.text(gx - 8, gy + 9, lbl, sc(160))
      s.text(gx - (s.textWidth(read) >> 1), gy + 23, read, sc(245))
    }
    const bx = ix + 112
    const bw = iw - 114
    const bars: readonly [string, number][] = [
      ['LAM', 0.72 + 0.12 * Math.sin(tSec * 3.1)],
      ['IAT', 0.42 + 0.08 * Math.cos(tSec * 1.2)],
      ['TPS', 0.55 + 0.4 * Math.abs(Math.sin(tSec * 1.4))],
    ]
    for (let i = 0; i < bars.length; i++) {
      const by = iy + 3 + i * 13
      s.text(bx, by, bars[i][0], sc(175))
      s.strokeRect(bx + 22, by, bw - 22, 7, sc(95))
      s.fillRect(bx + 24, by + 2, Math.round((bw - 26) * bars[i][1]), 3, sc(240))
    }
    const gear = (Math.floor(tSec * 0.9) % 6) + 1
    const bits = gear.toString(2).padStart(7, '0')
    const gy = iy + ih - 15
    s.strokeRect(bx, gy, bw, 13, sc(115))
    s.text(bx + 4, gy + 3, `R35 ${bits}`, sc(190))
    s.pill(bx + bw - 46, gy + 1, `G${gear} 50HZ`, sc(250), hot)
  } else if (viz === 'drivers-pipe') {
    const labels = ['STUDIO', 'ISO-TP', 'SM2/GS', 'CAN500']
    const gap = Math.max(8, Math.min(20, Math.floor(iw * 0.06)))
    const sw = Math.floor((iw - 4 - gap * (labels.length - 1)) / labels.length)
    const cy = iy + 22
    for (let i = 0; i < labels.length; i++) {
      const sx = ix + 2 + i * (sw + gap)
      const isH = i === Math.floor(tSec * 3.5) % labels.length
      s.strokeRect(sx, cy - 13, sw, 26, sc(isH ? 255 : 120))
      if (isH) s.heatRect(sx + 1, cy - 12, sw - 2, 24, 0.65 * focus)
      const tx = sx + Math.max(2, (sw - s.textWidth(labels[i])) >> 1)
      s.text(tx, cy - 3, labels[i], sc(isH ? 255 : 195))
      if (i < labels.length - 1) {
        const x1 = sx + sw
        const x2 = sx + sw + gap
        s.hline(x1, x2, cy - 4, sc(155))
        s.hline(x1, x2, cy + 4, sc(85), 2)
        const px = x1 + (((tSec * 28 + i * 7) % Math.max(4, x2 - x1 - 2)) | 0)
        s.fillRect(px, cy - 6, 3, 4, sc(255))
      }
    }
    s.text(
      ix + 2,
      iy + ih - 18,
      fitText('NULZ-GSUSB · NULZ-SM2 · NULZ-TELEMETRY', 'GSUSB · SM2 · TELEMETRY'),
      sc(195),
    )
    s.text(ix + 2, iy + ih - 8, '8.2X HW ISO-TP · CROSS-PLATFORM PYUSB', sc(145))
  } else if (viz === 'studio-dash') {
    const mapW = 104
    const mapH = ih - 11
    s.strokeRect(ix, iy, mapW, mapH, sc(105))
    const cols = 8
    const rows = 4
    const cw = Math.floor((mapW - 6) / cols)
    const ch = Math.floor((mapH - 12) / rows)
    const curC = Math.floor(4 + Math.cos(tSec * 1.6) * 2.8)
    const curR = Math.floor(2 + Math.sin(tSec * 1.2) * 1.4)
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const bx = ix + 3 + c * cw
        const by = iy + 10 + r * ch
        s.heatRect(bx, by, cw - 1, ch - 1, (0.25 + ((r + c) / (rows + cols - 2)) * 0.72) * focus)
        if (c === curC && r === curR) s.strokeRect(bx - 1, by - 1, cw + 1, ch + 1, sc(255))
      }
    }
    s.text(ix + 3, iy + 2, 'ROM MAP', sc(185))
    const sx = ix + mapW + 6
    const sw = iw - mapW - 6
    const names = ['RPM', 'LOAD', 'LAM']
    const sh = Math.floor((mapH - 4) / 3)
    for (let k = 0; k < 3; k++) {
      const sy0 = iy + k * (sh + 2)
      s.strokeRect(sx, sy0, sw, sh, sc(75))
      s.text(sx + 3, sy0 + 3, names[k], sc(165))
      let prev = sy0 + (sh >> 1)
      for (let px = 30; px < sw - 3; px++) {
        const y =
          (sy0 + (sh >> 1) + Math.sin(px * 0.14 - tSec * (3.5 + k) + k * 2) * (sh * 0.3)) | 0
        if (px > 30) s.line(sx + px - 1, prev, sx + px, y, sc(k === 0 ? 250 : 195))
        prev = y
      }
    }
    footText('65X SCROLL-BLIT · 2.5 MS WARM REPAINT', '65X BLIT · 2.5 MS WARM REPAINT', 185)
  } else if (viz === 'studio-ui') {
    // 6 local AI CLIs -> 45 MCP tools -> free READ channel vs hard-coded CanTxGate interlock
    const gap = Math.max(8, Math.min(14, Math.floor(iw * 0.045)))
    const c1W = Math.floor((iw - gap * 2) * 0.27)
    const c2W = Math.floor((iw - gap * 2) * 0.44)
    const c3W = iw - c1W - c2W - gap * 2
    const c2X = ix + c1W + gap
    const c3X = c2X + c2W + gap

    // Left: 6 AI CLI slots (2x3)
    s.strokeRect(ix, iy, c1W, 50, sc(160))
    s.text(ix + 4, iy + 3, fitText('6 AI CLIS', '6 CLIS', c1W - 8), sc(235))
    const actAi = Math.floor(tSec * 2.8) % 6
    const aiW = Math.floor((c1W - 10) / 2)
    for (let i = 0; i < 6; i++) {
      const col = i % 2
      const row = (i / 2) | 0
      const ax = ix + 4 + col * (aiW + 2)
      const ay = iy + 13 + row * 12
      const isH = i === actAi
      s.strokeRect(ax, ay, aiW, 9, sc(isH ? 255 : 110))
      if (isH) s.heatRect(ax + 1, ay + 1, aiW - 2, 7, 0.44 * focus)
      s.text(ax + 3, ay + 1, `A${i + 1}`, sc(isH ? 255 : 175))
    }

    // Center top: 45 MCP Tools READ bus (open flow)
    s.strokeRect(c2X, iy, c2W, 22, sc(225))
    s.heatRect(c2X + 1, iy + 1, c2W - 2, 10, 0.35 * focus)
    s.text(c2X + 4, iy + 3, fitText('MCP 45 TOOLS', 'MCP 45', c2W - 8), sc(255))
    s.text(c2X + 4, iy + 13, fitText('READ: LOG/MAP', 'READ OK', c2W - 8), sc(195))

    // Center bottom: hard-coded CanTxGate interlock
    const gatePulse = Math.floor(tSec * 2.4) % 2 === 0
    s.strokeRect(c2X, iy + 27, c2W, 23, sc(gatePulse ? 255 : 185))
    s.heatRect(c2X + 1, iy + 28, c2W - 2, 21, (gatePulse ? 0.44 : 0.24) * focus)
    s.text(c2X + 4, iy + 30, 'CANTXGATE', sc(255))
    s.text(c2X + 4, iy + 40, fitText('TX: LOCKED', 'TX LOCK', c2W - 8), sc(240))

    // Wires between columns
    s.hline(ix + c1W, c2X, iy + 11, sc(200))
    s.hline(ix + c1W, c2X, iy + 38, sc(145), 2)
    s.hline(c2X + c2W, c3X, iy + 11, sc(220))
    // Blocked TX wire with barrier cross
    const midTx = c2X + c2W + (gap >> 1)
    s.hline(c2X + c2W, midTx - 2, iy + 38, sc(175))
    s.line(midTx - 2, iy + 35, midTx + 2, iy + 41, sc(255))
    s.line(midTx - 2, iy + 41, midTx + 2, iy + 35, sc(255))
    // Live READ packets moving freely
    const p1 = ix + c1W + (((tSec * 26) % Math.max(4, gap - 2)) | 0)
    const p2 = c2X + c2W + (((tSec * 26 + 5) % Math.max(4, gap - 2)) | 0)
    s.fillRect(p1, iy + 9, 3, 4, sc(255))
    s.fillRect(p2, iy + 9, 3, 4, sc(255))

    // Right: Studio UI 4-way picker + ECU CAN endpoint
    s.strokeRect(c3X, iy, c3W - 1, 22, sc(205))
    s.text(c3X + 4, iy + 3, fitText('STUDIO UI', 'UI PICK', c3W - 8), sc(245))
    s.text(c3X + 4, iy + 13, fitText('4-WAY PICK', '4-WAY', c3W - 8), sc(180))

    s.strokeRect(c3X, iy + 27, c3W - 1, 23, sc(130))
    s.text(c3X + 4, iy + 30, 'CAN BUS', sc(205))
    s.text(c3X + 4, iy + 40, fitText('CONFIRM', 'SAFE', c3W - 8), sc(165))
    footText(
      '45+ MCP TOOLS · 6 AI CLIS · CANTXGATE FAIL-CLOSED',
      '45+ MCP · 6 AI CLIS · CANTXGATE',
      175,
    )
  } else if (viz === 'studio-sdk') {
    // Production Studio: Windows J2534/Scanmatik + MIT Plugin SDK + Advisory Cross-Flash & Virtual-ECU E2E
    const gap = Math.max(8, Math.min(14, Math.floor(iw * 0.045)))
    const sw = Math.floor((iw - gap * 2 - 2) / 3)
    const steps: readonly [string, string][] = [
      ['WIN J2534', 'NO ZADIG'],
      ['MIT SDK', 'ZERO-QT'],
      ['X-FLASH', 'SHA-256'],
    ]
    const actS = Math.floor(tSec * 1.9) % 3
    for (let i = 0; i < 3; i++) {
      const sx = ix + i * (sw + gap)
      const isH = i === actS
      s.strokeRect(sx, iy, sw, 22, sc(isH ? 255 : 155))
      if (isH) s.heatRect(sx + 1, iy + 1, sw - 2, 20, 0.44 * focus)
      s.text(
        sx + 4,
        iy + 3,
        fitText(steps[i][0], steps[i][0].slice(0, 8), sw - 8),
        sc(isH ? 255 : 225),
      )
      s.text(
        sx + 4,
        iy + 13,
        fitText(steps[i][1], steps[i][1].slice(0, 8), sw - 8),
        sc(isH ? 245 : 165),
      )
      if (i < 2) {
        const x1 = sx + sw
        const x2 = x1 + gap
        s.hline(x1, x2, iy + 11, sc(190))
        const px = x1 + (((tSec * 24 + i * 5) % Math.max(3, gap - 2)) | 0)
        s.fillRect(px, iy + 9, 3, 4, sc(255))
      }
    }

    // Bottom: Virtual ECU C-Mock harness + E2E / 24 Docker SSIM baselines
    const lw = Math.floor((iw - 6) * 0.46)
    const rx = ix + lw + 6
    const rw = iw - lw - 6
    s.strokeRect(ix, iy + 27, lw, 23, sc(185))
    s.text(ix + 4, iy + 30, fitText('C-MOCK 32B DLL', 'C-MOCK 32B', lw - 8), sc(240))
    s.text(ix + 4, iy + 40, fitText('VIRTUAL ECU E2E', 'VIRT ECU', lw - 8), sc(180))

    s.strokeRect(rx, iy + 27, rw - 1, 23, sc(225))
    const pulse = (Math.sin(tSec * 2.5) + 1) * 0.5
    s.text(rx + 4, iy + 30, fitText('E2E · 24 DOCKER SSIM', 'E2E · 24 SSIM', rw - 8), sc(250))
    const barW = rw - 9
    const fw = Math.round((barW - 2) * (0.9 + 0.1 * pulse))
    s.strokeRect(rx + 4, iy + 40, barW, 6, sc(115))
    s.heatRect(rx + 5, iy + 41, fw, 4, 0.8 * focus)
    s.fillRect(rx + 5, iy + 42, fw, 2, sc(255))
    footText('WIN J2534/SM2 · MIT SDK · VIRTUAL-ECU E2E', 'J2534/SM2 · MIT SDK · VIRT-ECU E2E', 175)
  } else if (viz === 'patch-pack') {
    // Layer-0 SH-2E ELF relocator -> live Flash cutaway (N-window pack + VQBH v2 rollback) -> dual SH7058/SH7059 QFP silicon
    const c1W = iw < 248 ? 28 : 32
    const wire1W = Math.max(14, Math.min(22, Math.floor(iw * 0.075)))
    const wire2W = Math.max(10, Math.min(16, Math.floor(iw * 0.052)))
    const c3W = Math.max(66, Math.min(82, Math.floor(iw * 0.285)))
    const c2X = ix + c1W + wire1W
    const c2W = iw - c1W - wire1W - wire2W - c3W
    const c3X = c2X + c2W + wire2W

    const cycle = tSec % 5.2
    const inPack = cycle < 2.4
    const inDeploy = cycle >= 2.4 && cycle < 3.6
    const inUndo = cycle >= 3.6
    const packIdx = inPack ? Math.min(2, Math.floor(cycle / 0.8)) : -1
    const packFrac = inPack ? (cycle % 0.8) / 0.8 : 0
    const undoFrac = inUndo ? (cycle - 3.6) / 1.6 : 0
    const deployFrac = inDeploy ? (cycle - 2.4) / 1.2 : 0

    // Left: 3 relocatable SH-2E ELF payload capsules (MS, TEL, LT) with lead pins
    const mods = ['MS', 'TEL', 'LT']
    const modYs = [iy + 2, iy + 19, iy + 36]
    const modLoaded = [false, false, false]
    for (let i = 0; i < 3; i++) {
      if (inPack) modLoaded[i] = i < packIdx || (i === packIdx && packFrac > 0.72)
      else if (inDeploy) modLoaded[i] = true
      else modLoaded[i] = i < 2 - Math.floor(undoFrac * 3)
    }

    for (let i = 0; i < 3; i++) {
      const my = modYs[i]
      const active = i === packIdx
      const bx = ix + 2
      const bw = c1W - 2
      // Left IC stub pins
      s.hline(ix, ix + 1, my + 4, sc(active ? 255 : 135))
      s.hline(ix, ix + 1, my + 8, sc(active ? 255 : 135))
      s.strokeRect(bx, my, bw, 13, sc(active ? 255 : modLoaded[i] ? 205 : 135))
      if (active) s.heatRect(bx + 1, my + 1, bw - 2, 11, 0.7 * focus)
      else if (modLoaded[i]) s.heatRect(bx + 1, my + 1, bw - 2, 11, 0.25 * focus)
      const lbl = mods[i]
      s.text(bx + ((bw - s.textWidth(lbl)) >> 1), my + 3, lbl, sc(active ? 255 : 225))
    }

    // Relocation linker bus wires from ELF capsules into the Flash ROM cutaway
    const winGap = 3
    const winW = Math.floor((c2W - 8 - winGap * 2) / 3)
    const winX0 = c2X + Math.max(4, (c2W - (winW * 3 + winGap * 2)) >> 1)
    const winY = iy + 18
    const winH = 16
    const busX1 = ix + c1W
    const busX2 = c2X
    for (let i = 0; i < 3; i++) {
      const sy = modYs[i] + 6
      const dy = winY + 4 + i * 4
      const elbowX = busX1 + 4 + i * Math.max(3, Math.floor((wire1W - 8) / 3))
      const lit = i === packIdx || modLoaded[i]
      const col = sc(i === packIdx ? 245 : lit ? 165 : 85)
      s.hline(busX1, elbowX, sy, col)
      s.vline(elbowX, Math.min(sy, dy), Math.max(sy, dy), col)
      s.hline(elbowX, busX2, dy, col)
      if (i === packIdx && packFrac <= 0.78) {
        const u = packFrac / 0.78
        const s1 = elbowX - busX1
        const s2 = Math.abs(dy - sy)
        const s3 = busX2 - elbowX
        const dist = u * Math.max(1, s1 + s2 + s3)
        let px: number
        let py = sy
        if (dist < s1) {
          px = Math.round(busX1 + dist)
        } else if (dist < s1 + s2) {
          px = elbowX
          py = Math.round(sy + (dy >= sy ? 1 : -1) * (dist - s1))
        } else {
          px = Math.round(elbowX + (dist - s1 - s2))
          py = dy
        }
        s.fillRect(px - 1, py - 1, 3, 3, sc(255))
      }
    }

    // Center: Cutaway ROM Flash memory map (Stock hooks + 3 relocatable N-windows + VQBH v2 rollback ring)
    s.strokeRect(c2X, iy, c2W, 50, sc(inDeploy ? 255 : inUndo ? 235 : 190))
    const hdrL = c2W >= 118 ? 'ROM FLASH' : 'FLASH'
    const hdrR = inUndo ? '<-UNDO' : inDeploy ? 'CRC OK' : 'PACK'
    s.text(c2X + 4, iy + 2, hdrL, sc(235))
    s.text(c2X + c2W - 4 - s.textWidth(hdrR), iy + 2, hdrR, sc(inUndo || inDeploy ? 255 : 195))

    // Stock ROM code strip with live BRA hook sites above each window
    const hookY = iy + 11
    s.hatchedRect(c2X + 3, hookY, c2W - 6, 4, sc(78), 4, 1)
    s.hline(c2X + 3, c2X + c2W - 4, hookY, sc(115))
    s.hline(c2X + 3, c2X + c2W - 4, hookY + 4, sc(115))

    // 3 relocatable Flash windows with SH-2E opcode bars and hook branches
    const winTags = ['MS', 'TL', 'LT']
    const opLens: readonly (readonly [number, number])[] = [
      [0.78, 0.55],
      [0.64, 0.84],
      [0.82, 0.62],
    ]
    for (let i = 0; i < 3; i++) {
      const wx = winX0 + i * (winW + winGap)
      const cx = wx + (winW >> 1)
      const loaded = modLoaded[i]
      if (loaded) {
        // Active BRA hook jump from stock strip into relocated window
        s.fillRect(cx - 1, hookY + 1, 3, 3, sc(255))
        s.vline(cx, hookY + 4, winY, sc(235))
        s.strokeRect(wx, winY, winW, winH, sc(inDeploy ? 255 : 225))
        s.heatRect(wx + 1, winY + 1, winW - 2, winH - 2, (inDeploy ? 0.46 : 0.34) * focus)
        const tag = winTags[i]
        s.text(wx + ((winW - s.textWidth(tag)) >> 1), winY + 2, tag, sc(255))
        // Pixel SH-2E machine-code bars inside the allocated window
        const barMax = Math.max(4, winW - 6)
        const b1 = Math.max(3, Math.round(barMax * opLens[i][0]))
        const b2 = Math.max(3, Math.round(barMax * opLens[i][1]))
        s.hline(wx + 3, wx + 3 + b1, winY + 11, sc(245))
        s.hline(wx + 3, wx + 3 + b2, winY + 13, sc(185))
      } else {
        s.strokeRect(wx, winY, winW, winH, sc(92))
        s.hatchedRect(wx + 2, winY + 2, winW - 4, winH - 4, sc(58), 4, 1)
      }
    }

    // Bottom VQBH v2 stockless rollback footer block + animated rollback arc
    const vY = iy + 37
    const vH = 11
    s.strokeRect(c2X + 3, vY, c2W - 6, vH, sc(inUndo || inDeploy ? 255 : 155))
    if (inUndo) s.heatRect(c2X + 4, vY + 1, c2W - 8, vH - 2, 0.42 * focus)
    else if (inDeploy) s.heatRect(c2X + 4, vY + 1, c2W - 8, vH - 2, 0.36 * focus)
    const vqLbl = inUndo
      ? fitText('<- VQBH2 UNDO', '<- UNDO OK', c2W - 12)
      : inDeploy
        ? fitText('VQBH2 CRC OK', 'VQBH2 OK', c2W - 12)
        : fitText('VQBH2 N-WIN', 'VQBH2', c2W - 12)
    s.text(
      c2X + ((c2W - s.textWidth(vqLbl)) >> 1),
      vY + 2,
      vqLbl,
      sc(inUndo || inDeploy ? 255 : 210),
    )
    if (inUndo) {
      // Animated rollback pulse climbing left edge from VQBH2 up to stock hook strip
      const rxLine = c2X + 2
      s.vline(rxLine, hookY + 2, vY + 4, sc(215))
      const ryDot = Math.round(vY + 4 - ((undoFrac * 2) % 1) * (vY - hookY + 2))
      s.fillRect(rxLine - 1, ryDot - 1, 3, 3, sc(255))
    }

    // Y-fork deploy bus from Flash cutaway to dual QFP microcontrollers (SH7058 + SH7059)
    const fX0 = c2X + c2W
    const fMid = fX0 + (wire2W >> 1)
    const fX1 = c3X
    const q1MidY = iy + 12
    const q2MidY = iy + 38
    const busC = sc(inDeploy ? 245 : 135)
    s.hline(fX0, fMid, iy + 25, busC)
    s.vline(fMid, q1MidY, q2MidY, busC)
    s.hline(fMid, fX1, q1MidY, busC)
    s.hline(fMid, fX1, q2MidY, busC)
    if (inDeploy) {
      const u = (deployFrac * 1.5) % 1
      const segA = fMid - fX0
      const segB = iy + 25 - q1MidY
      const segC = fX1 - fMid
      const d = u * (segA + segB + segC)
      if (d < segA) {
        s.fillRect(Math.round(fX0 + d) - 1, iy + 24, 3, 3, sc(255))
      } else if (d < segA + segB) {
        const dy = Math.round(d - segA)
        s.fillRect(fMid - 1, iy + 25 - dy - 1, 3, 3, sc(255))
        s.fillRect(fMid - 1, iy + 25 + dy - 1, 3, 3, sc(255))
      } else {
        const dx = Math.round(d - segA - segB)
        s.fillRect(fMid + dx - 1, q1MidY - 1, 3, 3, sc(255))
        s.fillRect(fMid + dx - 1, q2MidY - 1, 3, 3, sc(255))
      }
    }

    // Right: Dual Renesas QFP microcontrollers with peripheral gull-wing leads & live 17/16-layout die cells
    const chips: readonly { readonly y: number; readonly lbl: string; readonly count: number }[] = [
      { y: iy + 2, lbl: '7058 X17', count: 17 },
      { y: iy + 28, lbl: '7059 X16', count: 16 },
    ]
    const bodyX = c3X + 2
    const bodyW = c3W - 4
    const bodyH = 20
    const pinStep = Math.max(6, Math.floor((bodyW - 10) / 7))
    for (let ci = 0; ci < chips.length; ci++) {
      const ch = chips[ci]
      const cy = ch.y
      // Top & bottom QFP leads
      for (let px = bodyX + 5; px <= bodyX + bodyW - 6; px += pinStep) {
        s.vline(px, cy - 2, cy - 1, sc(inDeploy ? 225 : 135))
        s.vline(px, cy + bodyH, cy + bodyH + 1, sc(inDeploy ? 225 : 135))
      }
      // Left & right QFP leads
      for (let py = cy + 4; py <= cy + bodyH - 5; py += 5) {
        s.hline(c3X, c3X + 1, py, sc(inDeploy ? 225 : 135))
        s.hline(c3X + c3W - 2, c3X + c3W - 1, py, sc(inDeploy ? 225 : 135))
      }
      // QFP package outline + Pin-1 chamfer dot
      s.strokeRect(bodyX, cy, bodyW, bodyH, sc(inDeploy ? 255 : 185))
      s.fillRect(bodyX + 2, cy + 2, 2, 2, sc(245))
      s.text(bodyX + 6, cy + 3, ch.lbl, sc(inDeploy ? 255 : 230))

      // Live silicon die array: 1 pixel cell per verified layout (17 SH7058 + 16 SH7059 = 33)
      const cellW = 2
      const cellStep = 3
      const rowW = ch.count * cellStep - 1
      const dieX0 = bodyX + Math.max(3, (bodyW - rowW) >> 1)
      const dieY = cy + 13
      const waveIdx = Math.floor(tSec * (inDeploy ? 18 : 6.5) + ci * 7) % ch.count
      for (let k = 0; k < ch.count; k++) {
        const kx = dieX0 + k * cellStep
        if (kx + cellW > bodyX + bodyW - 2) break
        const isHead = k === waveIdx
        const lit =
          inDeploy || (!inUndo && k <= waveIdx) || (inUndo && k > Math.floor(undoFrac * ch.count))
        if (isHead) {
          s.fillRect(kx, dieY, cellW, 4, sc(255))
        } else if (lit) {
          s.heatRect(kx, dieY, cellW, 4, (ci === 1 ? 0.78 : 0.56) * focus)
        } else {
          s.fillRect(kx, dieY + 1, cellW, 2, sc(68))
        }
      }
    }

    footText(
      'LAYER-0 SH-2E · VQBH V2 UNDO · 33 LAYOUTS · V1.25',
      'L0 SH-2E · VQBH2 · 33 LAY · V1.25',
      175,
    )
  } else if (viz === 'rom-builder') {
    // 3-step Custom ROM Builder wizard + stacked Flash/RAM window budget bars + API 1.6 / SM2 v0.2.1 / rc.30
    const gap = 8
    const sw = Math.floor((iw - gap * 2 - 1) / 3)
    const wideSteps = ['1 ROM', '2 BUDGET', '3 BUILD']
    const narrowSteps = ['1 ROM', '2 BDG', '3 BLD']
    const actS = Math.floor(tSec * 1.4) % 3
    for (let i = 0; i < 3; i++) {
      const sx = ix + i * (sw + gap)
      const isH = i === actS
      s.strokeRect(sx, iy, sw, 13, sc(isH ? 255 : 135))
      if (isH) s.heatRect(sx + 1, iy + 1, sw - 2, 11, 0.52 * focus)
      const lbl = fitText(wideSteps[i], narrowSteps[i], sw - 6)
      s.text(sx + Math.max(3, (sw - s.textWidth(lbl)) >> 1), iy + 3, lbl, sc(isH ? 255 : 195))
      if (i < 2) {
        s.hline(sx + sw, sx + sw + gap, iy + 6, sc(175))
        const px = sx + sw + (((tSec * 18 + i * 3) % Math.max(2, gap - 2)) | 0)
        s.fillRect(px, iy + 5, 2, 3, sc(255))
      }
    }

    const by0 = iy + 17
    const bh = 33
    const lw = Math.floor((iw - 6) * 0.58)
    const rx = ix + lw + 6
    const rw = iw - lw - 6

    // Left: Stacked Flash & RAM window budget bars (Studio StackedWindowBar)
    s.strokeRect(ix, by0, lw, bh, sc(175))
    const barX = ix + 32
    const barW = Math.max(24, lw - 36)
    const pulse = 0.88 + 0.12 * Math.sin(tSec * 2.8)

    // Flash bar: MS + TEL + LT + hatched EXCL guard
    s.text(ix + 4, by0 + 5, 'FLSH', sc(220))
    s.strokeRect(barX, by0 + 4, barW, 9, sc(115))
    const wMs = Math.round((barW - 4) * 0.28)
    const wTel = Math.round((barW - 4) * 0.2)
    const wLt = Math.round((barW - 4) * 0.18 * pulse)
    const wEx = Math.round((barW - 4) * 0.16)
    s.fillRect(barX + 2, by0 + 6, wMs, 5, sc(200))
    s.heatRect(barX + 2 + wMs + 1, by0 + 6, wTel, 5, 0.72 * focus)
    s.fillRect(barX + 2 + wMs + wTel + 2, by0 + 6, wLt, 5, sc(255))
    s.hatchedRect(barX + barW - wEx - 2, by0 + 6, wEx, 5, sc(150), 4, 1)

    // RAM bar: VARS + dynamic 16K pool
    s.text(ix + 4, by0 + 20, 'RAM', sc(220))
    s.strokeRect(barX, by0 + 19, barW, 9, sc(115))
    const wVar = Math.round((barW - 4) * 0.24)
    const wPool = Math.round((barW - 4) * 0.54 * pulse)
    s.fillRect(barX + 2, by0 + 21, wVar, 5, sc(175))
    s.heatRect(barX + 2 + wVar + 1, by0 + 21, wPool, 5, 0.85 * focus)
    s.fillRect(barX + 2 + wVar + 1, by0 + 22, wPool, 3, sc(245))

    // Right: API 1.6 + nulz-sm2 v0.2.1 + verified test suite total
    s.strokeRect(rx, by0, rw - 1, bh, sc(215))
    s.text(rx + 4, by0 + 3, fitText('API 1.6 · RC.30', 'API1.6 RC30', rw - 8), sc(255))
    s.text(rx + 4, by0 + 13, fitText('SM2 V0.2.1 OK', 'SM2 V0.2.1', rw - 8), sc(205))
    s.text(
      rx + 4,
      by0 + 23,
      fitText(
        `${timelineData.stats.studioTests.toLocaleString('en-US')} TESTS`,
        `${timelineData.stats.studioTests} TST`,
        rw - 8,
      ),
      sc(235),
    )

    footText(
      'CUSTOM ROM BUILDER · API 1.6 · SM2 V0.2.1 · RC.30',
      'ROM BUILDER · API 1.6 · SM2 0.2.1',
      175,
    )
  } else if (viz === 'web-topo') {
    // nulz.org raw WebGL2 volumetric-efficiency lattice shader in browser frame + 3 runtime deps
    const gw = Math.floor((iw - 6) * 0.6)
    const rx = ix + gw + 6
    const rw = iw - gw - 6

    // Left: Browser frame with live perspective VE lattice
    s.strokeRect(ix, iy, gw, 50, sc(195))
    s.hline(ix + 1, ix + gw - 2, iy + 10, sc(105))
    s.text(ix + 4, iy + 2, 'NULZ.ORG', sc(250))
    s.text(ix + gw - 28, iy + 2, 'GLSL', sc(170))

    const vpX0 = ix + 2
    const vpY0 = iy + 12
    const vpW = gw - 4
    const vpH = 36
    const cols = 7
    const rows = 5
    const grid: Array<Array<readonly [number, number, number]>> = []
    for (let r = 0; r < rows; r++) {
      grid[r] = []
      const v = r / (rows - 1)
      const persp = 0.56 + 0.44 * v
      const rowW = vpW * persp
      const rowX0 = vpX0 + (vpW - rowW) * 0.5
      const baseY = vpY0 + 6 + v * (vpH - 9)
      for (let c = 0; c < cols; c++) {
        const u = c / (cols - 1)
        const wave =
          Math.sin(u * 4.4 - tSec * 2.4 + v * 2.2) * 3.8 + Math.cos(v * 3.5 + tSec * 1.6) * 1.8
        const px = Math.round(rowX0 + u * rowW)
        const py = Math.max(vpY0 + 1, Math.min(vpY0 + vpH - 2, Math.round(baseY - wave)))
        const elev = (wave + 5.6) / 11.2
        grid[r][c] = [px, py, elev]
      }
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const [px, py, elev] = grid[r][c]
        if (c + 1 < cols) {
          const [nx, ny] = grid[r][c + 1]
          s.line(px, py, nx, ny, sc(75 + elev * 165))
        }
        if (r + 1 < rows) {
          const [nx, ny] = grid[r + 1][c]
          s.line(px, py, nx, ny, sc(68 + elev * 145))
        }
        if (elev > 0.62) s.heatRect(px - 2, py - 1, 4, 3, elev * focus)
      }
    }
    const hc = Math.min(cols - 1, Math.max(0, Math.round(3 + Math.cos(tSec * 1.3) * 2.2)))
    const hr = Math.min(rows - 1, Math.max(0, Math.round(2 + Math.sin(tSec * 1.1) * 1.4)))
    s.diamond(grid[hr][hc][0], grid[hr][hc][1], 3, sc(255), true)

    // Right: Zero-framework stack summary
    s.strokeRect(rx, iy, rw - 1, 50, sc(150))
    s.heatRect(rx + 1, iy + 1, rw - 3, 11, 0.42 * focus)
    s.text(rx + 4, iy + 3, 'GLSL 300 ES', sc(255))
    s.text(rx + 4, iy + 15, '3 DEPS ONLY', sc(230))
    s.text(rx + 4, iy + 26, 'VITE 8 SSR', sc(190))
    const fpsOn = Math.floor(tSec * 4) % 2 === 0
    s.text(rx + 4, iy + 38, '30HZ WORKB', sc(fpsOn ? 250 : 175))
    footText(
      'NULZ.ORG · RAW WEBGL2 LATTICE · 3 RUNTIME DEPS',
      'NULZ.ORG · WEBGL2 · 3 RUNTIME DEPS',
      175,
    )
  } else {
    const gh = ih - 11
    const nodes = [
      { code: 'VQ-FW', x: 0.13, y: 0.25 },
      { code: 'DRV', x: 0.5, y: 0.2 },
      { code: '08IT', x: 0.86, y: 0.25 },
      { code: 'STUDIO', x: 0.28, y: 0.76 },
      { code: 'KB-MCP', x: 0.64, y: 0.76 },
      { code: 'WEB', x: 0.89, y: 0.76 },
    ]
    const edges: readonly (readonly [number, number])[] = [
      [0, 1],
      [1, 3],
      [0, 3],
      [0, 2],
      [0, 4],
      [3, 4],
      [4, 5],
      [2, 5],
    ]
    const pulse = (tSec * 1.4) % 1
    for (let i = 0; i < edges.length; i++) {
      const a = nodes[edges[i][0]]
      const b = nodes[edges[i][1]]
      const ax = ix + ((a.x * iw) | 0)
      const ay = iy + ((a.y * gh) | 0)
      const bx = ix + ((b.x * iw) | 0)
      const by = iy + ((b.y * gh) | 0)
      s.line(ax, ay, bx, by, sc(98))
      const u = (pulse + i * 0.17) % 1
      s.circle(Math.round(ax + (bx - ax) * u), Math.round(ay + (by - ay) * u), 2, sc(255), true)
    }
    for (const n of nodes) {
      const nx = ix + ((n.x * iw) | 0)
      const ny = iy + ((n.y * gh) | 0)
      const bw = s.textWidth(n.code) + 8
      s.clearRect(nx - (bw >> 1), ny - 6, bw, 13, true)
      s.strokeRect(nx - (bw >> 1), ny - 6, bw, 13, sc(235))
      s.text(nx - (bw >> 1) + 4, ny - 3, n.code, sc(255))
    }
    footText(
      `${timelineData.tracks.length} CHANNELS · ${timelineData.totals.commits.toLocaleString('en-US')} COMMITS · ${totalTokensB}B TOK`,
      `${timelineData.tracks.length} CH · ${timelineData.totals.commits.toLocaleString('en-US')} COMMITS · ${totalTokensB}B TOK`,
      185,
    )
  }
}
