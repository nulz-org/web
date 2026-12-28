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
  } else if (viz.startsWith('boot-')) {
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
    const cfg: Record<string, readonly [string, string, string]> = {
      'boot-root': ['SH7058 1MB', 'RAW IMAGE', 'HEX PARSE'],
      'boot-flash': ['ROM 0X8725', 'BIT0 -> 0', 'POPCR OK'],
      'boot-recover': ['AFAC D304', 'WDT 250HZ', 'GDB16 +5P'],
      'boot-jk00d': ['SH7059 REC', '12028 BLK', 'FEISTEL'],
    }
    const [l0, l1, l2] = cfg[viz] ?? ['SH7058 ROM', 'VPP 12.4V', 'CRC MATCH']
    const addr = (curCell * 0x4000).toString(16).toUpperCase().padStart(6, '0')
    const pct = Math.round(((curCell + 1) / total) * 100)
    s.text(rx, iy + 2, l0, sc(245))
    s.text(rx, iy + 13, `0X${addr}`, sc(195))
    s.text(rx, iy + 24, l1, sc(165))
    s.text(rx, iy + 35, l2, sc(185))
    s.strokeRect(rx, iy + 47, rw - 2, 7, sc(105))
    s.fillRect(rx + 2, iy + 49, Math.round(((rw - 6) * pct) / 100), 3, sc(245))
    s.text(rx, iy + ih - 8, `VERIFY ${String(pct).padStart(3, ' ')}%`, sc(190))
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
    s.text(mx + 4, iy + 31, compactCpu ? '31 SLOTS' : '31 RX SLOTS', sc(195))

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
    footText(
      '5 WORKERS · 40.5K MSGS · 14 DAYS > 1B TOK',
      '5 WORKERS · 40.5K MSG · 14D > 1B TOK',
      170,
    )
  } else if (viz === 'oss-catalyst') {
    // Private CI billing wall -> public nulz-org open-source split + 1,800 semantic renames
    const leftW = Math.min(86, Math.floor(iw * 0.3))
    const gap1 = Math.max(10, Math.min(18, Math.floor(iw * 0.06)))
    const midW = Math.min(82, Math.floor(iw * 0.3))
    const compactOss = leftW < 74
    s.strokeRect(ix, iy + 2, leftW, 44, sc(135))
    s.heatRect(ix + 1, iy + 3, leftW - 2, 12, 0.45 * focus)
    s.text(ix + 4, iy + 6, compactOss ? 'CI CAP' : 'CI CAP HIT', sc(255))
    s.text(ix + 4, iy + 20, compactOss ? 'PRIV CAP' : 'PRIV QUOTA', sc(175))
    s.text(ix + 4, iy + 32, 'ISSUE #94', sc(215))

    const mx = ix + leftW + gap1
    s.hline(ix + leftW, mx, iy + 24, sc(220))
    const pu = (tSec * 1.9) % 1
    s.circle(Math.round(ix + leftW + gap1 * pu), iy + 24, 2, sc(255), true)

    s.strokeRect(mx, iy + 2, midW, 44, sc(235))
    s.heatRect(mx + 1, iy + 3, midW - 2, 12, 0.48 * focus)
    s.text(mx + 5, iy + 6, 'NULZ-ORG', sc(255))
    s.text(mx + 5, iy + 20, compactOss ? 'PUBLIC' : 'PUBLIC GIT', sc(210))
    s.text(mx + 5, iy + 32, compactOss ? 'CLEAN GIT' : 'CLEAN HIST', sc(175))

    const rx = mx + midW + 6
    const rw = iw - (rx - ix)
    const renamed = 1520 + Math.floor((Math.sin(tSec * 1.2) + 1) * 0.5 * 310)
    s.text(rx, iy + 3, 'RENAMES', sc(235))
    s.text(rx, iy + 15, `${renamed}+ SYM`, sc(250))
    s.strokeRect(rx, iy + 27, rw - 2, 8, sc(110))
    s.fillRect(rx + 2, iy + 29, Math.round(((rw - 6) * renamed) / 1850), 4, sc(245))
    s.text(rx, iy + 39, '0 BINARIES', sc(175))
    footText(
      'PRIV CI WALL -> PUBLIC NULZ-ORG · 1,800+ SYM',
      'CI WALL -> NULZ-ORG · 1,800+ SYM',
      170,
    )
  } else if (viz === 'pld-usb') {
    // 14-byte surgical PLD object 5 -> USB patch inside 35 MiB APP.BIN + atomic tas.b lock
    const barW = iw - 2
    s.strokeRect(ix, iy + 2, barW, 18, sc(110))
    s.text(ix + 5, iy + 8, 'APP.BIN 35 MIB', sc(185))
    const spans = [0.42, 0.58, 0.74]
    const actS = Math.floor(tSec * 2.4) % spans.length
    for (let i = 0; i < spans.length; i++) {
      const sx = ix + Math.floor(barW * spans[i])
      const isH = i === actS
      if (isH) s.heatRect(sx - 4, iy + 3, 14, 16, 0.85 * focus)
      s.fillRect(sx, iy + 4, 6, 14, sc(isH ? 255 : 195))
    }
    const ly = iy + 27
    const lw = Math.min(134, Math.floor((iw - 6) * 0.5))
    s.strokeRect(ix, ly, lw, 24, sc(185))
    s.text(ix + 4, ly + 4, 'OBJ 5 -> USB /X', sc(245))
    s.text(ix + 4, ly + 14, 'OBJ 6 DVD GUARD', sc(165))

    const rx = ix + lw + 6
    const rw = iw - lw - 6
    s.strokeRect(rx, ly, rw, 24, sc(215))
    const locked = Math.floor(tSec * 2.0) % 2 === 0
    if (locked) s.heatRect(rx + 1, ly + 1, rw - 2, 11, 0.45 * focus)
    s.text(rx + 4, ly + 4, locked ? 'SH4 TAS.B LOCK' : 'MFM1 V5 GUARD', sc(250))
    s.text(rx + 4, ly + 14, '5 F32 PTR SAFE', sc(180))
    footText(
      '13 CHANGED BYTES · NO DVD · NO REBOOT LOOP',
      '13B PATCH · NO DVD · NO REBOOT LOOP',
      170,
    )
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
  } else if (viz === 'silicon-4l') {
    // 4-layer SH-2E stack (PR==0x27C4C tail-call jmp @r0) + HCAN mov.w + P0605 March proof + 5AT TCM
    const layers = ['L4 RI', 'L3 CT', 'L2 LC', 'L1 MS']
    const actL = Math.floor(tSec * 2.2) % layers.length
    const lw = Math.min(62, Math.floor(iw * 0.22))
    for (let i = 0; i < layers.length; i++) {
      const ly = iy + 1 + i * 12
      const isH = i === actL
      s.strokeRect(ix, ly, lw, 10, sc(isH ? 255 : 130))
      if (isH) s.heatRect(ix + 1, ly + 1, lw - 2, 8, 0.48 * focus)
      s.text(ix + 5, ly + 2, layers[i], sc(isH ? 255 : 190))
    }
    const mx = ix + lw + 6
    const mw = Math.min(108, Math.floor(iw * 0.44))
    s.strokeRect(mx, iy + 1, mw, 46, sc(185))
    s.text(mx + 4, iy + 5, 'TAIL JMP R0', sc(250))
    s.text(mx + 4, iy + 16, 'PR == 0X27C4C', sc(195))
    s.text(mx + 4, iy + 27, 'HCAN: 4X MOV.W', sc(220))
    s.text(mx + 4, iy + 37, 'MARCH SR.I=15', sc(175))

    const rx = mx + mw + 6
    const rw = iw - (rx - ix)
    s.strokeRect(rx, iy + 1, rw - 1, 46, sc(155))
    s.text(rx + 4, iy + 5, '5AT TCM', sc(240))
    s.text(rx + 4, iy + 16, 'MPC555', sc(190))
    s.text(rx + 4, iy + 27, 'K-LINE', sc(175))
    s.text(rx + 4, iy + 37, '115.2K', sc(215))
    footText(
      'WARM REINIT · SEC 17.2.1 · 0 P0605 · KWP2K',
      'WARM REINIT · SEC17.2 · 0 P0605 · KWP',
      170,
    )
  } else if (viz === 'j2534-bridge') {
    // 64-bit Studio <-> length-prefixed binary stdio RPC <-> 32-bit C J2534 bridge -> DLL + 34 shards
    const gap = Math.max(10, Math.min(24, Math.floor(iw * 0.08)))
    const avail = iw - gap * 2 - 2
    const b1W = Math.floor(avail * 0.32)
    const b2W = Math.floor(avail * 0.4)
    const b3W = avail - b1W - b2W
    const b2X = ix + b1W + gap
    const b3X = b2X + b2W + gap
    const cy = iy + 22
    s.strokeRect(ix, cy - 16, b1W, 34, sc(200))
    s.text(ix + 4, cy - 11, fitText('STUDIO 64', 'STDO 64', b1W - 8), sc(245))
    s.text(ix + 4, cy + 2, 'FSL-1.1', sc(175))

    s.strokeRect(b2X, cy - 16, b2W, 34, sc(250))
    s.heatRect(b2X + 1, cy - 15, b2W - 2, 13, 0.48 * focus)
    s.text(b2X + 4, cy - 11, fitText('J2534-X86.C', 'J2534-X86', b2W - 8), sc(255))
    s.text(b2X + 4, cy + 2, fitText('816 LOC RPC', '816L RPC', b2W - 8), sc(200))

    s.strokeRect(b3X, cy - 16, b3W, 34, sc(175))
    s.text(b3X + 4, cy - 11, '32B DLL', sc(235))
    s.text(b3X + 4, cy + 2, fitText('WOW6432', 'WOW64', b3W - 8), sc(170))

    s.hline(ix + b1W, b2X, cy - 4, sc(220))
    s.hline(ix + b1W, b2X, cy + 5, sc(130), 2)
    s.hline(b2X + b2W, b3X, cy - 4, sc(220))
    s.hline(b2X + b2W, b3X, cy + 5, sc(130), 2)
    const p1 = ix + b1W + (((tSec * 30) % Math.max(4, gap - 2)) | 0)
    const p2 = b2X + b2W + (((tSec * 30 + 9) % Math.max(4, gap - 2)) | 0)
    s.fillRect(p1, cy - 6, 3, 4, sc(255))
    s.fillRect(p2, cy - 6, 3, 4, sc(255))

    footText('34 SHARDED-V1 PACKS · 296 SUPERSESSIONS', '34 SHARDED PACKS · 296 SUPERSESSIONS', 170)
  } else if (viz === 'updater-ndis') {
    // Two-phase transactional plugin swap + TOCTOU SHA-256 + Advisory Cross-Flash key32 + Win SmNdis
    const steps = ['STAGE', 'SHA256', 'SWAP', 'COMMIT']
    const actS = Math.floor(tSec * 2.0) % steps.length
    const sw = Math.floor((iw - 4) / 4)
    for (let i = 0; i < steps.length; i++) {
      const sx = ix + i * sw
      const isH = i === actS
      s.strokeRect(sx, iy + 2, sw - 4, 19, sc(isH ? 255 : 135))
      if (isH) s.heatRect(sx + 1, iy + 3, sw - 6, 17, 0.48 * focus)
      s.text(sx + 5, iy + 8, steps[i], sc(isH ? 255 : 195))
    }
    const ly = iy + 27
    const lw = Math.min(138, Math.floor((iw - 6) * 0.5))
    s.strokeRect(ix, ly, lw, 24, sc(195))
    s.text(ix + 4, ly + 4, 'CROSS-FLASH #40', sc(245))
    s.text(ix + 4, ly + 14, 'LIVE ECU KEY32', sc(185))

    const rx = ix + lw + 6
    const rw = iw - lw - 6
    s.strokeRect(rx, ly, rw, 24, sc(215))
    s.text(rx + 4, ly + 4, 'WIN SMNDIS OK', sc(245))
    s.text(rx + 4, ly + 14, '21 SH7059 RT-B', sc(185))
    footText(
      'TOCTOU REHASH · ATOMIC ROLLBACK · NO ZADIG',
      'TOCTOU REHASH · ROLLBACK · NO ZADIG',
      170,
    )
  } else if (viz === 'sh4-abi') {
    // 35 MiB APP.BIN VMENU 385 KiB cave + 5 Layer 2 plugins + DU Plane 4/5 VSync gate
    const barW = iw - 2
    s.strokeRect(ix, iy + 2, barW, 18, sc(90))
    s.hatchedRect(ix + 2, iy + 4, Math.floor(barW * 0.34), 14, sc(80), 5, 2)
    s.text(ix + 6, iy + 8, 'STOCK 35M', sc(175))
    const cx0 = ix + Math.floor(barW * 0.36)
    const plugins = ['UI', 'LOG', 'ECU', 'MON', 'CP8']
    const actP = Math.floor(tSec * 2.2) % plugins.length
    const pw = Math.floor((barW * 0.62) / plugins.length)
    for (let i = 0; i < plugins.length; i++) {
      const px = cx0 + i * pw
      const isH = i === actP
      s.strokeRect(px, iy + 4, pw - 2, 14, sc(isH ? 255 : 150))
      if (isH) s.heatRect(px + 1, iy + 5, pw - 4, 12, 0.75 * focus)
      s.text(px + 4, iy + 8, plugins[i], sc(isH ? 255 : 200))
    }
    // Lower: DU Plane 1..5 stack with Planes 4/5 gated off on VSync
    const py0 = iy + 28
    const planes = [
      ['P1 CHROMA', true],
      ['P2 DIALS', true],
      ['P3 OSD', true],
      ['P4 MAP', false],
      ['P5 NAV', false],
    ] as const
    const plW = Math.floor(barW / 5)
    for (let i = 0; i < planes.length; i++) {
      const px = ix + i * plW
      const on = planes[i][1]
      s.strokeRect(px, py0, plW - 3, 22, sc(on ? 195 : 70))
      s.text(px + 3, py0 + 3, planes[i][0].slice(0, 6), sc(on ? 235 : 95))
      s.text(px + 3, py0 + 13, on ? 'ACTIVE' : 'GATED', sc(on ? 175 : 240))
    }
    footText(
      '584 KB RECLAIMED · 0 B GROWTH · VSYNC GATE',
      '584 KB CAVE · 0B GROWTH · VSYNC GATE',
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
    footText('ATU2 R1W0 FIX · SH7059 RUNTIME B SOLVED', 'ATU2 R1W0 · SH7059 RUNTIME B SOLVED', 165)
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
    footText('JK08A CAR · 1064/1064 OK · 148.5K · 0 OVR', 'JK08A · 1064/1064 · 148.5K · 0 OVR', 170)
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

    footText('RE5R05A 5AT · 35TH LAYOUT · 4118 KB · BDM', 'RE5R05A 5AT · 35TH · 4118 KB · BDM', 170)
  } else if (viz === 'rolling-rpm' || viz === 'rolling-speed') {
    const isSpeed = viz === 'rolling-speed'
    const scopeW = Math.floor(iw * 0.71)
    const topH = ih - 16
    s.strokeRect(ix, iy, scopeW, topH, sc(75))
    const bandY = iy + Math.floor(topH * 0.28)
    const bandH = isSpeed ? 8 : 15
    s.hatchedRect(ix + 1, bandY, scopeW - 2, bandH, sc(78), 6, 1)
    let prevY = bandY + (bandH >> 1)
    for (let px = 2; px < scopeW - 2; px++) {
      const ph = px * 0.14 - tSec * 5.2
      const saw = (((ph / 3.14) % 1) + 1) % 1
      const val = isSpeed
        ? Math.sin(ph * 0.7) * 2.0 + Math.sin(ph * 2.3) * 0.9
        : (saw < 0.72 ? saw / 0.72 : 1 - (saw - 0.72) / 0.28) * (bandH - 2) - (bandH >> 1)
      const py = (bandY + (bandH >> 1) + val) | 0
      if (px > 2) s.line(ix + px - 1, prevY, ix + px, py, sc(250))
      prevY = py
      const cutY = iy + topH + 4
      const cutting = saw > 0.72
      s.set(ix + px, cutting ? cutY : cutY + 7, sc(cutting ? 255 : 88))
      if (cutting) s.heatRect(ix + px, cutY, 1, 7, 0.72 * focus)
    }
    const rx = ix + scopeW + 7
    if (isSpeed) {
      s.text(rx, iy + 2, 'SPEED HOLD', sc(245))
      s.text(rx, iy + 15, '6X BRESENH', sc(210))
      s.text(rx, iy + 28, '+0.3 KPH', sc(175))
      s.text(rx, iy + 41, '0 FUEL CUT', sc(190))
      s.text(rx, iy + topH + 5, 'DWELL CUT', sc(150))
    } else {
      s.text(rx, iy + 2, 'RPM HOLD', sc(245))
      s.text(rx, iy + 15, 'V1 RETARD', sc(210))
      s.text(rx, iy + 28, '10.24 MS', sc(175))
      s.text(rx, iy + 41, '<<5 VS <<4', sc(190))
      s.text(rx, iy + topH + 5, 'CRUISE LED', sc(150))
    }
  } else if (viz === 'code-sweep') {
    // 4-wave code-layer provenance sweep binding 395 positions to RAM registers
    const stages: readonly [string, number, string][] = [
      ['WAVE 0-2', 0.96, 'SM2PRO RIG'],
      ['WAVE 3A', 0.62, '18 COMP'],
      ['WAVE 3B', 0.88, '90 MAPS'],
      ['WAVE 4 ', 0.94, '395 SYNTH'],
    ]
    const activeW = Math.floor(tSec * 1.9) % stages.length
    const barX = ix + 52
    const barW = iw - 128
    for (let i = 0; i < stages.length; i++) {
      const sy = iy + 2 + i * 13
      const isH = i === activeW
      s.text(ix + 2, sy + 1, stages[i][0], sc(isH ? 255 : 175))
      s.strokeRect(barX, sy, barW, 9, sc(isH ? 235 : 95))
      const fw = Math.round((barW - 4) * stages[i][1])
      if (isH) s.heatRect(barX + 2, sy + 2, fw, 5, 0.85 * focus)
      s.fillRect(barX + 2, sy + 3, fw, 3, sc(isH ? 255 : 170))
      s.text(barX + barW + 6, sy + 1, stages[i][2], sc(isH ? 245 : 155))
    }
    s.text(ix + 2, iy + ih - 8, 'CAND -> CODE -> SILICON · MEMGRAPH', sc(170))
  } else if (viz === 'pin-tracer') {
    // SH7058 QFP package pinout + live trace to ECU connector + 56 ESM provenance
    const chipX = ix + 10
    const chipY = iy + 9
    const chipW = 44
    const chipH = 38
    s.strokeRect(chipX, chipY, chipW, chipH, sc(225))
    s.text(chipX + 5, chipY + 10, 'SH7058', sc(245))
    s.text(chipX + 5, chipY + 21, 'QFP256', sc(155))
    const activePin = Math.floor(tSec * 3.2) % 7
    for (let p = 0; p < 7; p++) {
      const py = chipY + 4 + p * 5
      s.hline(chipX - 5, chipX - 1, py, sc(125))
      s.hline(chipX + chipW + 1, chipX + chipW + 5, py, sc(p === activePin ? 255 : 125))
      s.vline(chipX + 7 + p * 5, chipY - 5, chipY - 1, sc(110))
      s.vline(chipX + 7 + p * 5, chipY + chipH + 1, chipY + chipH + 5, sc(110))
    }
    const connX = ix + 88
    const connW = 56
    s.strokeRect(connX, iy + 5, connW, 44, sc(175))
    s.text(connX + 5, iy + 9, 'ECU J1', sc(225))
    const traceY = chipY + 4 + activePin * 5
    const dstY = iy + 21 + (activePin % 5) * 5
    const midX = chipX + chipW + 17
    s.hline(chipX + chipW + 5, midX, traceY, sc(250))
    s.vline(midX, traceY, dstY, sc(250))
    s.hline(midX, connX, dstY, sc(250))
    const pu = (tSec * 2.5) % 1
    s.circle(
      Math.round(chipX + chipW + 6 + (connX - (chipX + chipW + 6)) * pu),
      dstY,
      2,
      sc(255),
      true,
    )
    s.text(connX + 5, iy + 23, `PIN ${String(24 + activePin * 11).padStart(3, '0')}`, sc(245))
    s.text(connX + 5, iy + 36, 'TRACE OK', sc(175))

    const rx = connX + connW + 12
    s.text(rx, iy + 3, '56 ESM PDFS', sc(245))
    s.text(rx, iy + 16, '297 DTCS', sc(200))
    s.text(rx, iy + 29, 'CONFLICTS', sc(165))
    s.text(rx, iy + 41, 'PRESERVED', sc(215))
    s.text(ix + 2, iy + ih - 8, 'PIN TRACER + FIRST ROAD LOG JUL 30', sc(170))
  } else if (viz === 'map-switch') {
    // 5-slot Map Switching runtime (M1..M5) + 386 SH-2E instructions
    const slotW = Math.floor((iw - 86) / 5)
    const activeSlot = Math.floor(tSec * 1.4) % 5
    const slotLabels = ['M1', 'M2', 'M3', 'M4', 'M5']
    const slotNotes = ['STK', '98R', 'ECO', 'VAL', 'LCH']
    for (let i = 0; i < 5; i++) {
      const sx = ix + i * slotW
      const isH = i === activeSlot
      s.strokeRect(sx, iy + 6, slotW - 4, 42, sc(isH ? 255 : 105))
      if (isH) s.heatRect(sx + 1, iy + 7, slotW - 6, 40, 0.78 * focus)
      s.text(sx + 5, iy + 11, slotLabels[i], sc(isH ? 255 : 195))
      s.text(sx + 5, iy + 24, slotNotes[i], sc(isH ? 245 : 135))
      s.fillRect(sx + 4, iy + 37, slotW - 12, 4, sc(isH ? 255 : 62))
    }
    const rx = ix + 5 * slotW + 6
    s.text(rx, iy + 4, '386 SH2E', sc(245))
    s.text(rx, iy + 16, '87/87 PC', sc(215))
    s.text(rx, iy + 28, `SLOT ${activeSlot + 1}/5`, sc(245))
    s.text(rx, iy + 40, 'UDP MOD', sc(165))
    s.text(ix + 2, iy + ih - 8, '5-MAP V1 · GHIDRA PASS · LEGACY UI', sc(170))
  } else if (viz === 'knock-audit') {
    // 6-cylinder knock forensics (52 events -> fuel deficit) + 5AT TCM 0x174 gate
    const chartW = Math.floor(iw * 0.56)
    const chartH = ih - 14
    s.strokeRect(ix, iy, chartW, chartH, sc(88))
    const colW = Math.floor((chartW - 8) / 6)
    const vals = [0.22, 0.35, 0.48, 0.88, 0.76, 0.42]
    const hotCyl = Math.floor(tSec * 2.1) % 6
    for (let c = 0; c < 6; c++) {
      const cx = ix + 4 + c * colW
      const amp = vals[c] * (0.82 + 0.18 * Math.sin(tSec * 3.1 + c))
      const bh = Math.max(4, Math.round((chartH - 15) * amp))
      const by = iy + chartH - 11 - bh
      s.heatRect(cx + 1, by, colW - 4, bh, Math.min(1, amp * 1.1) * focus)
      s.strokeRect(cx + 1, by, colW - 4, bh, sc(c === hotCyl || amp > 0.7 ? 255 : 155))
      s.text(cx + 4, iy + chartH - 9, `C${c + 1}`, sc(c === hotCyl ? 255 : 165))
    }
    const rx = ix + chartW + 8
    s.text(rx, iy + 2, '69 HOLDS OK', sc(245))
    s.text(rx, iy + 14, '52 KNOCKS', sc(225))
    s.text(rx, iy + 26, '-> FUEL DEF', sc(250))
    s.text(rx, iy + 38, 'TCM 0X174', sc(195))
    s.text(ix + 2, iy + ih - 8, 'CODE_0000 · 5AT P/N FAIL-CLOSED GATE', sc(170))
  } else if (viz === 'rom-atlas' || viz === 'rom-multi') {
    const N = 9
    const meshW = Math.floor(iw * 0.62)
    const cx = ix + (meshW >> 1)
    const cy = iy + Math.floor(ih * 0.66)
    const rot = Math.sin(tSec * 0.55) * 0.22
    const cosR = Math.cos(rot)
    const sinR = Math.sin(rot)
    const sx = meshW * 0.056
    const sy = ih * 0.04
    const proj = (u: number, v: number, z: number) => {
      const nu = u - (N - 1) / 2
      const nv = v - (N - 1) / 2
      const ru = nu * cosR - nv * sinR
      const rv = nu * sinR + nv * cosR
      return [Math.round(cx + (ru - rv) * sx), Math.round(cy + (ru + rv) * sy - z * 19)] as const
    }
    const surfZ = (u: number, v: number) =>
      0.2 +
      0.65 * Math.sin((u / (N - 1)) * 2.5 + 0.4) * (0.45 + 0.55 * (v / (N - 1))) +
      0.12 * Math.cos((v / (N - 1)) * 4 + tSec * 0.8)
    const pts: Array<Array<{ p: readonly [number, number]; z: number }>> = []
    for (let u = 0; u < N; u++) {
      pts[u] = []
      for (let v = 0; v < N; v++) {
        const z = surfZ(u, v)
        pts[u][v] = { p: proj(u, v, z), z }
      }
    }
    for (let u = 0; u < N; u++) {
      for (let v = 0; v < N; v++) {
        const cur = pts[u][v]
        if (u + 1 < N)
          s.line(cur.p[0], cur.p[1], pts[u + 1][v].p[0], pts[u + 1][v].p[1], sc(72 + cur.z * 145))
        if (v + 1 < N)
          s.line(cur.p[0], cur.p[1], pts[u][v + 1].p[0], pts[u][v + 1].p[1], sc(72 + cur.z * 145))
        if (cur.z > 0.58) s.heatRect(cur.p[0] - 2, cur.p[1] - 2, 5, 4, cur.z * focus)
      }
    }
    const cu = Math.min(N - 1, Math.max(0, Math.round(4 + Math.cos(tSec * 1.1) * 3)))
    const cv = Math.min(N - 1, Math.max(0, Math.round(4 + Math.sin(tSec * 0.85) * 3)))
    const cp = pts[cu][cv]
    s.diamond(cp.p[0], cp.p[1], 4, sc(255), true)

    const rx = ix + meshW + 8
    const rpm = 1600 + cu * 650
    const deg = (8 + cp.z * 22).toFixed(1)
    s.text(rx, iy + 2, 'Q8 IGN STATE', sc(245))
    s.text(rx, iy + 16, `RPM  ${rpm}`, sc(200))
    s.text(rx, iy + 29, `TRQ  0.1 NM`, sc(225))
    s.text(rx, iy + 42, `IGN  ${deg} DEG`, sc(195))
    s.text(rx, iy + ih - 8, 'SILICON PROOF', sc(145))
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
  } else if (viz.startsWith('can-')) {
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
    if (viz === 'can-replay') {
      s.text(ix + 2, iy + ih - 8, '234K SNAPSHOTS · MLG/TRC REPLAY', sc(175))
    } else {
      footText(
        '97.66 HZ MB26 · 1,000,000 FRAMES · 0 DROPS',
        '97.66HZ MB26 · 1M FRAMES · 0 DROPS',
        175,
      )
    }
  } else if (viz.startsWith('logic-')) {
    const sigs = ['IRQ  ', 'RAMRD', 'MB26 ', '0X174']
    const rowH = Math.floor((ih - 12) / 4)
    const tx = ix + 36
    const tw = iw - 38
    const gx = tx + Math.floor(tw * 0.38)
    const gw = Math.floor(tw * 0.24)
    s.hatchedRect(gx, iy, gw, rowH * 4 - 1, sc(72), 5, 1)
    for (let r = 0; r < 4; r++) {
      const yLo = iy + (r + 1) * rowH - 2
      const yHi = iy + r * rowH + 2
      s.text(ix + 2, yHi + 1, sigs[r], sc(r === 2 ? 255 : 155))
      let prevHi = false
      for (let px = 0; px < tw; px++) {
        const ph = (px + Math.floor(tSec * 44)) % 52
        const hi =
          r === 0
            ? ph < 9
            : r === 1
              ? ph >= 7 && ph < 24
              : r === 2
                ? ph >= 13 && ph < 28
                : ph >= 26 && ph < 43
        const y = hi ? yHi : yLo
        s.set(tx + px, y, sc(r === 2 ? 255 : 185))
        if (px > 0 && hi !== prevHi) s.vline(tx + px, yHi, yLo, sc(r === 2 ? 255 : 185))
        prevHi = hi
      }
    }
    s.vline(gx, iy, iy + rowH * 4, sc(240))
    footText('72/72 B PACKED · 51 FIELDS · 0X6F9 WATCH', '72/72B · 51 FIELDS · 0X6F9 WATCH', 175)
  } else if (viz === 'eeprom-6f1') {
    const tight = iw < 248
    const fields = [
      { l: 'ID', v: '0X6F1', w: tight ? 35 : 40 },
      { l: 'CMD', v: 'A5', w: tight ? 22 : 25 },
      { l: 'HZ', v: '98', w: tight ? 20 : 24 },
      { l: 'NVM', v: 'PING', w: tight ? 30 : 34 },
      { l: 'CRC', v: '9C', w: tight ? 22 : 25 },
    ]
    let fx = ix + 2
    const fy = iy + 10
    const actF = Math.floor(tSec * 2.5) % fields.length
    for (let i = 0; i < fields.length; i++) {
      const f = fields[i]
      const isH = i === actF
      s.strokeRect(fx, fy, f.w, 28, sc(isH ? 255 : 110))
      if (isH) s.heatRect(fx + 1, fy + 1, f.w - 2, 26, 0.7 * focus)
      s.text(fx + (tight ? 2 : 3), fy + 4, f.l, sc(isH ? 255 : 135))
      s.text(fx + (tight ? 2 : 3), fy + 16, f.v, sc(isH ? 255 : 205))
      fx += f.w + (tight ? 2 : 3)
    }
    const ex = fx + (tight ? 8 : 14)
    const ew = iw - (ex - ix) - 2
    s.hline(fx, ex, fy + 14, sc(185))
    const sx = fx + (((tSec * 24) % Math.max(4, ex - fx)) | 0)
    s.circle(sx, fy + 14, 2, sc(255), true)
    const bankA = Math.floor(tSec * 1.1) % 2 === 0
    s.strokeRect(ex, iy + 4, ew, 44, sc(215))
    s.hatchedRect(ex + 4, iy + 9, ew - 8, 10, sc(115), 5, 2)
    s.text(ex + 4, iy + 24, bankA ? 'PG 0X0680' : 'PG 0X0700', sc(250))
    s.text(ex + 4, iy + 36, 'M95320 OK', sc(185))
    s.text(ix + 2, iy + ih - 8, 'PING-PONG EEPROM · 8 ROMS IN 24H', sc(160))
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
      fitText('GS-USB V0.1 · SM2 V0.1 · TELEMETRY V0.1', 'GS-USB · SM2 · TELEMETRY V0.1'),
      sc(195),
    )
    s.text(ix + 2, iy + ih - 8, '8.2X HW ISO-TP · N_CS/N_BR · PYUSB', sc(145))
  } else if (viz.startsWith('studio-')) {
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
    const sm: Record<string, readonly [string, string]> = {
      'studio-dash': ['65X SCROLL-BLIT · 2.5 MS WARM REPAINT', '65X BLIT · 2.5 MS WARM REPAINT'],
      'studio-ui': ['45 MCP TOOLS · 6 AI CLIS · CANTXGATE', '45 MCP · 6 AI CLIS · CANTXGATE'],
      'studio-univ': [
        'MULTI-ROM · ROAD DYNO · DBC + SUBARU SSM2',
        'MULTI-ROM · DYNO · DBC + SUBARU SSM2',
      ],
      'studio-sdk': ['SDK V1.0 · 21 RCS · 1,147 TESTS', 'SDK V1.0 · 21 RCS · 1,147 TESTS'],
      'studio-v11': ['34 LAYOUTS · 15 DTC GRP · WAL + DFED', '34 LAYOUTS · 15 DTC · WAL + DFED'],
    }
    const pair = sm[viz]
    footText(pair?.[0] ?? 'UNIFIED QT WORKBENCH', pair?.[1] ?? 'UNIFIED QT WORKBENCH', 185)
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
